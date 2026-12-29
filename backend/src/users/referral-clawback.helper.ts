import { Types } from 'mongoose';

export interface ClawbackSummary {
  reversedCoinsTotal: number;
  reversedCoinsCount: number;
  reversedInrTotal: number;
  reversedInrCount: number;
  affectedSponsors: string[];
}

function resolveMongoDb(dbOrConn: any): any {
  if (!dbOrConn) return null;
  if (typeof dbOrConn.collection === 'function') return dbOrConn;
  if (dbOrConn.db && typeof dbOrConn.db.collection === 'function') return dbOrConn.db;
  return null;
}

/**
 * Reverses historical L1..LN Registration Referral Shopping Coins and App Download INR
 * bonuses from upline sponsors when an Admin deletes a customer.
 * Uses exact historical amounts from the original ledger transactions (idempotent via status='REVERSED').
 */
function parseLevelFromTx(tx: any): number {
  const explicit = Number(tx?.level);
  if (Number.isFinite(explicit) && explicit >= 1) return Math.round(explicit);
  const desc = String(tx?.description || '');
  const m = /Level\s*(\d+)/i.exec(desc);
  if (m) return parseInt(m[1], 10);
  const mShort = /\bL(\d+)\b/i.exec(desc);
  if (mShort) return parseInt(mShort[1], 10);
  return 1;
}

function formatAdminActor(adminName?: string): { adminRaw: string; adminText: string } {
  const raw = String(adminName || '').trim();
  if (!raw || raw.toLowerCase() === 'admin') {
    return { adminRaw: 'Admin', adminText: 'Admin' };
  }
  const hasPrefix = /^admin\b/i.test(raw);
  return {
    adminRaw: raw.replace(/^admin\s+/i, '').trim() || 'Admin',
    adminText: hasPrefix ? raw : `Admin ${raw}`,
  };
}

export async function reverseReferralBonusesForDeletedUser(
  dbOrConn: any,
  deletedUser: any,
  trackingGateway?: any,
  adminName?: string,
): Promise<ClawbackSummary> {
  const summary: ClawbackSummary = {
    reversedCoinsTotal: 0,
    reversedCoinsCount: 0,
    reversedInrTotal: 0,
    reversedInrCount: 0,
    affectedSponsors: [],
  };

  const db = resolveMongoDb(dbOrConn);
  if (!db || !deletedUser?._id) return summary;

  const deletedObjId = new Types.ObjectId(deletedUser._id.toString());
  const deletedIdStr = deletedObjId.toString();
  const deletedUserName =
    deletedUser.fullNameAsPerAadhaar ||
    deletedUser.name ||
    deletedUser.phone ||
    'User';
  const deletedUserCode = String(deletedUser.referralCode || deletedUser.customerCode || '').trim();
  const deletedDisplay = deletedUserCode ? `${deletedUserName} (${deletedUserCode})` : deletedUserName;
  const { adminRaw, adminText } = formatAdminActor(adminName);

  const usersCol = db.collection('users');
  const coinTxCol = db.collection('coin_transactions');
  const incomeTxCol = db.collection('income_transactions');
  const notificationsCol = db.collection('notifications');
  const affectedSponsorIds = new Set<string>();
  const now = new Date();

  // 1. Reverse Registration Referral Shopping Coins (exact historical amounts)
  const candidateRefs = Array.from(
    new Set(
      [
        deletedIdStr,
        deletedUser.referralCode,
        deletedUser.customerCode,
        deletedUser.phone,
      ]
        .map((v) => (v ? String(v).trim() : ''))
        .filter(Boolean),
    ),
  );

  const coinTxs = await coinTxCol
    .find({
      referenceId: { $in: candidateRefs },
      referenceType: { $in: ['REFERRAL', 'REFERRAL_REWARD'] },
      type: 'EARN',
      status: { $ne: 'REVERSED' },
    })
    .toArray();

  for (const tx of coinTxs) {
    const coinsToReverse = Number(tx.coins || 0);
    if (coinsToReverse <= 0 || !tx.userId) continue;

    const sponsor = await usersCol.findOne({ _id: tx.userId });
    if (!sponsor) continue;

    const balanceBefore = Number(sponsor.shoppingCoins || 0);
    const balanceAfter = Number((balanceBefore - coinsToReverse).toFixed(2));
    const level = parseLevelFromTx(tx);

    await usersCol.updateOne(
      { _id: sponsor._id },
      { $set: { shoppingCoins: balanceAfter } },
    );

    await coinTxCol.updateOne(
      { _id: tx._id },
      { $set: { status: 'REVERSED', reversedAt: now } },
    );

    await coinTxCol.insertOne({
      userId: sponsor._id,
      type: 'DEBIT',
      coins: coinsToReverse,
      balanceBefore,
      balanceAfter,
      referenceType: 'ADMIN_ADJUSTMENT',
      referenceId: deletedIdStr,
      originalTransactionId: tx._id,
      level,
      deletedByAdminName: adminRaw,
      deletedUserName,
      deletedUserCode,
      status: 'COMPLETED',
      description: `Level ${level} (L${level}) Referral Bonus Reversed – User ${deletedDisplay} deleted by ${adminText} (−${coinsToReverse} Coins)`,
      remarks: `Registration bonus adjusted due to referred account removal by ${adminText}`,
      createdAt: now,
      updatedAt: now,
    });

    await notificationsCol.insertOne({
      recipientType: 'CUSTOMER',
      recipientId: sponsor._id.toString(),
      role: 'CUSTOMER',
      customerId: sponsor._id.toString(),
      type: 'SYSTEM',
      title: '⚠️ Referral Bonus Adjusted',
      message: `${deletedDisplay} has been removed by ${adminText}. A Level ${level} bonus of −${coinsToReverse} Coins has been deducted from your wallet.`,
      isRead: false,
      createdAt: now,
    }).catch(() => null);

    summary.reversedCoinsTotal += coinsToReverse;
    summary.reversedCoinsCount += 1;
    affectedSponsorIds.add(sponsor._id.toString());
  }

  // 2. Reverse App Download INR Income (exact historical amounts)
  const incomeTxs = await incomeTxCol
    .find({
      sourceUserId: { $in: [deletedObjId, deletedIdStr] },
      type: 'APP_DOWNLOAD',
      status: { $ne: 'REVERSED' },
    })
    .toArray();

  for (const tx of incomeTxs) {
    const amtToReverse = Number(tx.amount || 0);
    if (amtToReverse <= 0 || !tx.userId) continue;

    const sponsor = await usersCol.findOne({ _id: tx.userId });
    if (!sponsor) continue;

    const isPending = tx.status === 'PENDING';
    const nextPending = isPending
      ? Number(((sponsor.pendingIncome || 0) - amtToReverse).toFixed(2))
      : Number(sponsor.pendingIncome || 0);
    const nextAvail = !isPending
      ? Number(((sponsor.availableIncome || 0) - amtToReverse).toFixed(2))
      : Number(sponsor.availableIncome || 0);
    const nextWallet = !isPending
      ? Number(((sponsor.walletBalance || 0) - amtToReverse).toFixed(2))
      : Number(sponsor.walletBalance || 0);
    const nextAppDownload = Number(((sponsor.appDownloadIncome || 0) - amtToReverse).toFixed(2));
    const level = parseLevelFromTx(tx);
    const isLevel1 = level === 1;
    const nextVerifiedCount = isLevel1
      ? Math.max(0, (sponsor.verifiedReferralsCount || 0) - 1)
      : Number(sponsor.verifiedReferralsCount || 0);

    await usersCol.updateOne(
      { _id: sponsor._id },
      {
        $set: {
          pendingIncome: nextPending,
          availableIncome: nextAvail,
          walletBalance: nextWallet,
          appDownloadIncome: nextAppDownload,
          verifiedReferralsCount: nextVerifiedCount,
        },
      },
    );

    await incomeTxCol.updateOne(
      { _id: tx._id },
      { $set: { status: 'REVERSED', isUsable: false, reversedAt: now } },
    );

    await incomeTxCol.insertOne({
      userId: sponsor._id,
      type: 'APP_DOWNLOAD',
      amount: -amtToReverse,
      coinsReward: 0,
      sourceUserId: deletedObjId,
      earnedAt: now,
      availableFrom: now,
      status: 'REVERSED',
      isUsable: false,
      originalTransactionId: tx._id,
      level,
      deletedByAdminName: adminRaw,
      deletedUserName,
      deletedUserCode,
      description: `Level ${level} (L${level}) App Download Bonus Reversed – User ${deletedDisplay} deleted by ${adminText} (−₹${amtToReverse})`,
      createdAt: now,
      updatedAt: now,
    });

    await notificationsCol.insertOne({
      recipientType: 'CUSTOMER',
      recipientId: sponsor._id.toString(),
      role: 'CUSTOMER',
      customerId: sponsor._id.toString(),
      type: 'SYSTEM',
      title: '⚠️ INR Referral Bonus Adjusted',
      message: `${deletedDisplay} has been removed by ${adminText}. A Level ${level} App Download bonus of −₹${amtToReverse} has been deducted from your wallet.`,
      isRead: false,
      createdAt: now,
    }).catch(() => null);

    summary.reversedInrTotal = Number((summary.reversedInrTotal + amtToReverse).toFixed(2));
    summary.reversedInrCount += 1;
    affectedSponsorIds.add(sponsor._id.toString());
  }

  // 3. Clean up sponsor's directReferrals & re-parent any direct downlines (Policy B)
  const uplineSponsorId = deletedUser.referredBy || deletedUser.sponsorId || deletedUser.parentId || null;
  if (uplineSponsorId) {
    await usersCol.updateOne(
      { _id: new Types.ObjectId(uplineSponsorId.toString()) },
      {
        $pull: { directReferrals: deletedObjId },
        $inc: { referredUsersCount: -1 },
      },
    ).catch(() => null);
  }

  // Re-parent direct children of deleted user to deleted user's upline sponsor so hierarchy doesn't break
  if (uplineSponsorId) {
    await usersCol.updateMany(
      { $or: [{ referredBy: deletedObjId }, { sponsorId: deletedObjId }, { parentId: deletedObjId }] },
      {
        $set: {
          referredBy: new Types.ObjectId(uplineSponsorId.toString()),
          sponsorId: new Types.ObjectId(uplineSponsorId.toString()),
          parentId: new Types.ObjectId(uplineSponsorId.toString()),
        },
      },
    ).catch(() => null);
  }

  // 4. Recalculate teamSize/direct5ActiveCount & emit real-time wallet updates to affected sponsors
  const wasDeletedActive = Boolean(deletedUser.isActiveMember || (deletedUser.monthlyPurchaseValue || 0) >= 2000);
  for (const sponsorId of affectedSponsorIds) {
    try {
      const sponsorObjId = new Types.ObjectId(sponsorId);
      const updated = await usersCol.findOne({ _id: sponsorObjId });
      if (updated) {
        const nextTeamSize = Math.max(0, Number(updated.teamSize || 0) - 1);
        const nextDirectActive = wasDeletedActive
          ? Math.max(0, Number(updated.direct5ActiveCount || 0) - 1)
          : Number(updated.direct5ActiveCount || 0);
        await usersCol.updateOne(
          { _id: sponsorObjId },
          { $set: { teamSize: nextTeamSize, direct5ActiveCount: nextDirectActive } },
        );
        if (trackingGateway?.emitWalletUpdated) {
          trackingGateway.emitWalletUpdated(sponsorId, {
            shoppingCoins: updated.shoppingCoins,
            pendingIncome: updated.pendingIncome,
            availableIncome: updated.availableIncome,
            walletBalance: updated.walletBalance,
            appDownloadIncome: updated.appDownloadIncome,
            teamSize: nextTeamSize,
          });
        }
      }
    } catch {}
  }

  summary.affectedSponsors = Array.from(affectedSponsorIds);

  // 5. Write audit log to admin_audit_logs
  if (summary.reversedCoinsCount > 0 || summary.reversedInrCount > 0) {
    await db.collection('admin_audit_logs').insertOne({
      action: 'CUSTOMER_DELETE_REFERRAL_CLAWBACK',
      entityType: 'CUSTOMER',
      entityId: deletedIdStr,
      deletedUserId: deletedIdStr,
      deletedUserLabel: deletedDisplay,
      deletedByAdminName: adminRaw,
      ...summary,
      createdAt: now,
    }).catch(() => null);
  }

  return summary;
}
