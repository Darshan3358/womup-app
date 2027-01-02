import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  Res,
  HttpStatus,
  Optional,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { clearHomeCache } from '../home/home-cache';
import { DailyIncomeDistributionService } from '../cron/daily-income-distribution.service';
import { reverseReferralBonusesForDeletedUser } from '../users/referral-clawback.helper';
import {
  DEFAULT_PLATFORM_SETTINGS,
  getPlatformSettings as loadPlatformSettings,
  invalidatePlatformSettingsCache,
  mergePlatformSettings,
} from '../common/platform-settings.util';
import * as bcrypt from 'bcryptjs';

@ApiTags('Admin Realtime Data & Platform Sync')
@Controller()
export class AdminRealtimeController {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Optional() private readonly trackingGateway?: TrackingGateway,
    @Optional() private readonly dailyIncomeService?: DailyIncomeDistributionService,
  ) {}

  private get db() {
    return this.connection.db;
  }

  /**
   * Health Check
   */
  @Get(['api/health', 'health'])
  @ApiOperation({ summary: 'Admin backend health check' })
  getHealth() {
    return {
      success: true,
      status: 'OK',
      database: 'wormup',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * General Dashboard: Customer, Vendor & Darkstore KPIs, Daily/Monthly Registrations, City Distribution
   */
  @Get([
    'api/v1/admin/general-dashboard',
    'api/admin/general-dashboard',
    'admin/general-dashboard',
  ])
  @ApiOperation({ summary: 'Get General Dashboard stats, registration graphs, and city distribution' })
  async getGeneralDashboard() {
    const db = this.db;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const startOfMonth = new Date(year, month, 1);
    const endOfMonth = new Date(year, month + 1, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOfYear = new Date(year, 0, 1);
    const endOfYear = new Date(year + 1, 0, 1);

    const [users, vendors, stores] = await Promise.all([
      db
        .collection('users')
        .find(
          {},
          {
            projection: {
              city: 1,
              preferredCityName: 1,
              state: 1,
              customerKycStatus: 1,
              kycStatus: 1,
              verificationStatus: 1,
              aadhaarVerified: 1,
              createdAt: 1,
            },
          },
        )
        .toArray(),
      db
        .collection('vendors')
        .find(
          {},
          {
            projection: {
              city: 1,
              state: 1,
              vendorStatus: 1,
              isApproved: 1,
              rejectedAt: 1,
              createdAt: 1,
            },
          },
        )
        .toArray(),
      db
        .collection('stores')
        .find(
          { deletedAt: { $exists: false } },
          {
            projection: {
              city: 1,
              cityName: 1,
              state: 1,
              isActive: 1,
              createdAt: 1,
            },
          },
        )
        .toArray(),
    ]);

    const totalCustomers = users.length;
    const verifiedCustomers = users.filter(
      (u: any) =>
        u.customerKycStatus === 1 ||
        u.kycStatus === 'APPROVED' ||
        u.verificationStatus === 'VERIFIED' ||
        u.aadhaarVerified === true,
    ).length;
    const pendingVerification = Math.max(0, totalCustomers - verifiedCustomers);

    const totalVendors = vendors.length;
    let vendorsPending = 0;
    let vendorsActive = 0;
    let vendorsRejected = 0;
    for (const v of vendors as any[]) {
      if (v.vendorStatus === 3 || v.rejectedAt) {
        vendorsRejected += 1;
      } else if (v.vendorStatus === 2 || (v.vendorStatus == null && v.isApproved === true)) {
        vendorsActive += 1;
      } else {
        vendorsPending += 1;
      }
    }

    const totalDarkstores = stores.length;

    // Daily registrations for current month (1..daysInMonth)
    const dailyRegs = Array.from({ length: daysInMonth }, (_, i) => ({
      label: String(i + 1),
      customers: 0,
      vendors: 0,
      darkstores: 0,
    }));

    // Monthly registrations for current year (Jan..Dec)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRegs = monthNames.map((label) => ({
      label,
      customers: 0,
      vendors: 0,
      darkstores: 0,
    }));

    const tallyDate = (rawDate: any, key: 'customers' | 'vendors' | 'darkstores') => {
      if (!rawDate) return;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return;
      if (d >= startOfMonth && d < endOfMonth) {
        const dayIdx = d.getDate() - 1;
        if (dailyRegs[dayIdx]) dailyRegs[dayIdx][key] += 1;
      }
      if (d >= startOfYear && d < endOfYear) {
        const monthIdx = d.getMonth();
        if (monthlyRegs[monthIdx]) monthlyRegs[monthIdx][key] += 1;
      }
    };

    const cityMap = new Map<
      string,
      { city: string; state: string; totalCustomers: number; totalVendors: number; totalDarkstores: number }
    >();

    const addCityCount = (
      rawCity: any,
      rawState: any,
      key: 'totalCustomers' | 'totalVendors' | 'totalDarkstores',
    ) => {
      const cityClean = String(rawCity || '').trim() || 'Unknown';
      const normKey = cityClean.toUpperCase();
      const stateClean = String(rawState || '').trim();
      const existing = cityMap.get(normKey);
      if (existing) {
        existing[key] += 1;
        if (!existing.state && stateClean) existing.state = stateClean;
      } else {
        cityMap.set(normKey, {
          city: cityClean.toUpperCase(),
          state: stateClean || 'Gujarat',
          totalCustomers: key === 'totalCustomers' ? 1 : 0,
          totalVendors: key === 'totalVendors' ? 1 : 0,
          totalDarkstores: key === 'totalDarkstores' ? 1 : 0,
        });
      }
    };

    for (const u of users as any[]) {
      tallyDate(u.createdAt, 'customers');
      addCityCount(u.city || u.preferredCityName, u.state, 'totalCustomers');
    }
    for (const v of vendors as any[]) {
      tallyDate(v.createdAt, 'vendors');
      addCityCount(v.city, v.state, 'totalVendors');
    }
    for (const s of stores as any[]) {
      tallyDate(s.createdAt, 'darkstores');
      addCityCount(s.city || s.cityName, s.state, 'totalDarkstores');
    }

    const cityDistribution = Array.from(cityMap.values()).sort(
      (a, b) =>
        b.totalCustomers + b.totalVendors + b.totalDarkstores -
        (a.totalCustomers + a.totalVendors + a.totalDarkstores),
    );

    return {
      success: true,
      monthLabel: now.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      yearLabel: String(year),
      stats: {
        totalCustomers,
        pendingVerification,
        verifiedCustomers,
        totalVendors,
        vendorsPending,
        vendorsActive,
        vendorsRejected,
        totalDarkstores,
      },
      dailyRegistrations: dailyRegs,
      monthlyRegistrations: monthlyRegs,
      cityDistribution,
    };
  }

  /**
   * Financial Report Dashboard (Global Date Range + Location + Vendor Filters)
   */
  @Get([
    'api/v1/admin/financial-report',
    'api/admin/financial-report',
    'admin/financial-report',
  ])
  @ApiOperation({ summary: 'Get Financial Report KPIs, charts, and top customers filtered by date & scope' })
  async getFinancialReport(
    @Query('country') country?: string,
    @Query('state') state?: string,
    @Query('city') city?: string,
    @Query('vendorQuery') vendorQuery?: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    const db = this.db;
    const now = new Date();

    const parseFlexDate = (raw?: string, endOfDay = false): Date | null => {
      if (!raw) return null;
      const clean = raw.trim();
      let d: Date | null = null;
      const dmy = clean.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (dmy) {
        d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      } else {
        const parsed = new Date(clean);
        if (!isNaN(parsed.getTime())) d = parsed;
      }
      if (!d || isNaN(d.getTime())) return null;
      if (endOfDay) d.setHours(23, 59, 59, 999);
      else d.setHours(0, 0, 0, 0);
      return d;
    };

    const startDate =
      parseFlexDate(startDateStr, false) || new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endDate =
      parseFlexDate(endDateStr, true) || new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const cityFilter = city && !city.toLowerCase().startsWith('all') ? city.trim().toLowerCase() : '';
    const stateFilter = state && !state.toLowerCase().startsWith('all') ? state.trim().toLowerCase() : '';
    const vendorSearch = (vendorQuery || '').trim().toLowerCase();

    const vendorQueryObj: any = {};
    if (cityFilter) vendorQueryObj.city = new RegExp(cityFilter, 'i');
    if (stateFilter) vendorQueryObj.state = new RegExp(stateFilter, 'i');
    if (vendorSearch) {
      vendorQueryObj.$or = [
        { vendorCode: new RegExp(vendorSearch, 'i') },
        { ownerPhone: new RegExp(vendorSearch, 'i') },
        { storeName: new RegExp(vendorSearch, 'i') },
      ];
    }

    const aggregatePointsBreakdown = async (collectionName: string, amountField: string) => {
      try {
        const rows = await db
          .collection(collectionName)
          .aggregate([
            { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
            {
              $project: {
                amt: { $toDouble: { $ifNull: [`$${amountField}`, { $ifNull: ['$amount', { $ifNull: ['$coins', 0] }] }] } },
                typeUpper: { $toUpper: { $ifNull: ['$type', { $ifNull: ['$category', { $ifNull: ['$referenceType', ''] }] }] } },
                descUpper: { $toUpper: { $ifNull: ['$description', { $ifNull: ['$remarks', { $ifNull: ['$title', ''] }] }] } },
                dirUpper: { $toUpper: { $ifNull: ['$direction', { $ifNull: ['$txType', ''] }] } },
              },
            },
            {
              $project: {
                amt: 1,
                bucket: {
                  $cond: [
                    {
                      $or: [
                        { $eq: ['$dirUpper', 'DEBIT'] },
                        { $eq: ['$typeUpper', 'DEBIT'] },
                        { $eq: ['$typeUpper', 'WITHDRAWAL'] },
                        { $lt: ['$amt', 0] },
                      ],
                    },
                    {
                      $cond: [
                        {
                          $or: [
                            { $regexMatch: { input: '$typeUpper', regex: 'REVERSAL' } },
                            { $regexMatch: { input: '$descUpper', regex: 'REVERSED' } },
                          ],
                        },
                        'REVERSAL',
                        'DEBIT',
                      ],
                    },
                    {
                      $cond: [
                        {
                          $or: [
                            { $regexMatch: { input: '$typeUpper', regex: 'AGENT' } },
                            { $regexMatch: { input: '$descUpper', regex: 'AGENT' } },
                          ],
                        },
                        'AGENT',
                        {
                          $cond: [
                            {
                              $or: [
                                { $regexMatch: { input: '$typeUpper', regex: 'REFERRAL|APP_DOWNLOAD' } },
                                { $regexMatch: { input: '$descUpper', regex: 'REFERRAL|SPONSOR' } },
                              ],
                            },
                            'REFERRAL',
                            'MONTHLY',
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $group: {
                _id: '$bucket',
                total: { $sum: { $abs: '$amt' } },
              },
            },
          ])
          .toArray();
        return rows;
      } catch {
        return [];
      }
    };

    const [matchingVendors, vendorTxs, vendorCollectionsDocs, incomeAgg, coinAgg, walletAgg, pointsPurchases] =
      await Promise.all([
        db.collection('vendors').find(vendorQueryObj).toArray(),
        db
          .collection('vendor_transactions')
          .find({ createdAt: { $gte: startDate, $lte: endDate } })
          .toArray(),
        db
          .collection('vendor_collection_requests')
          .find({ createdAt: { $gte: startDate, $lte: endDate } })
          .toArray(),
        aggregatePointsBreakdown('income_transactions', 'amount'),
        aggregatePointsBreakdown('coin_transactions', 'coins'),
        aggregatePointsBreakdown('wallet_transactions', 'amount'),
        db
          .collection('points_purchases')
          .find({ createdAt: { $gte: startDate, $lte: endDate } })
          .toArray()
          .catch(() => []),
      ]);

    const allowedVendorIds = new Set(matchingVendors.map((v: any) => String(v._id)));
    const hasVendorScope = Boolean(cityFilter || stateFilter || vendorSearch);

    const scopedVendorTxs = hasVendorScope
      ? vendorTxs.filter((tx: any) => allowedVendorIds.has(String(tx.vendorId)))
      : vendorTxs;

    const scopedCollections = hasVendorScope
      ? vendorCollectionsDocs.filter((c: any) => allowedVendorIds.has(String(c.vendorId)))
      : vendorCollectionsDocs;

    // 1. Points Purchase metrics
    let pointsPurchaseInr = 0;
    let pointsPurchasePts = 0;
    let successfulPurchases = 0;
    let failedPurchases = 0;
    let pendingPurchases = 0;
    let failedInr = 0;
    let failedPts = 0;

    const customerPurchaseMap = new Map<
      string,
      { customerName: string; code: string; mobile: string; purchases: number; totalPoints: number; totalInr: number }
    >();

    for (const p of pointsPurchases as any[]) {
      const status = String(p.status || '').toUpperCase();
      const inr = Number(p.amountInr || p.amount || 0);
      const pts = Number(p.points || p.coins || inr);
      if (status === 'FAILED' || status === 'REJECTED') {
        failedPurchases += 1;
        failedInr += inr;
        failedPts += pts;
      } else if (status === 'PENDING') {
        pendingPurchases += 1;
      } else {
        successfulPurchases += 1;
        pointsPurchaseInr += inr;
        pointsPurchasePts += pts;
        const cKey = String(p.userId || p.customerCode || p.mobile || 'unknown');
        const prev = customerPurchaseMap.get(cKey) || {
          customerName: p.customerName || p.fullName || 'Customer',
          code: p.customerCode || p.referralCode || '-',
          mobile: p.mobile || p.phoneNumber || '-',
          purchases: 0,
          totalPoints: 0,
          totalInr: 0,
        };
        prev.purchases += 1;
        prev.totalPoints += pts;
        prev.totalInr += inr;
        customerPurchaseMap.set(cKey, prev);
      }
    }

    // 2. Points Allocation & Referrals (fast MongoDB aggregation across income_transactions, coin_transactions, and wallet_transactions)
    let monthlyCredits = 0;
    let customerReferralPoints = 0;
    let agentReferralPoints = 0;
    let extraPointsUsed = 0;

    const accumulateAgg = (rows: any[]) => {
      for (const r of rows) {
        const amt = Number(r?.total || 0);
        if (!Number.isFinite(amt) || amt === 0) continue;
        const bucket = String(r?._id || '');
        if (bucket === 'DEBIT') extraPointsUsed += amt;
        else if (bucket === 'AGENT') agentReferralPoints += amt;
        else if (bucket === 'REFERRAL') customerReferralPoints += amt;
        else if (bucket === 'MONTHLY') monthlyCredits += amt;
      }
    };

    accumulateAgg(incomeAgg);
    accumulateAgg(coinAgg);
    accumulateAgg(walletAgg);
    const totalAllocatedPoints = monthlyCredits + customerReferralPoints + agentReferralPoints;

    // 3. Vendor, Collections, Shopping & Gross Profit
    let totalShoppingAmount = 0;
    let pointsUsed = 0;
    let vendorOutstandingToken = 0;
    let vendorOutstandingDiscount = 0;
    let grossProfit = 0;

    for (const tx of scopedVendorTxs as any[]) {
      const st = String(tx.status || 'SUCCESS').toUpperCase();
      if (st === 'REJECTED' || st === 'FAILED' || st === 'CANCELLED') continue;
      const bill = Number(tx.billAmount || tx.totalAmount || 0);
      const coins = Number(tx.coinsUsed || tx.pointsUsed || 0);
      const commission = Number(tx.platformCommission || tx.adminCommission || 0);
      const discount = Number(tx.companyDiscount || commission || 0);
      totalShoppingAmount += bill;
      pointsUsed += coins;
      vendorOutstandingToken += coins;
      vendorOutstandingDiscount += discount;
      grossProfit += commission;
    }

    if (pointsUsed === 0 && extraPointsUsed > 0) {
      pointsUsed = extraPointsUsed;
    }

    const vendorOutstanding = vendorOutstandingToken + vendorOutstandingDiscount;
    const vendorCollections = scopedCollections
      .filter((c: any) => ['COLLECTED', 'APPROVED', 'COMPLETED'].includes(String(c.status || '').toUpperCase()))
      .reduce((sum: number, c: any) => sum + Number(c.amount || 0), 0);
    const totalCollection = vendorOutstanding + vendorCollections;

    // Build month buckets spanning startDate..endDate
    const monthBuckets: { key: string; label: string; year: number; month: number }[] = [];
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const endMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    while (cursor <= endMonth && monthBuckets.length < 24) {
      monthBuckets.push({
        key: `${cursor.getFullYear()}-${cursor.getMonth()}`,
        label: cursor.toLocaleString('en-US', { month: 'short' }),
        year: cursor.getFullYear(),
        month: cursor.getMonth(),
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }

    const pointsPurchaseMonthly = monthBuckets.map((m) => ({ label: m.label, inr: 0, points: 0 }));
    const revenueMonthly = monthBuckets.map((m) => ({
      label: m.label,
      shoppingAmount: 0,
      vendorCollections: 0,
      pointsUsed: 0,
    }));
    const monthlyProfitVsCollections = monthBuckets.map((m) => ({
      label: m.label,
      grossProfit: 0,
      vendorCollections: 0,
    }));

    const bucketIndex = (dRaw: any) => {
      const d = new Date(dRaw);
      if (isNaN(d.getTime())) return -1;
      return monthBuckets.findIndex((m) => m.year === d.getFullYear() && m.month === d.getMonth());
    };

    for (const p of pointsPurchases as any[]) {
      if (['FAILED', 'REJECTED', 'PENDING'].includes(String(p.status || '').toUpperCase())) continue;
      const idx = bucketIndex(p.createdAt);
      if (idx >= 0) {
        pointsPurchaseMonthly[idx].inr += Number(p.amountInr || p.amount || 0);
        pointsPurchaseMonthly[idx].points += Number(p.points || p.coins || 0);
      }
    }

    for (const tx of scopedVendorTxs as any[]) {
      const idx = bucketIndex(tx.createdAt);
      if (idx >= 0) {
        const bill = Number(tx.billAmount || tx.totalAmount || 0);
        const coins = Number(tx.coinsUsed || tx.pointsUsed || 0);
        const commission = Number(tx.platformCommission || tx.adminCommission || 0) || bill * 0.02;
        revenueMonthly[idx].shoppingAmount += bill;
        revenueMonthly[idx].pointsUsed += coins;
        monthlyProfitVsCollections[idx].grossProfit += commission;
      }
    }

    for (const c of scopedCollections as any[]) {
      if (!['COLLECTED', 'APPROVED', 'COMPLETED'].includes(String(c.status || '').toUpperCase())) continue;
      const idx = bucketIndex(c.createdAt);
      if (idx >= 0) {
        const amt = Number(c.amount || 0);
        revenueMonthly[idx].vendorCollections += amt;
        monthlyProfitVsCollections[idx].vendorCollections += amt;
      }
    }

    // Daily Gross Profit & Daily Vendor Collections for the month of Start Date
    const targetYear = startDate.getFullYear();
    const targetMonth = startDate.getMonth();
    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();

    const dailyGrossProfit = Array.from({ length: daysInTargetMonth }, (_, i) => ({
      label: String(i + 1),
      amount: 0,
    }));
    const dailyVendorCollections = Array.from({ length: daysInTargetMonth }, (_, i) => ({
      label: String(i + 1),
      amount: 0,
    }));

    for (const tx of scopedVendorTxs as any[]) {
      const d = new Date(tx.createdAt);
      if (!isNaN(d.getTime()) && d.getFullYear() === targetYear && d.getMonth() === targetMonth) {
        const dayIdx = d.getDate() - 1;
        const bill = Number(tx.billAmount || tx.totalAmount || 0);
        const commission = Number(tx.platformCommission || tx.adminCommission || 0) || bill * 0.02;
        if (dailyGrossProfit[dayIdx]) dailyGrossProfit[dayIdx].amount += commission;
      }
    }

    for (const c of scopedCollections as any[]) {
      if (!['COLLECTED', 'APPROVED', 'COMPLETED'].includes(String(c.status || '').toUpperCase())) continue;
      const d = new Date(c.createdAt);
      if (!isNaN(d.getTime()) && d.getFullYear() === targetYear && d.getMonth() === targetMonth) {
        const dayIdx = d.getDate() - 1;
        if (dailyVendorCollections[dayIdx]) dailyVendorCollections[dayIdx].amount += Number(c.amount || 0);
      }
    }

    const topCustomers = Array.from(customerPurchaseMap.values())
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 15)
      .map((c, idx) => ({
        rank: idx + 1,
        ...c,
        avgPerTx: c.purchases > 0 ? c.totalInr / c.purchases : 0,
      }));

    const fmtDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    return {
      success: true,
      rangeLabel: `${fmtDate(startDate)} – ${fmtDate(endDate)}`,
      startMonthLabel: startDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      metrics: {
        pointsPurchaseInr,
        pointsPurchasePts,
        successfulPurchases,
        failedPurchases,
        failedInr,
        failedPts,
        monthlyCredits,
        customerReferralPoints,
        agentReferralPoints,
        totalAllocatedPoints,
        vendorOutstanding,
        vendorOutstandingToken,
        vendorOutstandingDiscount,
        vendorCollections,
        totalCollection,
        totalShoppingAmount,
        pointsUsed,
        grossProfit,
      },
      statusDistribution: {
        successful: successfulPurchases,
        failed: failedPurchases,
        pending: pendingPurchases,
      },
      pointsPurchaseMonthly,
      topCustomers,
      revenueMonthly,
      dailyGrossProfit,
      dailyVendorCollections,
      monthlyProfitVsCollections,
    };
  }

  /**
   * Point Purchase Report (Global Date Range + Location Filters)
   */
  @Get([
    'api/v1/admin/points-purchase-report',
    'api/admin/points-purchase-report',
    'admin/points-purchase-report',
  ])
  @ApiOperation({ summary: 'Get Point Purchase Report KPIs, trends, payment methods, and recent purchases' })
  async getPointsPurchaseReport(
    @Query('country') country?: string,
    @Query('state') state?: string,
    @Query('city') city?: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    const db = this.db;
    const now = new Date();

    const parseFlexDate = (raw?: string, endOfDay = false): Date | null => {
      if (!raw) return null;
      const clean = raw.trim();
      let d: Date | null = null;
      const dmy = clean.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (dmy) {
        d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      } else {
        const parsed = new Date(clean);
        if (!isNaN(parsed.getTime())) d = parsed;
      }
      if (!d || isNaN(d.getTime())) return null;
      if (endOfDay) d.setHours(23, 59, 59, 999);
      else d.setHours(0, 0, 0, 0);
      return d;
    };

    const startDate =
      parseFlexDate(startDateStr, false) || new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endDate =
      parseFlexDate(endDateStr, true) || new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const cityFilter = city && !city.toLowerCase().startsWith('all') ? city.trim().toLowerCase() : '';
    const stateFilter = state && !state.toLowerCase().startsWith('all') ? state.trim().toLowerCase() : '';

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    const yesterdayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);

    const allPurchases = await db
      .collection('points_purchases')
      .find({})
      .sort({ createdAt: -1 })
      .toArray()
      .catch(() => []);

    const scopedAll = (allPurchases as any[]).filter((p) => {
      if (cityFilter && String(p.city || '').toLowerCase() !== cityFilter) return false;
      if (stateFilter && String(p.state || '').toLowerCase() !== stateFilter) return false;
      return true;
    });

    const inRange = scopedAll.filter((p) => {
      const d = new Date(p.createdAt);
      return !isNaN(d.getTime()) && d >= startDate && d <= endDate;
    });

    let totalRevenueInr = 0;
    let totalPointsSold = 0;
    let successfulPurchases = 0;
    let failedPurchases = 0;
    let failedInr = 0;
    let failedPts = 0;
    let pendingPurchases = 0;
    let pendingInr = 0;
    let pendingPts = 0;

    const paymentMethodMap = new Map<string, { method: string; count: number; amount: number }>();
    const topCustomerMap = new Map<
      string,
      { customerName: string; code: string; mobile: string; purchases: number; totalPoints: number; totalInr: number; lastPurchase: string }
    >();

    for (const p of inRange) {
      const status = String(p.status || 'PENDING').toUpperCase();
      const inr = Number(p.amountInr || p.amount || 0);
      const pts = Number(p.points || p.coins || inr);
      if (status === 'SUCCESS' || status === 'COMPLETED' || status === 'APPROVED' || status === 'PAID') {
        successfulPurchases += 1;
        totalRevenueInr += inr;
        totalPointsSold += pts;

        const pm = String(p.paymentMethod || p.gateway || p.razorpayMethod || 'Online / UPI').trim();
        const pmRow = paymentMethodMap.get(pm) || { method: pm, count: 0, amount: 0 };
        pmRow.count += 1;
        pmRow.amount += inr;
        paymentMethodMap.set(pm, pmRow);

        const cKey = String(p.userId || p.customerCode || p.mobile || 'unknown');
        const prev = topCustomerMap.get(cKey) || {
          customerName: p.customerName || p.fullName || 'Customer',
          code: p.customerCode || p.referralCode || '-',
          mobile: p.mobile || p.phoneNumber || '-',
          purchases: 0,
          totalPoints: 0,
          totalInr: 0,
          lastPurchase: p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-GB') : '-',
        };
        prev.purchases += 1;
        prev.totalPoints += pts;
        prev.totalInr += inr;
        topCustomerMap.set(cKey, prev);
      } else if (status === 'FAILED' || status === 'REJECTED') {
        failedPurchases += 1;
        failedInr += inr;
        failedPts += pts;
      } else {
        pendingPurchases += 1;
        pendingInr += inr;
        pendingPts += pts;
      }
    }

    // Today's & Yesterday's Performance (successful)
    let todayRevenue = 0;
    let todayPoints = 0;
    let todayTx = 0;
    let yesterdayTx = 0;

    const hourlyPattern = Array.from({ length: 24 }, (_, h) => ({
      label: `${String(h).padStart(2, '0')}:00`,
      transactions: 0,
      revenue: 0,
    }));

    for (const p of scopedAll) {
      const status = String(p.status || '').toUpperCase();
      if (!['SUCCESS', 'COMPLETED', 'APPROVED', 'PAID'].includes(status)) continue;
      const d = new Date(p.createdAt);
      if (isNaN(d.getTime())) continue;
      const inr = Number(p.amountInr || p.amount || 0);
      const pts = Number(p.points || p.coins || inr);

      if (d >= todayStart && d <= todayEnd) {
        todayTx += 1;
        todayRevenue += inr;
        todayPoints += pts;
        const hr = d.getHours();
        if (hourlyPattern[hr]) {
          hourlyPattern[hr].transactions += 1;
          hourlyPattern[hr].revenue += inr;
        }
      } else if (d >= yesterdayStart && d <= yesterdayEnd) {
        yesterdayTx += 1;
      }
    }

    // Monthly trend across selected date range
    const monthBuckets: { label: string; year: number; month: number; revenue: number; points: number; transactions: number }[] = [];
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const endMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    while (cursor <= endMonth && monthBuckets.length < 24) {
      monthBuckets.push({
        label: cursor.toLocaleString('en-US', { month: 'short' }),
        year: cursor.getFullYear(),
        month: cursor.getMonth(),
        revenue: 0,
        points: 0,
        transactions: 0,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }

    // Daily trend for Start Date's month
    const targetYear = startDate.getFullYear();
    const targetMonth = startDate.getMonth();
    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const dailyTrend = Array.from({ length: daysInTargetMonth }, (_, i) => ({
      label: String(i + 1),
      revenue: 0,
      transactions: 0,
    }));

    for (const p of inRange) {
      const status = String(p.status || '').toUpperCase();
      if (!['SUCCESS', 'COMPLETED', 'APPROVED', 'PAID'].includes(status)) continue;
      const d = new Date(p.createdAt);
      if (isNaN(d.getTime())) continue;
      const inr = Number(p.amountInr || p.amount || 0);
      const pts = Number(p.points || p.coins || inr);

      const mBucket = monthBuckets.find((m) => m.year === d.getFullYear() && m.month === d.getMonth());
      if (mBucket) {
        mBucket.revenue += inr;
        mBucket.points += pts;
        mBucket.transactions += 1;
      }

      if (d.getFullYear() === targetYear && d.getMonth() === targetMonth) {
        const dayIdx = d.getDate() - 1;
        if (dailyTrend[dayIdx]) {
          dailyTrend[dayIdx].revenue += inr;
          dailyTrend[dayIdx].transactions += 1;
        }
      }
    }

    const topCustomers = Array.from(topCustomerMap.values())
      .sort((a, b) => b.totalPoints - a.totalPoints)
      .slice(0, 15)
      .map((c, idx) => ({
        rank: idx + 1,
        ...c,
        average: c.purchases > 0 ? c.totalInr / c.purchases : 0,
      }));

    const recentPurchases = inRange.slice(0, 20).map((p) => {
      const d = p.createdAt ? new Date(p.createdAt) : null;
      return {
        id: String(p._id || ''),
        customerName: p.customerName || p.fullName || 'Customer',
        code: p.customerCode || p.referralCode || '-',
        mobile: p.mobile || p.phoneNumber || '',
        amountInr: Number(p.amountInr || p.amount || 0),
        points: Number(p.points || p.coins || p.amountInr || p.amount || 0),
        status: String(p.status || 'Pending'),
        time: d && !isNaN(d.getTime()) ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '--:--',
      };
    });

    const fmtDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    return {
      success: true,
      rangeLabel: `${fmtDate(startDate)} to ${fmtDate(endDate)}`,
      startMonthLabel: startDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      todayLabel: fmtDate(now),
      kpis: {
        totalRevenueInr,
        totalPointsSold,
        successfulPurchases,
        failedPurchases,
        failedInr,
        failedPts,
        pendingPurchases,
        pendingInr,
        pendingPts,
      },
      today: {
        revenue: todayRevenue,
        pointsSold: todayPoints,
        transactions: todayTx,
        yesterdayTransactions: yesterdayTx,
        aov: todayTx > 0 ? todayRevenue / todayTx : 0,
      },
      monthlyTrend: monthBuckets,
      dailyTrend,
      hourlyPattern,
      paymentMethods: Array.from(paymentMethodMap.values()),
      topCustomers,
      recentPurchases,
    };
  }

  /**
   * Target Report (Agent Code/Mobile or City performance)
   */
  @Get([
    'api/v1/admin/target-report',
    'api/admin/target-report',
    'admin/target-report',
  ])
  @ApiOperation({ summary: 'Get Agent Target Report by agent code/mobile or city' })
  async getTargetReport(
    @Query('city') city?: string,
    @Query('agentQuery') agentQuery?: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    const db = this.db;
    const cityFilter = city && !city.toLowerCase().startsWith('all') ? city.trim() : '';
    const q = (agentQuery || '').trim();

    if (!q && !cityFilter) {
      return { success: true, hasFilter: false, agents: [] };
    }

    const filter: any = {};
    if (cityFilter) filter.city = new RegExp(cityFilter, 'i');
    if (q) {
      filter.$or = [
        { referralCode: new RegExp(`^${q}$`, 'i') },
        { phoneNumber: new RegExp(`^${q}$`, 'i') },
        { phone: new RegExp(`^${q}$`, 'i') },
      ];
    }

    const users = await db
      .collection('users')
      .find(filter)
      .limit(50)
      .toArray()
      .catch(() => []);

    const agents = (users as any[]).map((u) => ({
      id: String(u._id),
      name: u.fullName || 'Agent',
      code: u.referralCode || '-',
      mobile: u.phoneNumber || u.phone || '-',
      city: u.city || u.preferredCityName || '-',
      directCount: Number(u.direct5ActiveCount || 0),
      teamSize: Number(u.teamSize || 0),
      monthlyPurchaseValue: Number(u.monthlyPurchaseValue || 0),
      targetAchieved: Boolean(u.isActiveMember),
    }));

    return { success: true, hasFilter: true, agents };
  }

  /**
   * Transaction Dashboard (Customer / Vendor Ledger with Running Balance)
   */
  @Get([
    'api/v1/admin/transaction-ledger',
    'api/admin/transaction-ledger',
    'admin/transaction-ledger',
  ])
  @ApiOperation({ summary: 'Get Customer or Vendor Transaction Ledger with In/Out/Balance summary' })
  async getTransactionLedger(
    @Query('partyType') partyTypeRaw?: string,
    @Query('codeOrMobile') codeOrMobileRaw?: string,
    @Query('city') city?: string,
    @Query('state') state?: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    const db = this.db;
    const partyType = (partyTypeRaw || 'customer').toLowerCase() === 'vendor' ? 'vendor' : 'customer';
    const q = (codeOrMobileRaw || '').trim();

    if (!q) {
      return {
        success: true,
        partyType,
        party: null,
        summary: { inTotal: 0, outTotal: 0, balance: 0 },
        entries: [],
      };
    }

    const parseFlexDate = (raw?: string, endOfDay = false): Date | null => {
      if (!raw) return null;
      const clean = raw.trim();
      let d: Date | null = null;
      const dmy = clean.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (dmy) {
        d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      } else {
        const parsed = new Date(clean);
        if (!isNaN(parsed.getTime())) d = parsed;
      }
      if (!d || isNaN(d.getTime())) return null;
      if (endOfDay) d.setHours(23, 59, 59, 999);
      else d.setHours(0, 0, 0, 0);
      return d;
    };

    const startDate = parseFlexDate(startDateStr, false);
    const endDate = parseFlexDate(endDateStr, true);

    const rawEntries: {
      id: string;
      createdAt: Date;
      dateStr: string;
      purchaseId: string;
      remarks: string;
      percent: string;
      credit: number;
      debit: number;
    }[] = [];

    let party: { id: string; name: string; code: string; mobile: string } | null = null;

    if (partyType === 'customer') {
      const userFilter: any = {
        $or: [
          { referralCode: new RegExp(`^${q}$`, 'i') },
          { phoneNumber: new RegExp(`^${q}$`, 'i') },
          { phone: new RegExp(`^${q}$`, 'i') },
        ],
      };
      if (city && !city.toLowerCase().startsWith('all')) {
        userFilter.city = new RegExp(city.trim(), 'i');
      }
      if (state && !state.toLowerCase().startsWith('all')) {
        userFilter.state = new RegExp(state.trim(), 'i');
      }

      const user: any = await db.collection('users').findOne(userFilter);
      if (!user) {
        return {
          success: true,
          partyType,
          party: null,
          summary: { inTotal: 0, outTotal: 0, balance: 0 },
          entries: [],
        };
      }

      party = {
        id: String(user._id),
        name:
          user.name ||
          user.fullName ||
          user.customer_name ||
          user.customerName ||
          [user.firstName, user.surname].filter(Boolean).join(' ') ||
          'Customer',
        code: user.referralCode || '-',
        mobile: user.phoneNumber || user.phone || '-',
      };

      const userRefMatch = {
        $or: [
          { userId: user._id },
          { userId: String(user._id) },
          { customerId: user._id },
          { customerId: String(user._id) },
          ...(user.referralCode ? [{ customerCode: user.referralCode }, { referralCode: user.referralCode }] : []),
        ],
      };

      const [incomeTxs, coinTxs, walletTxs, vendorTxs] = await Promise.all([
        db
          .collection('income_transactions')
          .find(userRefMatch)
          .toArray()
          .catch(() => []),
        db
          .collection('coin_transactions')
          .find(userRefMatch)
          .toArray()
          .catch(() => []),
        db
          .collection('wallet_transactions')
          .find(userRefMatch)
          .toArray()
          .catch(() => []),
        db
          .collection('vendor_transactions')
          .find({ $or: [{ customerId: user._id }, { customerId: String(user._id) }, { userId: user._id }, ...(user.referralCode ? [{ customerCode: user.referralCode }] : [])] })
          .toArray()
          .catch(() => []),
      ]);

      const seenKeys = new Set<string>();
      for (const wt of walletTxs as any[]) {
        const dt = wt.createdAt ? new Date(wt.createdAt) : new Date();
        const amt = Number(wt.amount || 0);
        const typeUpper = String(wt.type || wt.direction || '').toUpperCase();
        const isDebit = typeUpper === 'DEBIT' || typeUpper === 'WITHDRAWAL' || amt < 0;
        const dateKey = dt.toISOString().slice(0, 10);
        seenKeys.add(`${dateKey}_${isDebit ? 'D' : 'C'}_${Math.abs(amt).toFixed(2)}`);
        rawEntries.push({
          id: String(wt.legacyId || String(wt._id).slice(-6)).toUpperCase(),
          createdAt: dt,
          dateStr: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
          purchaseId: wt.purchaseId ? String(wt.purchaseId) : '',
          remarks: wt.description || wt.remarks || wt.reason || wt.type || 'Wallet Entry',
          percent: wt.percent ? `${wt.percent}%` : '',
          credit: isDebit ? 0 : Math.abs(amt),
          debit: isDebit ? Math.abs(amt) : 0,
        });
      }

      for (const tx of incomeTxs as any[]) {
        const dt = tx.createdAt ? new Date(tx.createdAt) : new Date();
        const amt = Number(tx.amount || tx.coinsReward || tx.coins || 0);
        const typeUpper = String(tx.direction || tx.txType || tx.type || '').toUpperCase();
        const isDebit = typeUpper === 'DEBIT' || typeUpper === 'WITHDRAWAL' || amt < 0;
        rawEntries.push({
          id: String(tx.legacyId || tx.txId || String(tx._id).slice(-6)).toUpperCase(),
          createdAt: dt,
          dateStr: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
          purchaseId: tx.purchaseId ? String(tx.purchaseId) : '',
          remarks: tx.remarks || tx.description || tx.reason || tx.title || tx.type || 'Credit Entry',
          percent: tx.percent ? `${tx.percent}%` : '',
          credit: isDebit ? 0 : Math.abs(amt),
          debit: isDebit ? Math.abs(amt) : 0,
        });
      }

      for (const ct of coinTxs as any[]) {
        const dt = ct.createdAt ? new Date(ct.createdAt) : new Date();
        const amt = Number(ct.coins ?? ct.amount ?? 0);
        const typeUpper = String(ct.type || ct.direction || '').toUpperCase();
        const isDebit =
          typeUpper.includes('DEBIT') ||
          typeUpper.includes('SPEND') ||
          typeUpper.includes('REDEEM') ||
          typeUpper.includes('DEDUCT') ||
          amt < 0;
        rawEntries.push({
          id: String(ct.legacyId || String(ct._id).slice(-6)).toUpperCase(),
          createdAt: dt,
          dateStr: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
          purchaseId: ct.purchaseId || ct.orderId ? String(ct.purchaseId || ct.orderId) : '',
          remarks: ct.description || ct.reason || ct.remarks || ct.type || 'Coin Credit',
          percent: ct.percent ? `${ct.percent}%` : '',
          credit: isDebit ? 0 : Math.abs(amt),
          debit: isDebit ? Math.abs(amt) : 0,
        });
      }

      for (const vtx of vendorTxs as any[]) {
        const dt = vtx.createdAt ? new Date(vtx.createdAt) : new Date();
        const spent = Number(vtx.coinsUsed || vtx.pointsUsed || 0);
        if (spent <= 0) continue;
        const dateKey = dt.toISOString().slice(0, 10);
        if (seenKeys.has(`${dateKey}_D_${spent.toFixed(2)}`)) continue;
        rawEntries.push({
          id: String(vtx.legacyId || String(vtx._id).slice(-6)).toUpperCase(),
          createdAt: dt,
          dateStr: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
          purchaseId: String(vtx.purchaseCode || vtx.billNumber || ''),
          remarks: `Purchase ₹${Number(vtx.billAmount || vtx.totalAmount || 0)} at ${vtx.storeName || 'Partner Store'} (${vtx.status || 'Approved'})`,
          percent: vtx.coinPercent ? `${vtx.coinPercent}%` : '',
          credit: 0,
          debit: spent,
        });
      }
    } else {
      const vendorFilter: any = {
        $or: [
          { vendorCode: new RegExp(`^${q}$`, 'i') },
          { ownerPhone: new RegExp(`^${q}$`, 'i') },
        ],
      };
      if (city && !city.toLowerCase().startsWith('all')) {
        vendorFilter.city = new RegExp(city.trim(), 'i');
      }
      if (state && !state.toLowerCase().startsWith('all')) {
        vendorFilter.state = new RegExp(state.trim(), 'i');
      }

      const vendor: any = await db.collection('vendors').findOne(vendorFilter);
      if (!vendor) {
        return {
          success: true,
          partyType,
          party: null,
          summary: { inTotal: 0, outTotal: 0, balance: 0 },
          entries: [],
        };
      }

      party = {
        id: String(vendor._id),
        name: vendor.storeName || vendor.ownerName || 'Vendor',
        code: vendor.vendorCode || '-',
        mobile: vendor.ownerPhone || '-',
      };

      const [vendorTxs, collections] = await Promise.all([
        db
          .collection('vendor_transactions')
          .find({ $or: [{ vendorId: vendor._id }, { vendorId: String(vendor._id) }] })
          .toArray()
          .catch(() => []),
        db
          .collection('vendor_collection_requests')
          .find({ $or: [{ vendorId: vendor._id }, { vendorId: String(vendor._id) }] })
          .toArray()
          .catch(() => []),
      ]);

      for (const vtx of vendorTxs as any[]) {
        const dt = vtx.createdAt ? new Date(vtx.createdAt) : new Date();
        const creditAmt = Number(vtx.coinsUsed || vtx.pointsUsed || vtx.billAmount || 0);
        rawEntries.push({
          id: String(vtx.legacyId || String(vtx._id).slice(-6)).toUpperCase(),
          createdAt: dt,
          dateStr: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
          purchaseId: String(vtx.purchaseCode || ''),
          remarks: `Offline Sale ₹${Number(vtx.billAmount || 0)} (${vtx.customerName || 'Customer'})`,
          percent: vtx.coinPercent ? `${vtx.coinPercent}%` : '',
          credit: creditAmt,
          debit: 0,
        });
      }

      for (const col of collections as any[]) {
        const dt = col.createdAt ? new Date(col.createdAt) : new Date();
        rawEntries.push({
          id: String(String(col._id).slice(-6)).toUpperCase(),
          createdAt: dt,
          dateStr: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
          purchaseId: '',
          remarks: col.remarks || `Vendor Collection (${col.status || 'Collected'})`,
          percent: '',
          credit: 0,
          debit: Number(col.amount || 0),
        });
      }
    }

    // Sort oldest -> newest to compute chronological running balance
    rawEntries.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    let running = 0;
    const withBalance = rawEntries.map((entry) => {
      running = running + entry.credit - entry.debit;
      return {
        ...entry,
        availableAmount: running,
      };
    });

    // Apply date range filter after chronological running balance
    const filtered = withBalance.filter((e) => {
      if (startDate && e.createdAt < startDate) return false;
      if (endDate && e.createdAt > endDate) return false;
      return true;
    });

    const inTotal = filtered.reduce((s, e) => s + e.credit, 0);
    const outTotal = filtered.reduce((s, e) => s + e.debit, 0);
    const balance = inTotal - outTotal;

    // Return latest first for table display
    filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      success: true,
      partyType,
      party,
      summary: { inTotal, outTotal, balance },
      entries: filtered.map((e) => ({
        id: e.id,
        date: e.dateStr,
        purchaseId: e.purchaseId,
        remarks: e.remarks,
        percent: e.percent,
        creditAmount: e.credit,
        debitAmount: e.debit,
        availableAmount: e.availableAmount,
        createdAt: e.createdAt,
      })),
    };
  }

  /**
   * Manual Admin Add / Remove Points on Transaction Ledger
   */
  @Post([
    'api/v1/admin/transaction-ledger/adjust',
    'api/admin/transaction-ledger/adjust',
    'admin/transaction-ledger/adjust',
  ])
  @ApiOperation({ summary: 'Admin manual credit or debit points for Customer or Vendor' })
  async adjustTransactionPoints(
    @Body()
    body: {
      partyType: 'customer' | 'vendor';
      partyId: string;
      action: 'add' | 'remove';
      amount: number;
      remarks?: string;
      date?: string;
    },
  ) {
    const db = this.db;
    const amt = Math.abs(Number(body.amount || 0));
    if (!body.partyId || amt <= 0) {
      return { success: false, message: 'Valid partyId and positive amount required' };
    }

    const createdAt = body.date ? new Date(body.date) : new Date();
    const validDate = isNaN(createdAt.getTime()) ? new Date() : createdAt;
    const isAdd = body.action !== 'remove';

    if (body.partyType === 'customer') {
      const userObjId = Types.ObjectId.isValid(body.partyId) ? new Types.ObjectId(body.partyId) : body.partyId;
      await db.collection('income_transactions').insertOne({
        userId: userObjId,
        type: isAdd ? 'ADMIN_MANUAL_CREDIT' : 'ADMIN_MANUAL_DEBIT',
        direction: isAdd ? 'CREDIT' : 'DEBIT',
        amount: amt,
        remarks: body.remarks?.trim() || (isAdd ? 'Admin manual credit' : 'Admin manual debit'),
        createdAt: validDate,
        updatedAt: new Date(),
      });
      await db.collection('coin_transactions').insertOne({
        userId: userObjId,
        coins: amt,
        amount: amt,
        type: isAdd ? 'CREDIT' : 'DEBIT',
        description: body.remarks?.trim() || (isAdd ? 'Admin manual credit' : 'Admin manual debit'),
        reason: body.remarks?.trim() || (isAdd ? 'Admin manual credit' : 'Admin manual debit'),
        status: 'COMPLETED',
        createdAt: validDate,
      });
      await db.collection('users').updateOne(
        { _id: userObjId as any },
        { $inc: { shoppingCoins: isAdd ? amt : -amt } },
      );
      return { success: true };
    } else {
      const vendorObjId = Types.ObjectId.isValid(body.partyId) ? new Types.ObjectId(body.partyId) : body.partyId;
      await db.collection('vendor_collection_requests').insertOne({
        vendorId: vendorObjId,
        amount: amt,
        status: isAdd ? 'ADJUSTMENT_CREDIT' : 'COLLECTED',
        remarks: body.remarks?.trim() || (isAdd ? 'Admin manual credit' : 'Admin manual debit'),
        createdAt: validDate,
        updatedAt: new Date(),
      });
      return { success: true };
    }
  }

  /**
   * Agent Dashboard (12 KPIs, 5 Charts, 5 Tables)
   */
  @Get([
    'api/v1/admin/agent-dashboard',
    'api/admin/agent-dashboard',
    'admin/agent-dashboard',
  ])
  @ApiOperation({ summary: 'Get complete Agent Dashboard KPIs, charts, and tables' })
  async getAgentDashboard(
    @Query('agentQuery') agentQueryRaw?: string,
    @Query('city') city?: string,
    @Query('state') state?: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    const db = this.db;
    const q = (agentQueryRaw || '').trim();
    if (!q) {
      return { success: true, found: false, agent: null };
    }

    const now = new Date();
    const parseFlexDate = (raw?: string, endOfDay = false): Date | null => {
      if (!raw) return null;
      const clean = raw.trim();
      let d: Date | null = null;
      const dmy = clean.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (dmy) d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      else {
        const parsed = new Date(clean);
        if (!isNaN(parsed.getTime())) d = parsed;
      }
      if (!d || isNaN(d.getTime())) return null;
      if (endOfDay) d.setHours(23, 59, 59, 999);
      else d.setHours(0, 0, 0, 0);
      return d;
    };

    const startDate =
      parseFlexDate(startDateStr, false) || new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endDate =
      parseFlexDate(endDateStr, true) || new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const agentUser: any = await db.collection('users').findOne({
      $or: [
        { referralCode: new RegExp(`^${q}$`, 'i') },
        { phoneNumber: new RegExp(`^${q}$`, 'i') },
        { phone: new RegExp(`^${q}$`, 'i') },
      ],
    });

    if (!agentUser) {
      return { success: true, found: false, agent: null };
    }

    const agentCode = agentUser.referralCode || q;
    const agentName = agentUser.fullName || 'Agent';
    const agentMobile = agentUser.phoneNumber || agentUser.phone || '-';

    const [agentCustomers, agentVendors, collections, incomeTxs] = await Promise.all([
      db
        .collection('users')
        .find({
          $or: [
            { sponsorCode: new RegExp(`^${agentCode}$`, 'i') },
            { phoneNumber: agentMobile },
          ],
        })
        .toArray()
        .catch(() => []),
      db
        .collection('vendors')
        .find({
          $or: [
            { addedBy: new RegExp(`^${agentCode}$`, 'i') },
            { agentCode: new RegExp(`^${agentCode}$`, 'i') },
          ],
        })
        .toArray()
        .catch(() => []),
      db
        .collection('vendor_collection_requests')
        .find({
          $or: [
            { agentId: agentUser._id },
            { agentCode: new RegExp(`^${agentCode}$`, 'i') },
          ],
          createdAt: { $gte: startDate, $lte: endDate },
        })
        .toArray()
        .catch(() => []),
      db
        .collection('income_transactions')
        .find({
          $or: [{ userId: agentUser._id }, { userId: String(agentUser._id) }],
          createdAt: { $gte: startDate, $lte: endDate },
        })
        .toArray()
        .catch(() => []),
    ]);

    const scopedVendors = (agentVendors as any[]).filter((v) => {
      const dt = v.createdAt ? new Date(v.createdAt) : null;
      return !dt || (dt >= startDate && dt <= endDate);
    });
    const scopedCustomers = (agentCustomers as any[]).filter((c) => {
      const dt = c.createdAt ? new Date(c.createdAt) : null;
      return !dt || (dt >= startDate && dt <= endDate);
    });

    const vendorCollections = (collections as any[]).reduce(
      (s, c) => s + Number(c.collectedAmount || c.amount || 0),
      0,
    );
    const adminCollections = (collections as any[])
      .filter((c) => ['COLLECTED', 'APPROVED', 'COMPLETED'].includes(String(c.status || '').toUpperCase()))
      .reduce((s, c) => s + Number(c.amount || 0), 0);

    const agentWallet = Number(agentUser.walletBalance ?? agentUser.availableIncome ?? 0);
    const collectionsAmount = vendorCollections;

    const dailyVendorTarget = Number(agentUser.dailyVendorTarget || 0);
    const dailyCustomerTarget = Number(agentUser.dailyCustomerTarget || 0);
    const totalTargetVendor = Number(agentUser.totalVendorTarget || 0);
    const totalTargetCustomer = Number(agentUser.totalCustomerTarget || 0);
    const newVendors = scopedVendors.length;
    const newCustomers = scopedCustomers.length;
    const vendorAchievementPct =
      totalTargetVendor > 0 ? Math.round((newVendors / totalTargetVendor) * 100) : 0;
    const customerAchievementPct =
      totalTargetCustomer > 0 ? Math.round((newCustomers / totalTargetCustomer) * 100) : 0;

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyCollection = monthLabels.map((label) => ({ label, amount: 0 }));
    const monthlyCustomerTarget = monthLabels.map((label) => ({
      label,
      target: dailyCustomerTarget,
      achieved: 0,
    }));
    const monthlyVendorTarget = monthLabels.map((label) => ({
      label,
      target: dailyVendorTarget,
      achieved: 0,
    }));
    const monthlyTxCollection = monthLabels.map((label) => ({ label, amount: 0 }));

    for (const c of collections as any[]) {
      const d = new Date(c.createdAt);
      if (!isNaN(d.getTime())) {
        monthlyCollection[d.getMonth()].amount += Number(c.amount || 0);
        monthlyTxCollection[d.getMonth()].amount += Number(c.amount || 0);
      }
    }
    for (const cu of scopedCustomers as any[]) {
      const d = new Date(cu.createdAt);
      if (!isNaN(d.getTime())) monthlyCustomerTarget[d.getMonth()].achieved += 1;
    }
    for (const v of scopedVendors as any[]) {
      const d = new Date(v.createdAt);
      if (!isNaN(d.getTime())) monthlyVendorTarget[d.getMonth()].achieved += 1;
    }

    // Daily Target & Achievement rows for startDate's month (up to 31 days)
    const daysInMonth = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0).getDate();
    const dailyAchievement = Array.from({ length: daysInMonth }, (_, i) => {
      const d = new Date(startDate.getFullYear(), startDate.getMonth(), i + 1);
      const dayLabel = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const fullDate = d.toLocaleDateString('en-GB').replace(/\//g, '-');
      const vAch = scopedVendors.filter((v: any) => {
        const vd = new Date(v.createdAt);
        return !isNaN(vd.getTime()) && vd.getFullYear() === d.getFullYear() && vd.getMonth() === d.getMonth() && vd.getDate() === d.getDate();
      }).length;
      const cAch = scopedCustomers.filter((cu: any) => {
        const cd = new Date(cu.createdAt);
        return !isNaN(cd.getTime()) && cd.getFullYear() === d.getFullYear() && cd.getMonth() === d.getMonth() && cd.getDate() === d.getDate();
      }).length;
      return {
        label: dayLabel,
        date: fullDate,
        vendorTarget: dailyVendorTarget,
        vendorAchieved: vAch,
        vendorPct: dailyVendorTarget > 0 ? Math.round((vAch / dailyVendorTarget) * 100) : 0,
        customerTarget: dailyCustomerTarget,
        customerAchieved: cAch,
        customerPct: dailyCustomerTarget > 0 ? Math.round((cAch / dailyCustomerTarget) * 100) : 0,
        status: vAch >= dailyVendorTarget && cAch >= dailyCustomerTarget && (dailyVendorTarget + dailyCustomerTarget > 0) ? 'Achieved' : 'Pending',
      };
    });

    const fmtDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    return {
      success: true,
      found: true,
      agent: {
        id: String(agentUser._id),
        name: agentName,
        code: agentCode,
        mobile: agentMobile,
        periodLabel: `${fmtDate(startDate)} – ${fmtDate(endDate)}`,
      },
      kpis: {
        agentWallet,
        collectionsAmount,
        vendorCollections,
        adminCollections,
        dailyVendorTarget,
        dailyCustomerTarget,
        totalTargetVendor,
        achievedVendor: newVendors,
        totalTargetCustomer,
        achievedCustomer: newCustomers,
        newVendors,
        newCustomers,
        vendorAchievementPct,
        customerAchievementPct,
      },
      charts: {
        monthlyCollection,
        dailyAchievement,
        monthlyCustomerTarget,
        monthlyVendorTarget,
        monthlyTxCollection,
      },
      tables: {
        transactions: (incomeTxs as any[]).slice(0, 50).map((t) => ({
          id: String(t.legacyId || String(t._id).slice(-6)).toUpperCase(),
          date: t.createdAt ? new Date(t.createdAt).toLocaleDateString('en-GB').replace(/\//g, '-') : '-',
          agent: agentName,
          amount: Number(t.amount || 0),
          agentAmount: Number(t.amount || 0),
          vendorAmount: 0,
          customerAmount: 0,
          agentPct: '100%',
          remark: t.remarks || t.description || t.type || '-',
          availableBalance: agentWallet,
        })),
        collections: (collections as any[]).slice(0, 50).map((c) => {
          const dt = c.createdAt ? new Date(c.createdAt) : null;
          return {
            id: String(String(c._id).slice(-6)).toUpperCase(),
            date: dt ? dt.toLocaleDateString('en-GB').replace(/\//g, '-') : '-',
            time: dt ? dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '-',
            agent: agentName,
            vendor: c.vendorName || c.storeName || '-',
            amount: Number(c.amount || 0),
            tokens: Number(c.tokens || 0),
            paymentType: c.paymentType || 'Cash/UPI',
            status: c.status || 'Pending',
            collectedAmount: Number(c.collectedAmount || c.amount || 0),
            collectedBy: c.collectedBy || agentName,
            remark: c.remarks || '-',
            image: c.receiptImage || '',
            adminRemark: c.adminRemark || '-',
          };
        }),
        targetDetails: dailyAchievement,
        customers: (agentCustomers as any[]).slice(0, 50).map((cu) => ({
          id: String(cu.legacyId || String(cu._id).slice(-5)).toUpperCase(),
          name: cu.fullName || 'Customer',
          mobile: cu.phoneNumber || cu.phone || '-',
          joinDate: cu.createdAt
            ? new Date(cu.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : '-',
          balance: Number(cu.shoppingCoins || cu.walletBalance || 0),
        })),
        vendors: (agentVendors as any[]).slice(0, 50).map((v) => ({
          id: String(v.legacyId || String(v._id).slice(-5)).toUpperCase(),
          firmName: v.storeName || 'Vendor',
          owner: v.ownerName || '-',
          mobile: v.ownerPhone || '-',
          joinDate: v.createdAt
            ? new Date(v.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : '-',
          balance: Number(v.walletBalance || 0),
        })),
      },
    };
  }

  /**
   * Referral Tree Explorer (Code/Mobile + Optional Month + Year Filter)
   */
  @Get([
    'api/v1/admin/referral-tree',
    'api/admin/referral-tree',
    'admin/referral-tree',
  ])
  @ApiOperation({ summary: 'Get multi-level referral tree with optional month/year filter' })
  async getReferralTree(
    @Query('codeOrMobile') codeOrMobileRaw?: string,
    @Query('month') monthRaw?: string,
    @Query('year') yearRaw?: string,
  ) {
    const db = this.db;
    const q = (codeOrMobileRaw || '').trim();
    if (!q) {
      return { success: true, found: false, customer: null, levels: [] };
    }

    const rootUser: any = await db.collection('users').findOne({
      $or: [
        { referralCode: new RegExp(`^${q}$`, 'i') },
        { phoneNumber: new RegExp(`^${q}$`, 'i') },
        { phone: new RegExp(`^${q}$`, 'i') },
      ],
    });

    if (!rootUser) {
      return { success: true, found: false, customer: null, levels: [] };
    }

    const targetYear = yearRaw && /^\d{4}$/.test(yearRaw.trim()) ? Number(yearRaw.trim()) : null;
    const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const monthClean = (monthRaw || '').trim().toLowerCase();
    const targetMonthIdx =
      monthClean && !monthClean.startsWith('all')
        ? monthNames.findIndex((m) => monthClean.startsWith(m))
        : -1;

    const matchesPeriod = (rawDate: any) => {
      if (!targetYear && targetMonthIdx < 0) return true;
      if (!rawDate) return false;
      const d = new Date(rawDate);
      if (isNaN(d.getTime())) return false;
      if (targetYear && d.getFullYear() !== targetYear) return false;
      if (targetMonthIdx >= 0 && d.getMonth() !== targetMonthIdx) return false;
      return true;
    };

    const resolveUserName = (u: any) =>
      String(
        u?.fullName ||
          u?.name ||
          u?.fullNameAsPerAadhaar ||
          u?.customerName ||
          [u?.firstName, u?.surname || u?.lastName].filter(Boolean).join(' ') ||
          '',
      ).trim() ||
      u?.referralCode ||
      'Customer';

    const allUsers = await db
      .collection('users')
      .find(
        {},
        {
          projection: {
            fullName: 1,
            name: 1,
            fullNameAsPerAadhaar: 1,
            customerName: 1,
            firstName: 1,
            surname: 1,
            lastName: 1,
            referralCode: 1,
            sponsorCode: 1,
            phoneNumber: 1,
            phone: 1,
            createdAt: 1,
            shoppingCoins: 1,
            walletBalance: 1,
          },
        },
      )
      .toArray();

    const bySponsor = new Map<string, any[]>();
    for (const u of allUsers as any[]) {
      const sp = String(u.sponsorCode || '').trim().toUpperCase();
      if (!sp) continue;
      const arr = bySponsor.get(sp) || [];
      arr.push(u);
      bySponsor.set(sp, arr);
    }

    const incomeTxs = await db
      .collection('income_transactions')
      .find({ $or: [{ userId: rootUser._id }, { userId: String(rootUser._id) }] })
      .toArray()
      .catch(() => []);

    const levels: { level: number; count: number; earned: number; members: any[] }[] = [];
    let frontierCodes = [String(rootUser.referralCode || '').trim().toUpperCase()].filter(Boolean);
    const visited = new Set<string>(frontierCodes);

    for (let lvl = 1; lvl <= 5; lvl++) {
      const nextFrontier: string[] = [];
      const levelMembersAll: any[] = [];
      for (const code of frontierCodes) {
        const children = bySponsor.get(code) || [];
        for (const ch of children) {
          const chCode = String(ch.referralCode || '').trim().toUpperCase();
          if (chCode && !visited.has(chCode)) {
            visited.add(chCode);
            nextFrontier.push(chCode);
          }
          levelMembersAll.push(ch);
        }
      }

      const filteredMembers = levelMembersAll.filter((m) => matchesPeriod(m.createdAt));
      const earned = (incomeTxs as any[])
        .filter((tx) => {
          if (!matchesPeriod(tx.createdAt)) return false;
          const levelTag = Number(tx.level || 0);
          const remarks = String(tx.remarks || tx.description || '').toLowerCase();
          return levelTag === lvl || remarks.includes(`level ${lvl}`);
        })
        .reduce((s, tx) => s + Number(tx.amount || 0), 0);

      levels.push({
        level: lvl,
        count: filteredMembers.length,
        earned,
        members: filteredMembers.slice(0, 50).map((m) => ({
          id: String(m._id),
          fullName: resolveUserName(m),
          referralCode: m.referralCode || '-',
          phoneNumber: m.phoneNumber || m.phone || '-',
          joinedAt: m.createdAt
            ? new Date(m.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
            : '-',
          earned: Number(m.shoppingCoins || m.walletBalance || 0),
        })),
      });

      frontierCodes = nextFrontier;
      if (frontierCodes.length === 0 && lvl >= 4) break;
    }

    return {
      success: true,
      found: true,
      customer: {
        id: String(rootUser._id),
        fullName: resolveUserName(rootUser),
        referralCode: rootUser.referralCode || '-',
        phoneNumber: rootUser.phoneNumber || rootUser.phone || '-',
        joinedAt: rootUser.createdAt
          ? new Date(rootUser.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          : '-',
        currentBalance: Number(rootUser.shoppingCoins ?? rootUser.walletBalance ?? 0),
      },
      levels,
    };
  }

  /**
   * Vendor Dashboard (Revenue Analytics Year, Transaction List, Purchase List)
   */
  @Get([
    'api/v1/admin/vendor-dashboard',
    'api/admin/vendor-dashboard',
    'admin/vendor-dashboard',
  ])
  @ApiOperation({ summary: 'Get Vendor Dashboard Revenue Analytics, Transaction List, and Purchase List' })
  async getVendorDashboard(
    @Query('vendorQuery') vendorQueryRaw?: string,
    @Query('city') city?: string,
    @Query('year') yearRaw?: string,
  ) {
    const db = this.db;
    const now = new Date();
    const targetYear = yearRaw && /^\d{4}$/.test(yearRaw.trim()) ? Number(yearRaw.trim()) : now.getFullYear();
    const q = (vendorQueryRaw || '').trim();
    const cityFilter = city && !city.toLowerCase().startsWith('all') ? city.trim().toLowerCase() : '';

    const vendorFilter: any = {};
    if (cityFilter) vendorFilter.city = new RegExp(cityFilter, 'i');
    if (q) {
      vendorFilter.$or = [
        { vendorCode: new RegExp(q, 'i') },
        { ownerPhone: new RegExp(q, 'i') },
        { storeName: new RegExp(q, 'i') },
      ];
    }

    const matchingVendors = await db.collection('vendors').find(vendorFilter).toArray().catch(() => []);
    const vendorMap = new Map<string, any>();
    for (const v of matchingVendors as any[]) vendorMap.set(String(v._id), v);

    const hasScope = Boolean(q || cityFilter);
    const vendorIds = (matchingVendors as any[]).map((v) => v._id);

    const txFilter: any = hasScope
      ? { $or: [{ vendorId: { $in: vendorIds } }, { vendorId: { $in: vendorIds.map(String) } }] }
      : {};

    const [vendorTxs, collections] = await Promise.all([
      db.collection('vendor_transactions').find(txFilter).sort({ createdAt: 1 }).toArray().catch(() => []),
      db.collection('vendor_collection_requests').find(txFilter).sort({ createdAt: 1 }).toArray().catch(() => []),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const revenueMonthly = monthNames.map((label) => ({
      label,
      totalSales: 0,
      collections: 0,
      pointsUsed: 0,
    }));

    let runningBalance = 0;
    const transactions: any[] = [];
    const purchases: any[] = [];

    for (const tx of vendorTxs as any[]) {
      const dt = tx.createdAt ? new Date(tx.createdAt) : new Date();
      const totalAmt = Number(tx.billAmount || tx.totalAmount || 0);
      const ptsUsed = Number(tx.coinsUsed || tx.pointsUsed || 0);
      const pct = Number(tx.vendorCustomerPersantage || tx.coinPercent || tx.commissionPercent || 10);
      const vendorAmt = Number(tx.vendorAmount ?? (totalAmt * pct) / 100);

      if (!isNaN(dt.getTime()) && dt.getFullYear() === targetYear) {
        revenueMonthly[dt.getMonth()].totalSales += totalAmt;
        revenueMonthly[dt.getMonth()].pointsUsed += ptsUsed;
      }

      runningBalance += vendorAmt;
      const vDoc = vendorMap.get(String(tx.vendorId));

      transactions.push({
        id: String(tx.legacyId || String(tx._id).slice(-6)).toUpperCase(),
        date: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
        time: dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        type: 'Credit',
        purchaseId: String(tx.purchaseCode || tx.legacyId || String(tx._id).slice(-4)).toUpperCase(),
        totalAmount: totalAmt,
        vendorAmount: vendorAmt,
        vendorPct: `${pct.toFixed(2)}%`,
        remark: tx.remarks || `Sale ₹${totalAmt} to ${tx.customerName || 'Customer'}`,
        availableBalance: runningBalance,
        createdAt: dt,
      });

      purchases.push({
        id: String(tx.purchaseCode || tx.legacyId || String(tx._id).slice(-4)).toUpperCase(),
        status: tx.status || 'Approved',
        date: dt.toLocaleDateString('en-GB').replace(/\//g, '-'),
        time: dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        customerName: tx.customerName || 'Customer',
        customerNumber: tx.customerPhone || tx.customerMobile || '-',
        customerCode: tx.customerCode || '-',
        vendorName: tx.storeName || vDoc?.storeName || 'Vendor',
        vendorNumber: vDoc?.ownerPhone || '-',
        vendorCode: vDoc?.vendorCode || '-',
        agentName: tx.agentName || '-',
        agentNumber: tx.agentPhone || '',
        agentCode: tx.agentCode || '',
        totalAmount: totalAmt,
        createdAt: dt,
      });
    }

    for (const col of collections as any[]) {
      const dt = col.createdAt ? new Date(col.createdAt) : new Date();
      const amt = Number(col.amount || 0);
      if (
        ['COLLECTED', 'APPROVED', 'COMPLETED'].includes(String(col.status || '').toUpperCase()) &&
        !isNaN(dt.getTime()) &&
        dt.getFullYear() === targetYear
      ) {
        revenueMonthly[dt.getMonth()].collections += amt;
      }
    }

    transactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    purchases.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return {
      success: true,
      year: targetYear,
      revenueMonthly,
      transactions: transactions.slice(0, 200),
      purchases: purchases.slice(0, 200),
    };
  }

  /**
   * Customer Dashboard (10 KPIs, 4 Charts, Points Purchase History, Purchase History, Referrals, Credit/Debit Ledger)
   */
  @Get([
    'api/v1/admin/customer-dashboard',
    'api/admin/customer-dashboard',
    'admin/customer-dashboard',
  ])
  @ApiOperation({ summary: 'Get complete Customer Dashboard KPIs, charts, referrals, and transactions' })
  async getCustomerDashboard(
    @Query('customerQuery') customerQueryRaw?: string,
    @Query('startDate') startDateStr?: string,
    @Query('endDate') endDateStr?: string,
  ) {
    const db = this.db;
    const q = (customerQueryRaw || '').trim();
    if (!q) {
      return { success: true, found: false, customer: null };
    }

    const now = new Date();
    const parseFlexDate = (raw?: string, endOfDay = false): Date | null => {
      if (!raw) return null;
      const clean = raw.trim();
      let d: Date | null = null;
      const dmy = clean.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      if (dmy) d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      else {
        const parsed = new Date(clean);
        if (!isNaN(parsed.getTime())) d = parsed;
      }
      if (!d || isNaN(d.getTime())) return null;
      if (endOfDay) d.setHours(23, 59, 59, 999);
      else d.setHours(0, 0, 0, 0);
      return d;
    };

    const startDate =
      parseFlexDate(startDateStr, false) || new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const endDate =
      parseFlexDate(endDateStr, true) || new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const user: any = await db.collection('users').findOne({
      $or: [
        { referralCode: new RegExp(`^${q}$`, 'i') },
        { phoneNumber: new RegExp(`^${q}$`, 'i') },
        { phone: new RegExp(`^${q}$`, 'i') },
      ],
    });

    if (!user) {
      return { success: true, found: false, customer: null };
    }

    const customerCode = user.referralCode || '-';
    const currentBalance = Number(user.shoppingCoins ?? user.walletBalance ?? 0);

    const [incomeTxs, coinTxsCust, vendorTxs, pointsPurchases, referredUsers, allVendors] = await Promise.all([
      db
        .collection('income_transactions')
        .find({ $or: [{ userId: user._id }, { userId: String(user._id) }] })
        .toArray()
        .catch(() => []),
      db
        .collection('coin_transactions')
        .find({ $or: [{ userId: user._id }, { userId: String(user._id) }, ...(customerCode !== '-' ? [{ customerCode }] : [])] })
        .toArray()
        .catch(() => []),
      db
        .collection('vendor_transactions')
        .find({ $or: [{ customerId: user._id }, { customerId: String(user._id) }, { userId: user._id }] })
        .toArray()
        .catch(() => []),
      db
        .collection('points_purchases')
        .find({ $or: [{ userId: user._id }, { userId: String(user._id) }, { customerCode: new RegExp(`^${customerCode}$`, 'i') }] })
        .toArray()
        .catch(() => []),
      db
        .collection('users')
        .find({ sponsorCode: new RegExp(`^${customerCode}$`, 'i') })
        .sort({ createdAt: -1 })
        .toArray()
        .catch(() => []),
      db.collection('vendors').find({}, { projection: { storeName: 1, vendorCode: 1, ownerPhone: 1 } }).toArray().catch(() => []),
    ]);

    const vendorMap = new Map<string, any>();
    for (const v of allVendors as any[]) vendorMap.set(String(v._id), v);

    const inRange = (dRaw: any) => {
      if (!dRaw) return false;
      const d = new Date(dRaw);
      return !isNaN(d.getTime()) && d >= startDate && d <= endDate;
    };

    const scopedIncome = [...(incomeTxs as any[]), ...(coinTxsCust as any[])].filter((t) => inRange(t.createdAt));
    const scopedPurchases = (vendorTxs as any[]).filter((t) => inRange(t.createdAt));
    const scopedPp = (pointsPurchases as any[]).filter((t) => inRange(t.createdAt));
    const scopedReferrals = (referredUsers as any[]).filter((u) => inRange(u.createdAt));

    let totalPointsEarned = 0;
    let totalPointsCredits = 0;
    let totalPointsReferrals = 0;
    let totalPointsUsed = 0;
    const ledgerRows: any[] = [];

    for (const tx of scopedIncome) {
      const amt = Number(tx.amount || tx.coins || 0);
      const isDebit = String(tx.direction || tx.txType || '').toUpperCase() === 'DEBIT' || amt < 0;
      const absAmt = Math.abs(amt);
      if (isDebit) {
        totalPointsUsed += absAmt;
      } else {
        totalPointsEarned += absAmt;
        totalPointsCredits += absAmt;
        if (String(tx.type || tx.category || '').toUpperCase().includes('REFERRAL')) {
          totalPointsReferrals += absAmt;
        }
      }
      const dt = tx.createdAt ? new Date(tx.createdAt) : new Date();
      ledgerRows.push({
        date: dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        type: isDebit ? 'Points Used' : 'Credits Earned',
        description: tx.remarks || tx.description || tx.title || tx.type || 'Credit',
        points: absAmt,
        amount: absAmt,
        isDebit,
        createdAt: dt,
      });
    }

    const purchaseHistory: any[] = [];
    for (const vtx of scopedPurchases) {
      const bill = Number(vtx.billAmount || vtx.totalAmount || 0);
      const ptsUsed = Number(vtx.coinsUsed || vtx.pointsUsed || 0);
      const custPct = Number(vtx.customerPercent || vtx.coinPercent || 10);
      const vendPct = Number(vtx.vendorPercent || vtx.commissionPercent || 15);
      const adminCol = Number(vtx.adminCollection || (bill * vendPct) / 100);
      const netAmt = Number(vtx.netAmount || bill - adminCol);
      const vDoc = vendorMap.get(String(vtx.vendorId));
      const dt = vtx.createdAt ? new Date(vtx.createdAt) : new Date();

      totalPointsUsed += ptsUsed;

      purchaseHistory.push({
        status: vtx.status || 'Approved',
        date: dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        vendor: vtx.storeName || vDoc?.storeName || 'Partner Store',
        code: vDoc?.vendorCode || vtx.vendorCode || '-',
        number: vDoc?.ownerPhone || '-',
        billAmount: bill,
        customerPct: `${custPct.toFixed(2)}%`,
        pointsUsed: ptsUsed,
        vendorPct: `${vendPct.toFixed(2)}%`,
        adminCollection: adminCol,
        netAmount: netAmt,
        createdAt: dt,
      });

      if (ptsUsed > 0) {
        ledgerRows.push({
          date: dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
          type: 'Points Used',
          description: `Purchase ₹${bill} at ${vtx.storeName || vDoc?.storeName || 'Store'} (${vtx.status || 'Approved'})`,
          points: ptsUsed,
          amount: bill,
          isDebit: true,
          createdAt: dt,
        });
      }
    }

    let ppSuccessful = 0;
    let ppPending = 0;
    let ppFailed = 0;
    let totalPurchasedInr = 0;
    let totalPurchasedPoints = 0;
    const pointsPurchaseHistory: any[] = [];

    for (const pp of scopedPp) {
      const st = String(pp.status || 'Pending').toUpperCase();
      const inr = Number(pp.amountInr || pp.amount || 0);
      const pts = Number(pp.points || pp.coins || inr);
      if (['SUCCESS', 'COMPLETED', 'APPROVED', 'PAID'].includes(st)) {
        ppSuccessful += 1;
        totalPurchasedInr += inr;
        totalPurchasedPoints += pts;
      } else if (['FAILED', 'REJECTED'].includes(st)) {
        ppFailed += 1;
      } else {
        ppPending += 1;
      }
      const dt = pp.createdAt ? new Date(pp.createdAt) : new Date();
      pointsPurchaseHistory.push({
        date: dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        time: dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        amountInr: inr,
        points: pts,
        status: pp.status || 'Pending',
        paymentId: pp.paymentId || pp.razorpayPaymentId || '-',
      });
    }

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const targetYear = startDate.getFullYear();
    const monthlyPointsPurchase = monthNames.map((label) => ({ label, revenue: 0, points: 0, transactions: 0 }));
    const monthlyPointsOverview = monthNames.map((label) => ({ label, earned: 0, used: 0 }));
    const monthlyPurchaseAmount = monthNames.map((label) => ({ label, amount: 0 }));

    for (const tx of scopedIncome) {
      const dt = new Date(tx.createdAt);
      if (isNaN(dt.getTime()) || dt.getFullYear() !== targetYear) continue;
      const amt = Math.abs(Number(tx.amount || tx.coins || 0));
      const isDebit = String(tx.direction || '').toUpperCase() === 'DEBIT' || Number(tx.amount || 0) < 0;
      if (isDebit) monthlyPointsOverview[dt.getMonth()].used += amt;
      else monthlyPointsOverview[dt.getMonth()].earned += amt;
    }

    for (const vtx of scopedPurchases) {
      const dt = new Date(vtx.createdAt);
      if (isNaN(dt.getTime()) || dt.getFullYear() !== targetYear) continue;
      monthlyPurchaseAmount[dt.getMonth()].amount += Number(vtx.billAmount || vtx.totalAmount || 0);
      monthlyPointsOverview[dt.getMonth()].used += Number(vtx.coinsUsed || vtx.pointsUsed || 0);
    }

    for (const pp of scopedPp) {
      const dt = new Date(pp.createdAt);
      if (isNaN(dt.getTime()) || dt.getFullYear() !== targetYear) continue;
      monthlyPointsPurchase[dt.getMonth()].revenue += Number(pp.amountInr || pp.amount || 0);
      monthlyPointsPurchase[dt.getMonth()].points += Number(pp.points || pp.coins || 0);
      monthlyPointsPurchase[dt.getMonth()].transactions += 1;
    }

    const daysInStartMonth = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0).getDate();
    const dailyPointsActivity = Array.from({ length: daysInStartMonth }, (_, i) => {
      const day = i + 1;
      let earned = 0;
      let used = 0;
      for (const l of ledgerRows) {
        const d = new Date(l.createdAt);
        if (d.getFullYear() === startDate.getFullYear() && d.getMonth() === startDate.getMonth() && d.getDate() === day) {
          if (l.isDebit) used += l.points;
          else earned += l.points;
        }
      }
      return {
        label: `${String(day).padStart(2, '0')} ${monthNames[startDate.getMonth()]}`,
        earned,
        used,
      };
    });

    ledgerRows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    purchaseHistory.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const fmtDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    return {
      success: true,
      found: true,
      customer: {
        id: String(user._id),
        name: user.name || user.fullName || 'Customer',
        code: customerCode,
        mobile: user.phoneNumber || user.phone || '-',
        currentBalance,
        periodLabel: `${fmtDate(startDate)} – ${fmtDate(endDate)}`,
        startMonthLabel: startDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
      },
      kpis: {
        totalPointsEarned,
        totalPointsCredits,
        totalPointsReferrals,
        totalPointsPurchase: totalPurchasedInr,
        totalPointsUsed,
        referralCustomersCount: scopedReferrals.length,
        referralPointsGiven: 0,
        availablePoints: currentBalance,
        totalPurchasedInr,
        totalPurchasedPoints,
      },
      charts: {
        monthlyPointsPurchase,
        dailyPointsActivity,
        monthlyPointsOverview,
        monthlyPurchaseAmount,
      },
      pointsPurchaseSummary: {
        successful: ppSuccessful,
        pending: ppPending,
        failed: ppFailed,
        average: ppSuccessful > 0 ? totalPurchasedInr / ppSuccessful : 0,
      },
      pointsPurchaseHistory,
      purchaseHistory,
      referralPointsGivenList: [],
      referralCustomers: (referredUsers as any[]).slice(0, 100).map((r) => ({
        name: r.fullName || 'Customer',
        code: r.referralCode || '-',
        mobile: r.phoneNumber || r.phone || '-',
        joinDate: r.createdAt
          ? new Date(r.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          : '-',
        pointsEarned: 0,
      })),
      transactionHistory: ledgerRows.slice(0, 200),
    };
  }

  /**
   * Purchase Dashboard (Customer-wise Purchase Summary + Expandable Category Breakdown)
   */
  @Get([
    'api/v1/admin/purchase-dashboard',
    'api/admin/purchase-dashboard',
    'admin/purchase-dashboard',
  ])
  @ApiOperation({ summary: 'Get Customer-wise Purchase Summary and Category Breakdown' })
  async getPurchaseDashboard(
    @Query('year') yearRaw?: string,
    @Query('month') monthRaw?: string,
    @Query('customerQuery') customerQueryRaw?: string,
  ) {
    const db = this.db;
    const now = new Date();
    const targetYear = yearRaw && /^\d{4}$/.test(yearRaw.trim()) ? Number(yearRaw.trim()) : now.getFullYear();

    const fullMonths = [
      'january', 'february', 'march', 'april', 'may', 'june',
      'july', 'august', 'september', 'october', 'november', 'december',
    ];
    const mClean = (monthRaw || '').trim().toLowerCase();
    const monthIdx =
      mClean && !mClean.startsWith('all')
        ? fullMonths.findIndex((m) => m.startsWith(mClean.slice(0, 3)))
        : -1;

    const startDate =
      monthIdx >= 0
        ? new Date(targetYear, monthIdx, 1, 0, 0, 0, 0)
        : new Date(targetYear, 0, 1, 0, 0, 0, 0);
    const endDate =
      monthIdx >= 0
        ? new Date(targetYear, monthIdx + 1, 0, 23, 59, 59, 999)
        : new Date(targetYear, 11, 31, 23, 59, 59, 999);

    const q = (customerQueryRaw || '').trim().toLowerCase();

    const [txs, vendors] = await Promise.all([
      db
        .collection('vendor_transactions')
        .find({ createdAt: { $gte: startDate, $lte: endDate } })
        .toArray()
        .catch(() => []),
      db
        .collection('vendors')
        .find({}, { projection: { categoryName: 1, storeName: 1 } })
        .toArray()
        .catch(() => []),
    ]);

    const vendorMap = new Map<string, any>();
    for (const v of vendors as any[]) vendorMap.set(String(v._id), v);

    const customerMap = new Map<
      string,
      {
        customerName: string;
        code: string;
        mobile: string;
        purchases: number;
        totalAmount: number;
        totalDiscount: number;
        customerPaid: number;
        categories: Map<
          string,
          { category: string; purchases: number; totalAmount: number; discount: number; customerPaid: number }
        >;
      }
    >();

    for (const tx of txs as any[]) {
      const status = String(tx.status || 'Approved').toUpperCase();
      if (['FAILED', 'REJECTED', 'CANCELLED'].includes(status)) continue;

      const custCode = String(tx.customerCode || tx.referralCode || '-').trim();
      const custMobile = String(tx.customerPhone || tx.customerMobile || '-').trim();
      const custName = String(tx.customerName || 'Customer').trim();

      if (q && !custCode.toLowerCase().includes(q) && !custMobile.toLowerCase().includes(q) && !custName.toLowerCase().includes(q)) {
        continue;
      }

      const bill = Number(tx.billAmount || tx.totalAmount || 0);
      const discount = Number(tx.coinsUsed || tx.pointsUsed || tx.discountAmount || 0);
      const paid = Math.max(0, bill - discount);

      const vDoc = vendorMap.get(String(tx.vendorId));
      const category = String(tx.categoryName || vDoc?.categoryName || tx.storeName || vDoc?.storeName || 'General').trim();

      const key = `${custCode}|${custMobile}`;
      let row = customerMap.get(key);
      if (!row) {
        row = {
          customerName: custName,
          code: custCode,
          mobile: custMobile,
          purchases: 0,
          totalAmount: 0,
          totalDiscount: 0,
          customerPaid: 0,
          categories: new Map(),
        };
        customerMap.set(key, row);
      }
      row.purchases += 1;
      row.totalAmount += bill;
      row.totalDiscount += discount;
      row.customerPaid += paid;

      const catRow = row.categories.get(category) || {
        category,
        purchases: 0,
        totalAmount: 0,
        discount: 0,
        customerPaid: 0,
      };
      catRow.purchases += 1;
      catRow.totalAmount += bill;
      catRow.discount += discount;
      catRow.customerPaid += paid;
      row.categories.set(category, catRow);
    }

    const rows = Array.from(customerMap.values())
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .map((r, idx) => ({
        rank: idx + 1,
        customerName: r.customerName,
        code: r.code,
        mobile: r.mobile,
        purchases: r.purchases,
        totalAmount: r.totalAmount,
        totalDiscount: r.totalDiscount,
        customerPaid: r.customerPaid,
        breakdown: Array.from(r.categories.values()).sort((a, b) => b.totalAmount - a.totalAmount),
      }));

    const totalCustomers = rows.length;
    const totalPurchases = rows.reduce((s, r) => s + r.purchases, 0);
    const totalAmount = rows.reduce((s, r) => s + r.totalAmount, 0);
    const avgPerCustomer = totalCustomers > 0 ? totalAmount / totalCustomers : 0;

    const periodLabel =
      monthIdx >= 0
        ? `${startDate.toLocaleString('en-US', { month: 'long' })} ${targetYear}`
        : `All Months ${targetYear}`;

    return {
      success: true,
      periodLabel,
      kpis: {
        totalCustomers,
        totalPurchases,
        totalAmount,
        avgPerCustomer,
      },
      rows,
    };
  }

  /**
   * Daily Income Distribution - Get Execution History
   */
  @Get([
    'api/v1/admin/income-distribution/daily',
    'api/admin/income-distribution/daily',
    'admin/income-distribution/daily',
  ])
  @ApiOperation({ summary: 'Get daily income distribution records and status' })
  async getDailyIncomeDistribution(@Query('limit') limit?: string) {
    if (!this.dailyIncomeService) {
      return { success: false, message: 'Daily income distribution service unavailable' };
    }
    const history = await this.dailyIncomeService.getDistributionHistory(
      limit ? parseInt(limit, 10) : 30,
    );
    const latest = await this.dailyIncomeService.getLatestDistribution();
    return {
      success: true,
      latest,
      history,
    };
  }

  /**
   * Daily Income Distribution - Trigger Manual Execution
   */
  @Post([
    'api/v1/admin/income-distribution/run-daily',
    'api/admin/income-distribution/run-daily',
    'admin/income-distribution/run-daily',
  ])
  @ApiOperation({ summary: 'Trigger daily income distribution manually (12 AM Cron)' })
  async runDailyIncomeDistributionManually() {
    if (!this.dailyIncomeService) {
      return { success: false, message: 'Daily income distribution service unavailable' };
    }
    return this.dailyIncomeService.runDailyDistribution(true);
  }

  /**
   * Ultra-lightweight Delta Sync Endpoint (<1KB)
   * Only returns orders or inventory modified since requested timestamp.
   */
  @Get(['api/v1/sync-updates', 'api/sync-updates', 'sync-updates'])
  @ApiOperation({ summary: 'Ultra-lightweight Delta Sync endpoint (<1KB)' })
  async getSyncUpdates(
    @Query('since') sinceStr?: string,
    @Query('storeId') storeId?: string,
  ) {
    try {
      const db = this.db;
      if (!db) {
        return { success: false, hasChanges: false, error: 'Database not connected' };
      }

      const sinceDate = sinceStr ? new Date(sinceStr) : new Date(Date.now() - 30000);
      const query: any = {
        updatedAt: { $gte: sinceDate },
      };

      if (storeId) {
        try {
          query.$or = [
            { storeId: new Types.ObjectId(storeId) },
            { storeId: storeId },
          ];
        } catch {
          query.storeId = storeId;
        }
      }

      const changedOrders = await db.collection('orders').find(query, {
        projection: {
          _id: 1,
          orderNumber: 1,
          status: 1,
          bagBarcode: 1,
          totalAmount: 1,
          updatedAt: 1,
          deliveryPartnerId: 1,
        },
      }).limit(20).toArray();

      const changedInventory = await db.collection('inventory').find({
        updatedAt: { $gte: sinceDate },
        ...(storeId ? { storeId: storeId } : {}),
      }, {
        projection: {
          _id: 1,
          productId: 1,
          stock: 1,
          updatedAt: 1,
        },
      }).limit(20).toArray();

      const hasChanges = changedOrders.length > 0 || changedInventory.length > 0;

      return {
        success: true,
        hasChanges,
        timestamp: new Date().toISOString(),
        changedOrders: changedOrders.map((o) => ({
          id: o.orderNumber || o._id.toString(),
          orderNumber: o.orderNumber,
          status: o.status,
          bagBarcode: o.bagBarcode,
          totalAmount: o.totalAmount,
          updatedAt: o.updatedAt,
        })),
        changedInventory: changedInventory.map((i) => ({
          id: i._id.toString(),
          productId: i.productId?.toString(),
          stock: i.stock,
          updatedAt: i.updatedAt,
        })),
      };
    } catch (err: any) {
      return { success: false, hasChanges: false, error: err.message };
    }
  }

  /**
   * Admin Areas List
   */
  @Get(['api/admin/areas', 'admin/areas', 'api/v1/admin/areas'])
  @ApiOperation({ summary: 'Admin areas list with populated assigned stores from live MongoDB' })
  async getAdminAreas() {
    try {
      const db = this.db;
      if (!db) return [];
      const [areas, stores] = await Promise.all([
        db.collection('areas').find({ isActive: { $ne: false } }).toArray(),
        db.collection('stores').find({ isActive: { $ne: false }, deletedAt: { $exists: false } }).toArray(),
      ]);

      return areas.map((a: any) => {
        const aId = a._id?.toString() || a.id;
        const matchingStore = stores.find((s: any) => {
          if (s.areaId && s.areaId.toString() === aId) return true;
          if (a.hubStoreId && s._id.toString() === a.hubStoreId.toString()) return true;
          if (s.areaName && a.name && s.areaName.toLowerCase() === a.name.toLowerCase()) return true;
          if (a.darkStore && s.name && s.name.toLowerCase() === a.darkStore.toLowerCase()) return true;
          return false;
        });

        const assignedStore = matchingStore ? {
          id: matchingStore._id.toString(),
          _id: matchingStore._id,
          name: matchingStore.name,
          code: matchingStore.code,
          address: matchingStore.address,
          coordinates: matchingStore.location?.coordinates || (matchingStore.longitude && matchingStore.latitude ? [matchingStore.longitude, matchingStore.latitude] : undefined),
          serviceRadiusKm: matchingStore.serviceRadiusKm || 5.0,
          estimatedDeliveryMinutes: matchingStore.estimatedDeliveryMinutes || 9,
          isActive: matchingStore.isActive !== false,
        } : null;

        return {
          id: aId,
          _id: aId,
          name: a.name,
          code: a.code || a.name?.toUpperCase().replace(/\s+/g, '_'),
          city: a.cityName || a.city || 'Ahmedabad',
          cityName: a.cityName || a.city || 'Ahmedabad',
          cityId: a.cityId?.toString ? a.cityId.toString() : (a.cityId || null),
          pincodes: a.pincodes || (a.pincode ? [a.pincode] : []),
          darkStore: matchingStore?.name || a.darkStore || `Wom Up ${a.name} Dark Store`,
          hubStoreId: matchingStore?._id?.toString() || a.hubStoreId?.toString() || null,
          assignedStore,
          assignedStores: assignedStore ? [assignedStore] : [],
          currentStoreCount: matchingStore ? 1 : 0,
          maxStores: Math.max(1, Number(a.maxStores) || 1),
          hasActiveStore: Boolean(matchingStore),
          isActive: a.isActive !== false,
          centerLat: a.centerLat || a.latitude,
          centerLng: a.centerLng || a.longitude,
          radiusKm: a.radiusKm || 5.0,
          defaultDeliveryMinutes: a.defaultDeliveryMinutes || 9,
          updatedAt: a.updatedAt,
        };
      });
    } catch {
      return [];
    }
  }

  /**
   * Master Realtime Snapshot: Live data synchronization for Admin App
   */
  @Get(['api/realtime-data', 'realtime-data', 'api/v1/realtime-data'])
  @ApiOperation({ summary: 'Master snapshot for Admin App (Orders, Users, Riders, Catalog, Stores, Inventory)' })
  async getRealtimeSnapshot() {
    try {
      const db = this.db;
      if (!db) {
        throw new Error('Database not connected');
      }

      const rawDeliveryPartners = await db.collection('delivery_partners').find({}).toArray();
      const partnerUserIds = rawDeliveryPartners.map((p) => p.userId?.toString()).filter(Boolean);

      // Only genuine customers (exclude delivery partners and admins).
      // Use a lean projection and cap at latest 500 records to prevent timeouts
      // with 44k+ migrated legacy users in Atlas.
      const userFilter = {
        isDeleted: { $ne: true },
        role: { $nin: ['DELIVERY_PARTNER', 'delivery_partner', 'ADMIN', 'admin'] },
        _id: {
          $nin: partnerUserIds
            .map((id) => {
              try { return new Types.ObjectId(id); } catch { return null; }
            })
            .filter(Boolean),
        },
      };
      const [users, totalUsers, scAgg] = await Promise.all([
        db.collection('users')
          .find(userFilter, {
            projection: {
              passwordHash: 0,
              legacyPasswordHash: 0,
              password: 0,
              refreshToken: 0,
              fcmToken: 0,
            },
          })
          .sort({ createdAt: -1 })
          .limit(500)
          .toArray(),
        db.collection('users').countDocuments(userFilter),
        db.collection('users').aggregate([
          { $group: { _id: null, total: { $sum: { $ifNull: ['$shoppingCoins', 0] } } } },
        ]).toArray(),
      ]);
      const totalShoppingCoins = Math.round((Number(scAgg?.[0]?.total) || 0) * 100) / 100;

      const orders = await db.collection('orders').find({}).toArray();

      // Enrich delivery partners with exact completed and active orders count
      const deliveryPartners = rawDeliveryPartners.map((p: any) => {
        const pIdStr = p._id.toString();
        const uIdStr = p.userId ? p.userId.toString() : '';

        const isOrderOfPartner = (o: any) => {
          const oPartnerId = (typeof o.deliveryPartnerId === 'object' ? o.deliveryPartnerId?._id : o.deliveryPartnerId)?.toString();
          const oRiderId = (typeof o.riderId === 'object' ? o.riderId?._id : o.riderId)?.toString();
          return oPartnerId === pIdStr || oRiderId === pIdStr || (uIdStr && (oPartnerId === uIdStr || oRiderId === uIdStr));
        };

        const deliveredOrdersCount = orders.filter((o: any) => isOrderOfPartner(o) && ['DELIVERED', 'COMPLETED'].includes(o.status)).length;
        const activeOrdersCount = orders.filter((o: any) => isOrderOfPartner(o) && ['OUT_FOR_DELIVERY', 'PICKED_UP', 'REACHED_STORE', 'ASSIGNED'].includes(o.status)).length;
        const effectiveCompleted = Math.max(deliveredOrdersCount, Number(p.completedDeliveries) || Number(p.totalDeliveries) || 0);

        return {
          ...p,
          completedDeliveries: effectiveCompleted,
          totalDeliveries: effectiveCompleted,
          activeDeliveries: activeOrdersCount,
        };
      });

      const rawProducts = await db.collection('products').find({}).toArray();
      const products = rawProducts.map((p: any) => ({
        ...p,
        storeScope: p.storeScope === 'SPECIFIC' ? 'SPECIFIC' : 'ALL',
        assignedStoreIds: Array.isArray(p.assignedStoreIds)
          ? p.assignedStoreIds.map((id: any) => id?.toString?.() || String(id))
          : [],
      }));
      const categories = await db.collection('categories').find({}).toArray();
      const rawAreas = await db.collection('areas').find({ isActive: { $ne: false } }).toArray();
      const rawStores = await db.collection('stores').find({
        deletedAt: { $exists: false },
        isActive: { $ne: false },
      }).toArray();
      const storeStaffList = await db.collection('store_staff').find({}).toArray();

      const stores = rawStores.map((store: any) => {
        const sId = store._id.toString();
        const staffAtStore = storeStaffList.filter(
          (st: any) => st.storeId && (st.storeId.toString() === sId),
        );
        const staffOnShift = staffAtStore.filter((st: any) => st.isOnShift === true).length;
        const effectiveStaffOnShift = staffOnShift > 0
          ? staffOnShift
          : (store.isOnShift === true ? 1 : 0);
        const effectiveStaffTotal = Math.max(staffAtStore.length, effectiveStaffOnShift, 1);
        const isOnline = (store.isActive !== false) && (effectiveStaffOnShift > 0);

        return {
          ...store,
          staffOnShift: effectiveStaffOnShift,
          staffTotal: effectiveStaffTotal,
          isOnShift: effectiveStaffOnShift > 0,
          isOnline,
        };
      });

      const areas = rawAreas.map((area: any) => {
        const aId = area._id.toString();
        const areaStores = rawStores.filter((s: any) => {
          if (s.isActive === false) return false;
          if (s.areaId && s.areaId.toString() === aId) return true;
          if (s.areaName && area.name && s.areaName.toLowerCase() === area.name.toLowerCase()) return true;
          return false;
        });
        const maxStores = Math.max(1, Number(area.maxStores) || 1);
        const currentStoreCount = areaStores.length;
        const availableSlots = Math.max(0, maxStores - currentStoreCount);
        const isFull = currentStoreCount >= maxStores;

        return {
          ...area,
          id: aId,
          maxStores,
          currentStoreCount,
          availableSlots,
          isFull,
          storeRoutingStrategy: area.storeRoutingStrategy || 'NEAREST',
          hasActiveStore: currentStoreCount > 0,
          assignedStores: areaStores.map((s: any) => ({
            id: s._id.toString(),
            _id: s._id,
            name: s.name,
            code: s.code,
            loginId: s.loginId,
            address: s.address,
            phone: s.phone,
            email: s.email,
            location: s.location,
            coordinates: s.location?.coordinates || s.coordinates || (s.longitude && s.latitude ? [s.longitude, s.latitude] : undefined),
            latitude: s.location?.coordinates ? s.location.coordinates[1] : s.latitude,
            longitude: s.location?.coordinates ? s.location.coordinates[0] : s.longitude,
            serviceRadiusKm: s.serviceRadiusKm || 4.5,
            estimatedDeliveryMinutes: s.estimatedDeliveryMinutes || 9,
            isActive: s.isActive !== false,
          })),
          assignedStore: areaStores[0] || null,
        };
      });

      const rawInventory = await db.collection('inventory').find({}).toArray();
      const inventory = rawInventory.map((inv: any) => ({
        ...inv,
        availableQty: Math.max(0, Number(inv.availableQty ?? inv.stock ?? 0)),
        stock: Math.max(0, Number(inv.stock ?? inv.availableQty ?? 0)),
        isHiddenInStore: Boolean(inv.isHiddenInStore),
      }));
      const rawCoinTransactions = await db.collection('coin_transactions').find({}).sort({ createdAt: -1 }).limit(500).toArray();
      const coinUserMap = new Map<string, string>();
      for (const u of users) {
        if (u._id) coinUserMap.set(u._id.toString(), u.name || u.fullName || 'Customer');
      }
      const missingCoinUserIds = Array.from(
        new Set(
          rawCoinTransactions
            .map((ct: any) => ct.userId?.toString?.())
            .filter((id: string | undefined): id is string => Boolean(id) && !coinUserMap.has(id) && Types.ObjectId.isValid(id))
        )
      ).map((id) => new Types.ObjectId(id));
      if (missingCoinUserIds.length > 0) {
        const extraUsers = await db.collection('users')
          .find({ _id: { $in: missingCoinUserIds } }, { projection: { name: 1, fullName: 1 } })
          .toArray();
        for (const eu of extraUsers) {
          coinUserMap.set(eu._id.toString(), eu.name || eu.fullName || 'Customer');
        }
      }
      const coinTransactions = rawCoinTransactions.map((ct: any) => ({
        ...ct,
        userName: ct.userName || coinUserMap.get(ct.userId?.toString?.() || '') || 'Customer',
      }));
      const coupons = await db.collection('coupons').find({}).toArray();
      const orderHistory = await db.collection('order_status_history').find({}).sort({ timestamp: -1, createdAt: -1 }).limit(500).toArray();
      const addresses = await db.collection('addresses').find({}).toArray();
      const printOrders = await db.collection('print_orders').find({}).toArray();
      const productVariants = await db.collection('product_variants').find({}).toArray();
      const rawAreaPricing = await db.collection('area_pricing').find({}).sort({ updatedAt: 1 }).toArray();
      const uniqueAreaPricingMap = new Map<string, any>();
      for (const ap of rawAreaPricing) {
        const vKey = ap.variantId?.toString?.() || String(ap.variantId || '');
        const aKey = ap.areaId?.toString?.() || String(ap.areaId || '');
        if (vKey && aKey) {
          uniqueAreaPricingMap.set(`${vKey}:::${aKey}`, ap);
        }
      }
      const areaPricing = Array.from(uniqueAreaPricingMap.values());
      const cities = await db.collection('cities').find({}).sort({ sortOrder: 1, name: 1 }).limit(500).toArray();
      const banners = await db.collection('banners').find({}).sort({ sortOrder: 1 }).toArray();

      return {
        success: true,
        users,
        totalUsers,
        totalShoppingCoins,
        deliveryPartners,
        orders,
        products,
        productVariants,
        areaPricing,
        categories,
        cities,
        areas,
        stores,
        inventory,
        coinTransactions,
        coupons,
        banners,
        orderHistory,
        addresses,
        printOrders,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        users: [],
        deliveryPartners: [],
        orders: [],
        products: [],
        categories: [],
        cities: [],
        areas: [],
        stores: [],
        inventory: [],
      };
    }
  }

  /**
   * Paginated Customers list endpoint (supports ALL 44k+ users with search & filters)
   */
  @Get(['api/admin/customers', 'api/admin/users'])
  async getCustomers(
    @Query('page') pageParam?: string,
    @Query('limit') limitParam?: string,
    @Query('search') searchParam?: string,
    @Query('status') statusParam?: string,
    @Query('city') cityParam?: string,
    @Query('area') areaParam?: string,
    @Query('from') fromParam?: string,
    @Query('to') toParam?: string,
  ) {
    const db = this.db;
    const page = Math.max(1, parseInt(pageParam || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(limitParam || '20', 10) || 20));
    const skip = (page - 1) * limit;

    const rawDeliveryPartners = await db.collection('delivery_partners').find({}, { projection: { userId: 1 } }).toArray();
    const partnerObjectIds = rawDeliveryPartners
      .map((p) => {
        const id = p.userId?.toString();
        if (!id) return null;
        try { return new Types.ObjectId(id); } catch { return null; }
      })
      .filter(Boolean);

    const baseFilter: any = {
      isDeleted: { $ne: true },
      role: { $nin: ['DELIVERY_PARTNER', 'delivery_partner', 'ADMIN', 'admin'] },
    };
    if (partnerObjectIds.length > 0) {
      baseFilter._id = { $nin: partnerObjectIds };
    }

    const andClauses: any[] = [baseFilter];

    const search = (searchParam || '').trim();
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      andClauses.push({
        $or: [
          { fullName: regex },
          { name: regex },
          { phoneNumber: regex },
          { phone: regex },
          { email: regex },
          { referralCode: regex },
          { customerCode: regex },
          { legacyCustomerId: regex },
        ],
      });
    }

    const status = (statusParam || '').trim();
    if (status === 'Active') {
      andClauses.push({
        isBlocked: { $nin: [1, true] },
        isActive: { $ne: false },
        status: { $nin: ['Blocked', 'BLOCKED', 'SUSPENDED', 'INACTIVE'] },
      });
    } else if (status === 'Blocked') {
      andClauses.push({
        $or: [
          { isBlocked: { $in: [1, true] } },
          { isActive: false },
          { status: { $in: ['Blocked', 'BLOCKED', 'SUSPENDED'] } },
        ],
      });
    } else if (status === 'Pending KYC') {
      andClauses.push({
        customerKycStatus: { $nin: [2, 3, '2', '3'] },
        verificationStatus: { $nin: ['VERIFIED', 'REJECTED'] },
      });
    }

    const city = (cityParam || '').trim();
    if (city && city !== 'ALL' && city !== 'All') {
      const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      andClauses.push({ city: new RegExp(`^${escapedCity}$`, 'i') });
    }

    const area = (areaParam || '').trim();
    if (area && area !== 'ALL' && area !== 'All') {
      const escapedArea = area.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      andClauses.push({
        $or: [
          { area: new RegExp(escapedArea, 'i') },
          { address: new RegExp(escapedArea, 'i') },
        ],
      });
    }

    if (fromParam || toParam) {
      const createdAtFilter: any = {};
      if (fromParam) {
        const dFrom = new Date(fromParam);
        if (!isNaN(dFrom.getTime())) createdAtFilter.$gte = dFrom;
      }
      if (toParam) {
        const dTo = new Date(toParam);
        if (!isNaN(dTo.getTime())) createdAtFilter.$lte = dTo;
      }
      if (Object.keys(createdAtFilter).length > 0) {
        andClauses.push({ createdAt: createdAtFilter });
      }
    }

    const queryFilter = andClauses.length === 1 ? baseFilter : { $and: andClauses };

    const [customers, total, allTotal] = await Promise.all([
      db.collection('users')
        .find(queryFilter, {
          projection: {
            passwordHash: 0,
            legacyPasswordHash: 0,
            password: 0,
            refreshToken: 0,
            fcmToken: 0,
          },
        })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      db.collection('users').countDocuments(queryFilter),
      queryFilter === baseFilter
        ? Promise.resolve(-1)
        : db.collection('users').countDocuments(baseFilter),
    ]);

    const effectiveAllTotal = allTotal === -1 ? total : allTotal;

    // Enrich only the 20 users on the current page with order stats
    const pageUserIds = customers.map((c: any) => c._id);
    const pageUserIdStrings = pageUserIds.map((id: any) => id.toString());
    const pageOrders = pageUserIds.length > 0
      ? await db.collection('orders').find(
          { $or: [{ userId: { $in: pageUserIds } }, { userId: { $in: pageUserIdStrings } }] },
          { projection: { userId: 1, totalAmount: 1, total: 1 } },
        ).toArray()
      : [];

    const orderStats = new Map<string, { count: number; spend: number }>();
    for (const o of pageOrders) {
      const uid = o.userId?.toString();
      if (!uid) continue;
      const cur = orderStats.get(uid) || { count: 0, spend: 0 };
      cur.count += 1;
      cur.spend += Number(o.totalAmount ?? o.total ?? 0);
      orderStats.set(uid, cur);
    }

    const enriched = customers.map((u: any) => {
      const uid = u._id.toString();
      const stats = orderStats.get(uid) || { count: 0, spend: 0 };
      return {
        ...u,
        ordersCount: stats.count,
        totalSpend: stats.spend,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      success: true,
      count: enriched.length,
      total,
      allTotal: effectiveAllTotal,
      page,
      limit,
      totalPages,
      data: enriched,
    };
  }

  /**
   * Delivery Partners / Riders list endpoint
   */
  @Get('api/admin/riders')
  async getRiders() {
    const db = this.db;
    const riders = await db.collection('delivery_partners').find({}).toArray();
    return { success: true, count: riders.length, data: riders };
  }

  /**
   * Single Rider Details with Documents & Bank
   */
  @Get('api/admin/riders/:id')
  async getRiderById(@Param('id') id: string) {
    const db = this.db;
    let query: any = {};
    if (Types.ObjectId.isValid(id)) {
      query = { $or: [{ _id: new Types.ObjectId(id) }, { partnerCode: id }] };
    } else {
      query = { partnerCode: id };
    }

    const rider = await db.collection('delivery_partners').findOne(query);
    if (!rider) {
      return { success: false, error: 'Rider not found' };
    }

    let email = '';
    let userDoc: any = null;
    if (rider.userId) {
      try {
        userDoc = await db.collection('users').findOne({
          $or: [
            ...(Types.ObjectId.isValid(rider.userId) ? [{ _id: new Types.ObjectId(rider.userId.toString()) }] : []),
            { _id: rider.userId.toString() },
          ],
        });
      } catch (_) {}
      if (userDoc) {
        email = userDoc.email || '';
      }
    }

    let bankAccount: any = null;
    const bankDoc = await db.collection('rider_bank_accounts').findOne({
      $or: [
        { riderId: rider._id },
        { riderId: rider._id.toString() },
        ...(rider.userId ? [{ userId: rider.userId }, { userId: rider.userId.toString() }] : []),
      ],
    });

    if (bankDoc) {
      bankAccount = {
        accountNumber: bankDoc.accountNumberFull || bankDoc.accountNumber || bankDoc.maskedAccount || 'N/A',
        ifscCode: bankDoc.ifscCode || bankDoc.ifsc || 'N/A',
        bankName: bankDoc.bankName || 'N/A',
        accountHolderName: bankDoc.accountHolderName || rider.fullName || 'N/A',
        branchName: bankDoc.branchName || bankDoc.bankBranch || rider.bankBranch || '',
        upiId: bankDoc.upiId || rider.upiId || '',
        isVerified: bankDoc.isVerified || bankDoc.verificationStatus === 'VERIFIED' || rider.status === 'APPROVED',
      };
    } else if (rider.bankName || rider.accountNumber) {
      bankAccount = {
        accountNumber: rider.accountNumber || 'N/A',
        ifscCode: rider.ifscCode || 'N/A',
        bankName: rider.bankName || 'N/A',
        accountHolderName: rider.accountHolderName || rider.fullName || 'N/A',
        branchName: rider.bankBranch || '',
        upiId: rider.upiId || '',
        isVerified: rider.verificationStatus === 'VERIFIED' || rider.status === 'APPROVED',
      };
    }

    const documents = {
      dlFront: rider.dlImageUrl || rider.drivingLicenseUrl || userDoc?.dlFrontImage || (rider.documents && (rider.documents.dlFront || rider.documents.dlFrontUrl)) || null,
      dlBack: rider.dlBackUrl || userDoc?.dlBackImage || (rider.documents && (rider.documents.dlBack || rider.documents.dlBackUrl)) || null,
      dlNumber: rider.drivingLicense || rider.drivingLicenseNumber || rider.dlNumber || userDoc?.dlNumber || (rider.documents && rider.documents.dlNumber) || null,
      rcFront: rider.rcImageUrl || userDoc?.rcFrontImage || (rider.documents && (rider.documents.rcFront || rider.documents.rcFrontUrl)) || null,
      rcBack: rider.rcBackUrl || (rider.documents && (rider.documents.rcBack || rider.documents.rcBackUrl)) || null,
      rcNumber: rider.rcNumber || userDoc?.rcNumber || (rider.documents && rider.documents.rcNumber) || null,
      insurance: rider.vehicleInsuranceUrl || (rider.documents && (rider.documents.insurance || rider.documents.insuranceUrl)) || null,
      aadhaarFront: rider.aadharFrontUrl || userDoc?.aadharFrontImage || userDoc?.customer_image_aadhar_front || (rider.documents && (rider.documents.aadhaarFront || rider.documents.aadhaarFrontUrl)) || null,
      aadhaarBack: rider.aadharBackUrl || userDoc?.aadharBackImage || userDoc?.customer_image_aadhar_back || (rider.documents && (rider.documents.aadhaarBack || rider.documents.aadhaarBackUrl)) || null,
      profilePhoto: rider.profilePhotoUrl || userDoc?.avatar || (rider.documents && (rider.documents.profilePhoto || rider.documents.profilePhotoUrl)) || null,
    };

    return {
      success: true,
      data: {
        ...rider,
        email,
        bankAccount,
        bankDetails: bankAccount,
        documents,
      },
    };
  }

  /**
   * Update Rider
   */
  @Patch('api/admin/riders/:id')
  @Put('api/admin/riders/:id')
  async updateRider(@Param('id') id: string, @Body() updates: any) {
    const db = this.db;
    let query: any = {};
    if (Types.ObjectId.isValid(id)) {
      query = { $or: [{ _id: new Types.ObjectId(id) }, { partnerCode: id }] };
    } else {
      query = { partnerCode: id };
    }

    const rider = await db.collection('delivery_partners').findOne(query);
    if (!rider) {
      return { success: false, error: 'Rider not found' };
    }

    const fieldsToUpdate: any = {};
    if (updates.fullName !== undefined) fieldsToUpdate.fullName = updates.fullName;
    if (updates.name !== undefined) fieldsToUpdate.fullName = updates.name;
    if (updates.phoneNumber !== undefined) fieldsToUpdate.phoneNumber = updates.phoneNumber;
    if (updates.phone !== undefined) fieldsToUpdate.phoneNumber = updates.phone;
    if (updates.vehicleType !== undefined) fieldsToUpdate.vehicleType = updates.vehicleType;
    if (updates.vehicleNumber !== undefined) fieldsToUpdate.vehicleNumber = updates.vehicleNumber;
    if (updates.hubName !== undefined) fieldsToUpdate.hubName = updates.hubName;
    if (updates.hubId !== undefined) fieldsToUpdate.hubId = updates.hubId;
    if (updates.city !== undefined) fieldsToUpdate.city = updates.city;
    if (updates.status !== undefined) fieldsToUpdate.status = updates.status;
    if (updates.verificationStatus !== undefined) fieldsToUpdate.verificationStatus = updates.verificationStatus;
    if (updates.isOnline !== undefined) fieldsToUpdate.isOnline = Boolean(updates.isOnline);
    fieldsToUpdate.updatedAt = new Date();

    await db.collection('delivery_partners').updateOne({ _id: rider._id }, { $set: fieldsToUpdate });

    if (rider.userId && (fieldsToUpdate.fullName || fieldsToUpdate.phoneNumber)) {
      const userUpdate: any = {};
      if (fieldsToUpdate.fullName) userUpdate.name = fieldsToUpdate.fullName;
      if (fieldsToUpdate.phoneNumber) userUpdate.phone = fieldsToUpdate.phoneNumber;
      await db.collection('users').updateOne(
        { _id: new Types.ObjectId(rider.userId.toString()) },
        { $set: userUpdate },
      );
    }

    const updatedRider = await db.collection('delivery_partners').findOne({ _id: rider._id });

    try {
      this.trackingGateway?.server?.emit('rider_updated', {
        id: updatedRider._id.toString(),
        partnerCode: updatedRider.partnerCode,
        status: updatedRider.status,
        verificationStatus: updatedRider.verificationStatus,
        isOnline: updatedRider.isOnline,
        fullName: updatedRider.fullName,
        phoneNumber: updatedRider.phoneNumber,
        vehicleType: updatedRider.vehicleType,
        vehicleNumber: updatedRider.vehicleNumber,
        hubName: updatedRider.hubName,
        hubId: updatedRider.hubId,
        timestamp: new Date().toISOString(),
      });
      this.trackingGateway?.server?.emit('rider:updated', updatedRider);
    } catch (_) {}

    return { success: true, message: 'Rider updated successfully', data: updatedRider };
  }

  /**
   * Delete Rider
   */
  @Delete('api/admin/riders/:id')
  async deleteRider(@Param('id') id: string) {
    const db = this.db;
    let query: any = {};
    if (Types.ObjectId.isValid(id)) {
      query = { $or: [{ _id: new Types.ObjectId(id) }, { partnerCode: id }] };
    } else {
      query = { partnerCode: id };
    }

    const rider = await db.collection('delivery_partners').findOne(query);
    if (!rider) {
      return { success: false, error: 'Rider not found' };
    }

    await db.collection('delivery_partners').deleteOne({ _id: rider._id });
    await db.collection('rider_bank_accounts').deleteMany({
      $or: [{ riderId: rider._id }, { riderId: rider._id.toString() }],
    });
    await db.collection('rider_wallets').deleteMany({
      $or: [{ riderId: rider._id }, { riderId: rider._id.toString() }],
    });

    if (rider.userId) {
      try {
        const uId = Types.ObjectId.isValid(rider.userId) ? new Types.ObjectId(rider.userId.toString()) : rider.userId;
        await db.collection('users').deleteOne({ _id: uId });
      } catch (_) {}
    }

    try {
      this.trackingGateway?.server?.emit('rider_deleted', { id: rider._id.toString(), partnerCode: rider.partnerCode });
    } catch (_) {}

    return { success: true, message: 'Delivery partner deleted successfully' };
  }

  /**
   * Delete Customer Permanently (Supports all admin path variants & phone fallback)
   */
  @Delete([
    'api/admin/customers/:id',
    'api/admin/users/:id',
    'admin/customers/:id',
    'admin/users/:id',
    'api/v1/admin/customers/:id',
    'api/v1/admin/users/:id',
  ])
  async deleteCustomer(
    @Param('id') id: string,
    @Query('phone') phoneQuery?: string,
    @Body('phone') phoneBody?: string,
    @Query('adminName') adminNameQuery?: string,
    @Body('adminName') adminNameBody?: string,
  ) {
    const db = this.db;
    const phone = phoneQuery || phoneBody;
    const adminName = adminNameQuery || adminNameBody;

    let userObjId: Types.ObjectId | null = null;
    if (Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        userObjId = new Types.ObjectId(id);
      } catch (_) {}
    }

    const filterOr: any[] = [];
    if (userObjId) filterOr.push({ _id: userObjId });
    filterOr.push({ id }, { customId: id }, { customerId: id });
    if (phone) {
      filterOr.push({ phone }, { mobile: phone });
      const cleanPhone = phone.replace(/^\+91/, '').trim();
      filterOr.push({ phone: cleanPhone }, { phone: `+91${cleanPhone}` });
    }
    if (/^\+?\d{10,13}$/.test(id)) {
      const cleanIdPhone = id.replace(/^\+91/, '').trim();
      filterOr.push({ phone: id }, { phone: cleanIdPhone }, { phone: `+91${cleanIdPhone}` });
    }

    const existingUser = await db.collection('users').findOne({ $or: filterOr });
    const resolvedUserId = existingUser?._id || userObjId;
    const resolvedIdStr = existingUser?._id ? existingUser._id.toString() : id;

    let clawbackSummary = null;
    if (existingUser) {
      clawbackSummary = await reverseReferralBonusesForDeletedUser(
        db,
        existingUser,
        this.trackingGateway,
        adminName,
      );
    }

    // 1. Delete user from users collection
    await db.collection('users').deleteMany({ $or: filterOr });

    // 2. Delete related records
    const userRefs: any[] = [{ userId: id }, { userId: resolvedIdStr }];
    if (resolvedUserId) userRefs.push({ userId: resolvedUserId });

    await db.collection('addresses').deleteMany({ $or: userRefs }).catch(() => null);
    await db.collection('cart').deleteMany({ $or: userRefs }).catch(() => null);
    await db.collection('wallets').deleteMany({ $or: userRefs }).catch(() => null);
    await db.collection('notifications').deleteMany({
      $or: [{ recipientId: id }, { recipientId: resolvedIdStr }],
    }).catch(() => null);

    try {
      this.trackingGateway?.server?.emit('customer_deleted', { id, userId: resolvedIdStr });
    } catch (_) {}

    return {
      success: true,
      message: 'Customer deleted successfully',
      clawback: clawbackSummary,
    };
  }

  /**
   * Block / Unblock Customer
   */
  @Put([
    'api/admin/users/:id/block',
    'api/admin/customers/:id/block',
    'admin/users/:id/block',
    'admin/customers/:id/block',
    'api/v1/admin/users/:id/block',
    'api/v1/admin/customers/:id/block',
  ])
  @Post([
    'api/admin/users/:id/block',
    'api/admin/customers/:id/block',
    'admin/users/:id/block',
    'admin/customers/:id/block',
    'api/v1/admin/users/:id/block',
    'api/v1/admin/customers/:id/block',
  ])
  async toggleBlockCustomer(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const isBlocked = body.isBlocked === true || body.isBlocked === 1 || body.status === 'Blocked';

    let userObjId: Types.ObjectId | null = null;
    if (Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        userObjId = new Types.ObjectId(id);
      } catch (_) {}
    }

    const filterOr: any[] = [];
    if (userObjId) filterOr.push({ _id: userObjId });
    filterOr.push({ id }, { customId: id }, { customerId: id });

    await db.collection('users').updateOne(
      { $or: filterOr },
      {
        $set: {
          isBlocked: isBlocked ? 1 : 0,
          isActive: !isBlocked,
          status: isBlocked ? 'Blocked' : 'Active',
          updatedAt: new Date(),
        },
      },
    );

    try {
      this.trackingGateway?.server?.emit('customer_updated', {
        id,
        isBlocked: isBlocked ? 1 : 0,
        status: isBlocked ? 'Blocked' : 'Active',
      });
    } catch (_) {}

    return { success: true, isBlocked, message: isBlocked ? 'Customer blocked' : 'Customer unblocked' };
  }

  /**
   * Update Customer Details
   */
  @Put([
    'api/admin/users/:id',
    'api/admin/customers/:id',
    'admin/users/:id',
    'admin/customers/:id',
  ])
  @Patch([
    'api/admin/users/:id',
    'api/admin/customers/:id',
    'admin/users/:id',
    'admin/customers/:id',
  ])
  async updateCustomerDetails(@Param('id') id: string, @Body() updates: any) {
    const db = this.db;

    let userObjId: Types.ObjectId | null = null;
    if (Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        userObjId = new Types.ObjectId(id);
      } catch (_) {}
    }

    const filterOr: any[] = [];
    if (userObjId) filterOr.push({ _id: userObjId });
    filterOr.push({ id }, { customId: id }, { customerId: id });

    const updateFields: any = { updatedAt: new Date() };
    if (updates.name !== undefined) updateFields.name = updates.name;
    if (updates.firstName !== undefined) updateFields.firstName = updates.firstName;
    if (updates.surname !== undefined) updateFields.surname = updates.surname;
    if (updates.phone !== undefined) updateFields.phone = updates.phone;
    if (updates.email !== undefined) updateFields.email = updates.email;
    if (updates.address !== undefined) updateFields.address = updates.address;
    if (updates.status !== undefined) {
      updateFields.status = updates.status;
      updateFields.isBlocked = updates.status === 'Blocked' ? 1 : 0;
      updateFields.isActive = updates.status !== 'Blocked';
    }
    if (updates.isBlocked !== undefined) {
      updateFields.isBlocked = updates.isBlocked ? 1 : 0;
      updateFields.isActive = !updates.isBlocked;
    }

    await db.collection('users').updateOne({ $or: filterOr }, { $set: updateFields });

    try {
      this.trackingGateway?.server?.emit('customer_updated', { id, ...updateFields });
    } catch (_) {}

    return { success: true, message: 'Customer updated successfully' };
  }

  /**
   * Update Product Price
   */
  @Put(['api/products/price', 'api/admin/catalog/products/price'])
  async updateProductPrice(@Body() body: any) {
    const db = this.db;
    const { productName, sellingPrice, productId, mrp } = body;
    const sPrice = Number(sellingPrice);
    if (!productName && !productId) {
      return { success: false, error: 'Product name or ID is required' };
    }
    const filter = productId && Types.ObjectId.isValid(productId) ? { _id: new Types.ObjectId(productId) } : { name: productName };
    const prod = await db.collection('products').findOne(filter);
    if (prod) {
      const updateSet: any = { sellingPrice: sPrice, updatedAt: new Date() };
      if (mrp !== undefined) updateSet.mrp = Number(mrp);
      await db.collection('products').updateOne(
        { _id: prod._id },
        {
          $set: updateSet,
          $push: {
            priceHistory: {
              id: 'ph_' + Date.now(),
              oldSellingPrice: prod.sellingPrice,
              newSellingPrice: sPrice,
              changedBy: 'Admin Portal',
              changedAt: new Date(),
              notes: 'Price update from Admin Portal',
            },
          } as any,
        },
      );
      await db.collection('product_variants').updateMany(
        { productId: prod._id },
        { $set: { sellingPrice: sPrice, updatedAt: new Date() } },
      );

      // Invalidate home cache immediately
      clearHomeCache();

      // Real-time broadcast to all connected apps
      try {
        this.trackingGateway?.server?.emit('catalog:updated', {
          type: 'PRICE_UPDATE',
          productId: prod._id.toString(),
          productName: prod.name,
          sellingPrice: sPrice,
          mrp: updateSet.mrp || prod.mrp,
          timestamp: new Date().toISOString(),
        });
        this.trackingGateway?.server?.emit('catalog:price-updated', {
          productId: prod._id.toString(),
          productName: prod.name,
          price: sPrice,
        });
        this.trackingGateway?.server?.emit('inventory_update', {
          productId: prod._id.toString(),
          price: sPrice,
        });
      } catch (_) {}
    }
    return { success: true, message: 'Price updated and broadcasted to all apps' };
  }

  private parseAssignedStoreIds(rawIds: any, singleId?: any): { objIds: Types.ObjectId[]; strIds: string[] } {
    const rawList: string[] = [];
    if (Array.isArray(rawIds)) {
      for (const item of rawIds) {
        if (item) rawList.push(item.toString ? item.toString() : String(item));
      }
    }
    if (singleId) {
      rawList.push(singleId.toString ? singleId.toString() : String(singleId));
    }
    const strIds = Array.from(new Set(rawList.map((s) => s.trim()).filter(Boolean)));
    const objIds = strIds.filter((s) => Types.ObjectId.isValid(s)).map((s) => new Types.ObjectId(s));
    return { objIds, strIds };
  }

  private async ensureUniqueProductSlug(db: any, baseName: string, excludeId?: any): Promise<string> {
    const slugBase = (baseName || 'product')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'product';
    let slug = slugBase;
    let counter = 1;
    while (true) {
      const existing = await db.collection('products').findOne({
        slug,
        ...(excludeId ? { _id: { $ne: excludeId } } : {}),
      });
      if (!existing) return slug;
      slug = `${slugBase}-${counter++}`;
    }
  }

  private async ensureUniqueVariantSku(db: any, desiredSku: string, suffixSeed: string): Promise<string> {
    const base = (desiredSku || `SKU-${suffixSeed}`).trim();
    const existing = await db.collection('product_variants').findOne({ sku: base });
    if (!existing) return base;
    return `${base}-${Date.now().toString().slice(-5)}-${Math.floor(10 + Math.random() * 90)}`;
  }

  private async syncProductInventoryForScope(
    db: any,
    params: {
      productId: any;
      productName: string;
      category: string;
      variants: Array<{ _id: any; sku?: string; weightOrVolume?: string; stock?: number }>;
      defaultStock: number;
      shelfLocation: string;
      storeScope: 'ALL' | 'SPECIFIC';
      assignedStoreObjIds: Types.ObjectId[];
      assignedStoreStrIds: string[];
      pruneOtherStores?: boolean;
    },
  ) {
    const now = new Date();
    const prodIdStr = params.productId.toString();
    const prodCandidates: any[] = [params.productId, prodIdStr];

    let targetStores: any[] = [];
    if (params.storeScope === 'SPECIFIC') {
      const targetCandidates: any[] = [...params.assignedStoreObjIds, ...params.assignedStoreStrIds];
      if (targetCandidates.length > 0) {
        targetStores = await db.collection('stores').find({
          _id: { $in: targetCandidates },
          deletedAt: { $exists: false },
        }).toArray();
      }
      if (params.pruneOtherStores) {
        await db.collection('inventory').deleteMany({
          productId: { $in: prodCandidates },
          storeId: { $nin: targetCandidates },
        });
      }
    } else {
      targetStores = await db.collection('stores').find({
        isActive: { $ne: false },
        deletedAt: { $exists: false },
      }).toArray();
    }

    if (targetStores.length === 0) return;

    const variantEntries = params.variants.length > 0 ? params.variants : [null];
    for (const store of targetStores) {
      const storeIdObj = store._id;
      const storeIdStr = store._id.toString();
      for (const v of variantEntries) {
        const varIdObj = v?._id;
        const varIdStr = v?._id?.toString?.();
        const invStock = Math.max(0, Number(v?.stock ?? params.defaultStock ?? 50));

        const query: any = {
          storeId: { $in: [storeIdObj, storeIdStr] },
          productId: { $in: prodCandidates },
        };
        if (varIdObj) {
          query.variantId = { $in: [varIdObj, varIdStr] };
        }

        const existing = await db.collection('inventory').findOne(query);
        if (!existing) {
          await db.collection('inventory').insertOne({
            storeId: storeIdObj,
            storeName: store.name || 'Dark Store',
            warehouseId: storeIdObj,
            productId: params.productId,
            productName: params.productName,
            category: params.category || 'General',
            ...(varIdObj ? { variantId: varIdObj } : {}),
            sku: v?.sku || `SKU-${prodIdStr.slice(-6)}`,
            packSize: v?.weightOrVolume || '1 unit',
            availableQty: invStock,
            stock: invStock,
            reservedQty: 0,
            soldQty: 0,
            lowStockThreshold: 10,
            shelfLocation: params.shelfLocation || 'A1-R2',
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }
  }

  /**
   * Create Product in Master Catalog
   */
  @Post(['api/admin/catalog/products', 'api/catalog/products'])
  async addCatalogProduct(@Body() body: any) {
    const db = this.db;
    const {
      name,
      description,
      category,
      categoryId,
      brand,
      sellingPrice,
      mrp,
      costPrice,
      stock,
      stockKg,
      image,
      imageUrl,
      images,
      thumbnailUrl,
      unit,
      unitWeight,
      barcode,
      sku,
      shelfLocation,
      variants,
      storeScope,
      assignedStoreId,
      assignedStoreIds,
    } = body;

    const normalizedScope: 'ALL' | 'SPECIFIC' = storeScope === 'SPECIFIC' ? 'SPECIFIC' : 'ALL';
    const { objIds: storeObjIds, strIds: storeStrIds } = this.parseAssignedStoreIds(
      assignedStoreIds,
      assignedStoreId,
    );

    if (normalizedScope === 'SPECIFIC' && storeStrIds.length === 0) {
      return {
        success: false,
        error: 'Please select a specific dark store when Particular Store is chosen',
      };
    }

    const inputVariants = Array.isArray(variants) ? variants : [];
    const primaryInputVar = inputVariants.find((v: any) => v.isDefault) || inputVariants[0];
    const resolvedPrice = Number(sellingPrice ?? primaryInputVar?.sellingPrice ?? 0);
    const resolvedMrp = Number(mrp ?? primaryInputVar?.mrp ?? resolvedPrice);
    const resolvedStock = Number(stock ?? stockKg ?? primaryInputVar?.stock ?? 50);
    const cleanShelf = (shelfLocation || 'A1-R2').toString().trim().toUpperCase();
    const resolvedImg =
      (imageUrl || image || '').toString().trim() ||
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80';

    const resolvedCatId =
      categoryId && Types.ObjectId.isValid(String(categoryId))
        ? new Types.ObjectId(String(categoryId))
        : categoryId || 'Groceries';

    const uniqueSlug = await this.ensureUniqueProductSlug(db, name || 'New Product');
    const now = new Date();

    const newProd: any = {
      name: (name || 'New Product').toString().trim(),
      slug: uniqueSlug,
      brand: (brand || 'Womup Fresh').toString().trim(),
      description: (description || '').toString().trim(),
      category: category || 'Groceries',
      categoryId: resolvedCatId,
      quantityLabel: primaryInputVar?.weightOrVolume || unitWeight || '1 unit',
      sellingPrice: resolvedPrice,
      mrp: resolvedMrp,
      discountPercent: resolvedMrp > resolvedPrice && resolvedMrp > 0
        ? Math.round(((resolvedMrp - resolvedPrice) / resolvedMrp) * 100)
        : 0,
      costPrice: Number(costPrice || 0),
      stock: resolvedStock,
      shelfLocation: cleanShelf,
      imageUrl: resolvedImg,
      image: resolvedImg,
      images: Array.isArray(images) && images.length > 0 ? images : [resolvedImg],
      thumbnailUrl: (thumbnailUrl || resolvedImg).toString().trim(),
      unit: unit || 'unit',
      unitWeight: primaryInputVar?.weightOrVolume || unitWeight || '1 unit',
      barcode: barcode || 'BAR_' + Date.now(),
      sku: sku || primaryInputVar?.sku || 'SKU_' + Date.now(),
      storeScope: normalizedScope,
      assignedStoreIds: normalizedScope === 'SPECIFIC' ? storeObjIds : [],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    const res = await db.collection('products').insertOne(newProd);
    const prodId = res.insertedId;

    const insertedVariants: any[] = [];
    if (inputVariants.length > 0) {
      for (let i = 0; i < inputVariants.length; i++) {
        const v = inputVariants[i];
        const vPrice = Number(v.sellingPrice ?? resolvedPrice);
        const vMrp = Number(v.mrp ?? vPrice);
        const vStock = Number(v.stock ?? resolvedStock);
        const uniqueSku = await this.ensureUniqueVariantSku(
          db,
          v.sku || `${uniqueSlug}-${(v.weightOrVolume || 'unit').replace(/[^a-z0-9]+/gi, '').toLowerCase()}`,
          `${prodId.toString().slice(-5)}-${i}`,
        );
        const variantDoc = {
          productId: prodId,
          sku: uniqueSku,
          weightOrVolume: (v.weightOrVolume || v.packSize || '1 unit').toString().trim(),
          mrp: vMrp,
          sellingPrice: vPrice,
          discountPercent: vMrp > vPrice && vMrp > 0 ? Math.round(((vMrp - vPrice) / vMrp) * 100) : 0,
          stock: vStock,
          isDefault: v.isDefault !== undefined ? Boolean(v.isDefault) : i === 0,
          isActive: v.isActive !== false,
          createdAt: now,
          updatedAt: now,
        };
        const vRes = await db.collection('product_variants').insertOne(variantDoc);
        insertedVariants.push({ ...variantDoc, _id: vRes.insertedId, id: vRes.insertedId.toString() });
      }
    } else {
      const uniqueSku = await this.ensureUniqueVariantSku(db, newProd.sku, prodId.toString().slice(-6));
      const variantDoc = {
        productId: prodId,
        sku: uniqueSku,
        weightOrVolume: newProd.unitWeight || '1 unit',
        sellingPrice: resolvedPrice,
        mrp: resolvedMrp,
        discountPercent: newProd.discountPercent,
        stock: resolvedStock,
        isDefault: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      const vRes = await db.collection('product_variants').insertOne(variantDoc);
      insertedVariants.push({ ...variantDoc, _id: vRes.insertedId, id: vRes.insertedId.toString() });
    }

    await this.syncProductInventoryForScope(db, {
      productId: prodId,
      productName: newProd.name,
      category: newProd.category,
      variants: insertedVariants,
      defaultStock: resolvedStock,
      shelfLocation: cleanShelf,
      storeScope: normalizedScope,
      assignedStoreObjIds: storeObjIds,
      assignedStoreStrIds: storeStrIds,
      pruneOtherStores: false,
    });

    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'PRODUCT_CREATED',
        productId: prodId.toString(),
        storeScope: normalizedScope,
        assignedStoreIds: storeStrIds,
        product: { ...newProd, _id: prodId.toString(), variants: insertedVariants },
        timestamp: new Date().toISOString(),
      });
      this.trackingGateway?.server?.emit('inventory_update', {
        productId: prodId.toString(),
        newAvailableStock: resolvedStock,
      });
    } catch (_) {}

    return {
      success: true,
      data: {
        ...newProd,
        _id: prodId.toString(),
        id: prodId.toString(),
        assignedStoreIds: storeStrIds,
        variants: insertedVariants,
      },
    };
  }

  /**
   * Update Product in Master Catalog
   */
  @Put(['api/admin/catalog/products/:id', 'api/catalog/products/:id'])
  async updateCatalogProduct(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const prod = await db.collection('products').findOne(filter);
    if (!prod) {
      return { success: false, error: 'Product not found' };
    }

    const updateSet: any = { updatedAt: new Date() };
    if (body.name !== undefined) updateSet.name = body.name;
    if (body.brand !== undefined) updateSet.brand = body.brand;
    if (body.description !== undefined) updateSet.description = body.description;
    if (body.category !== undefined) updateSet.category = body.category;
    if (body.categoryId !== undefined) {
      updateSet.categoryId = Types.ObjectId.isValid(String(body.categoryId))
        ? new Types.ObjectId(String(body.categoryId))
        : body.categoryId;
    }
    if (body.sellingPrice !== undefined) updateSet.sellingPrice = Number(body.sellingPrice);
    if (body.mrp !== undefined) updateSet.mrp = Number(body.mrp);
    if (body.costPrice !== undefined) updateSet.costPrice = Number(body.costPrice);
    const preserveGlobalStock = Boolean(body.preserveGlobalStock);
    if (!preserveGlobalStock && (body.stock !== undefined || body.stockKg !== undefined)) {
      updateSet.stock = Number(body.stock ?? body.stockKg);
    }
    if (body.shelfLocation !== undefined) {
      updateSet.shelfLocation = String(body.shelfLocation).trim().toUpperCase();
    }
    if (body.imageUrl !== undefined || body.image !== undefined) {
      const img = (body.imageUrl || body.image || '').trim();
      updateSet.imageUrl = img;
      updateSet.image = img;
      updateSet.images = img ? [img] : [];
      updateSet.thumbnailUrl = img;
    }
    if (body.unit !== undefined) updateSet.unit = body.unit;
    if (body.unitWeight !== undefined) updateSet.unitWeight = body.unitWeight;
    if (body.isActive !== undefined) updateSet.isActive = Boolean(body.isActive);

    const hasScopeUpdate = body.storeScope !== undefined || body.assignedStoreIds !== undefined || body.assignedStoreId !== undefined;
    let effectiveScope: 'ALL' | 'SPECIFIC' = prod.storeScope === 'SPECIFIC' ? 'SPECIFIC' : 'ALL';
    let storeObjIds: Types.ObjectId[] = Array.isArray(prod.assignedStoreIds)
      ? prod.assignedStoreIds.map((sid: any) => Types.ObjectId.isValid(String(sid)) ? new Types.ObjectId(String(sid)) : sid)
      : [];
    let storeStrIds: string[] = storeObjIds.map((sid) => sid.toString());

    if (hasScopeUpdate) {
      effectiveScope = body.storeScope === 'SPECIFIC' ? 'SPECIFIC' : 'ALL';
      if (effectiveScope === 'SPECIFIC') {
        const parsed = this.parseAssignedStoreIds(body.assignedStoreIds, body.assignedStoreId);
        if (parsed.strIds.length === 0) {
          return { success: false, error: 'Please select a specific dark store' };
        }
        storeObjIds = parsed.objIds;
        storeStrIds = parsed.strIds;
        updateSet.storeScope = 'SPECIFIC';
        updateSet.assignedStoreIds = storeObjIds;
      } else {
        storeObjIds = [];
        storeStrIds = [];
        updateSet.storeScope = 'ALL';
        updateSet.assignedStoreIds = [];
      }
    }

    await db.collection('products').updateOne({ _id: prod._id }, { $set: updateSet });

    const updatedVariantsForInv: any[] = [];
    if (Array.isArray(body.variants) && body.variants.length > 0) {
      const incomingIds: Types.ObjectId[] = [];
      for (let i = 0; i < body.variants.length; i++) {
        const v = body.variants[i];
        const vPrice = Number(v.sellingPrice ?? updateSet.sellingPrice ?? prod.sellingPrice ?? 0);
        const vMrp = Number(v.mrp ?? vPrice);
        const vStock = Number(v.stock ?? updateSet.stock ?? prod.stock ?? 50);
        const rawVarId = v.id || v._id;

        if (rawVarId && Types.ObjectId.isValid(String(rawVarId))) {
          const vObjId = new Types.ObjectId(String(rawVarId));
          incomingIds.push(vObjId);
          await db.collection('product_variants').updateOne(
            { _id: vObjId, productId: prod._id },
            {
              $set: {
                ...(v.sku ? { sku: String(v.sku).trim() } : {}),
                weightOrVolume: String(v.weightOrVolume || v.packSize || '1 unit').trim(),
                sellingPrice: vPrice,
                mrp: vMrp,
                discountPercent: vMrp > vPrice && vMrp > 0 ? Math.round(((vMrp - vPrice) / vMrp) * 100) : 0,
                ...(preserveGlobalStock ? {} : { stock: vStock }),
                isDefault: v.isDefault !== undefined ? Boolean(v.isDefault) : i === 0,
                isActive: v.isActive !== false,
                updatedAt: new Date(),
              },
            },
          );
          updatedVariantsForInv.push({
            _id: vObjId,
            sku: v.sku,
            weightOrVolume: v.weightOrVolume || v.packSize || '1 unit',
            stock: vStock,
          });
        } else {
          const uniqueSku = await this.ensureUniqueVariantSku(
            db,
            v.sku || `${prod.slug || prod._id.toString().slice(-6)}-${(v.weightOrVolume || 'unit').replace(/[^a-z0-9]+/gi, '').toLowerCase()}`,
            `${prod._id.toString().slice(-5)}-${i}`,
          );
          const newVarDoc = {
            productId: prod._id,
            sku: uniqueSku,
            weightOrVolume: String(v.weightOrVolume || v.packSize || '1 unit').trim(),
            mrp: vMrp,
            sellingPrice: vPrice,
            discountPercent: vMrp > vPrice && vMrp > 0 ? Math.round(((vMrp - vPrice) / vMrp) * 100) : 0,
            stock: vStock,
            isDefault: v.isDefault !== undefined ? Boolean(v.isDefault) : i === 0,
            isActive: v.isActive !== false,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          const vInsert = await db.collection('product_variants').insertOne(newVarDoc);
          incomingIds.push(vInsert.insertedId);
          updatedVariantsForInv.push({ ...newVarDoc, _id: vInsert.insertedId });
        }
      }
      if (incomingIds.length > 0) {
        await db.collection('product_variants').updateMany(
          { productId: prod._id, _id: { $nin: incomingIds } },
          { $set: { isActive: false, updatedAt: new Date() } },
        );
      }
    } else if (body.sellingPrice !== undefined) {
      await db.collection('product_variants').updateMany(
        { productId: prod._id },
        { $set: { sellingPrice: Number(body.sellingPrice), updatedAt: new Date() } },
      );
    }

    if (hasScopeUpdate) {
      const variantsForInv =
        updatedVariantsForInv.length > 0
          ? updatedVariantsForInv
          : await db.collection('product_variants').find({ productId: prod._id, isActive: { $ne: false } }).toArray();
      await this.syncProductInventoryForScope(db, {
        productId: prod._id,
        productName: updateSet.name || prod.name,
        category: updateSet.category || prod.category || 'General',
        variants: variantsForInv,
        defaultStock: Number(updateSet.stock ?? prod.stock ?? 50),
        shelfLocation: updateSet.shelfLocation || prod.shelfLocation || 'A1-R2',
        storeScope: effectiveScope,
        assignedStoreObjIds: storeObjIds,
        assignedStoreStrIds: storeStrIds,
        pruneOtherStores: effectiveScope === 'SPECIFIC',
      });
    }

    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'PRODUCT_UPDATED',
        productId: prod._id.toString(),
        updates: updateSet,
        timestamp: new Date().toISOString(),
      });
      if (body.stock !== undefined) {
        this.trackingGateway?.server?.emit('inventory_update', {
          productId: prod._id.toString(),
          newAvailableStock: Number(body.stock),
        });
      }
    } catch (_) {}

    return { success: true, message: 'Product updated successfully' };
  }

  /**
   * Toggle Product Active Status
   */
  @Put(['api/admin/catalog/products/:id/status', 'api/catalog/products/:id/status'])
  async toggleCatalogProductStatus(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const isActive = Boolean(body.isActive);

    await db.collection('products').updateOne(filter, { $set: { isActive, updatedAt: new Date() } });
    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'STATUS_TOGGLE',
        productId: id,
        isActive,
        timestamp: new Date().toISOString(),
      });
    } catch (_) {}

    return { success: true, isActive };
  }

  /**
   * Delete Product
   */
  @Delete(['api/admin/catalog/products/:id', 'api/catalog/products/:id'])
  async deleteCatalogProduct(@Param('id') id: string) {
    const db = this.db;
    const pId: any = Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : id;

    await db.collection('products').deleteOne({ $or: [{ _id: pId }, { _id: id }] } as any);
    await db.collection('product_variants').deleteMany({ $or: [{ productId: pId }, { productId: id }] } as any);
    await db.collection('area_pricing').deleteMany({ $or: [{ productId: pId }, { productId: id }] } as any);
    await db.collection('inventory').deleteMany({ $or: [{ productId: pId }, { productId: id }] } as any);

    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'PRODUCT_DELETED',
        productId: id,
        timestamp: new Date().toISOString(),
      });
    } catch (_) {}

    return { success: true, message: 'Product deleted successfully' };
  }

  private async executeRemoveProductFromStore(id: string, storeId: string) {
    const db = this.db;
    const storeIdStr = (storeId || '').toString().trim();
    if (!storeIdStr) {
      return { success: false, error: 'storeId is required' };
    }
    const pObjId: any = Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : id;
    const prod = await db.collection('products').findOne({ $or: [{ _id: pObjId }, { _id: id }] } as any);
    if (!prod) {
      return { success: false, error: 'Product not found' };
    }

    const storeObjId: any = Types.ObjectId.isValid(storeIdStr) ? new Types.ObjectId(storeIdStr) : storeIdStr;
    const storeCandidates: any[] = [storeObjId, storeIdStr];
    const prodCandidates: any[] = [prod._id, prod._id.toString()];

    let remainingIds: string[] = [];
    if (prod.storeScope !== 'SPECIFIC') {
      const allActiveStores = await db.collection('stores').find({
        isActive: { $ne: false },
        deletedAt: { $exists: false },
      }).toArray();
      remainingIds = allActiveStores
        .map((s: any) => s._id?.toString?.() || String(s._id))
        .filter((sid: string) => sid && sid !== storeIdStr);
    } else {
      const currentIds = Array.isArray(prod.assignedStoreIds)
        ? prod.assignedStoreIds.map((sid: any) => sid?.toString?.() || String(sid)).filter(Boolean)
        : [];
      remainingIds = currentIds.filter((sid: string) => sid !== storeIdStr);
    }

    const { objIds: remainingObjIds, strIds: remainingStrIds } = this.parseAssignedStoreIds(remainingIds);
    await db.collection('products').updateOne(
      { _id: prod._id },
      {
        $set: {
          storeScope: 'SPECIFIC',
          assignedStoreIds: remainingObjIds,
          updatedAt: new Date(),
        },
      },
    );

    await db.collection('inventory').deleteMany({
      productId: { $in: prodCandidates },
      storeId: { $in: storeCandidates },
    } as any);

    clearHomeCache();

    try {
      const nowIso = new Date().toISOString();
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'PRODUCT_REMOVED_FROM_STORE',
        productId: prod._id.toString(),
        storeId: storeIdStr,
        storeScope: 'SPECIFIC',
        assignedStoreIds: remainingStrIds,
        timestamp: nowIso,
      });
      this.trackingGateway?.server?.emit('inventory_update', {
        productId: prod._id.toString(),
        storeId: storeIdStr,
        newAvailableStock: 0,
        timestamp: nowIso,
      });
    } catch (_) {}

    return {
      success: true,
      message: 'Product removed from this store only',
      productId: prod._id.toString(),
      storeId: storeIdStr,
      storeScope: 'SPECIFIC',
      assignedStoreIds: remainingStrIds,
    };
  }

  /**
   * Safe Store-Level Remove: Removes product visibility & inventory strictly from one dark store
   */
  @Delete(['api/admin/catalog/products/:id/store/:storeId', 'api/catalog/products/:id/store/:storeId'])
  async removeCatalogProductFromStoreDelete(@Param('id') id: string, @Param('storeId') storeId: string) {
    return this.executeRemoveProductFromStore(id, storeId);
  }

  @Post(['api/admin/catalog/products/:id/remove-store', 'api/catalog/products/:id/remove-store'])
  async removeCatalogProductFromStorePost(@Param('id') id: string, @Body('storeId') storeId: string) {
    return this.executeRemoveProductFromStore(id, storeId);
  }

  /**
   * Adjust Coins
   */
  @Post(['api/admin/customers/:id/reset-password', 'api/v1/admin/customers/:id/reset-password'])
  async resetCustomerPassword(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const rawPassword = String(body?.password || '').trim();
    if (rawPassword.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }
    const filter = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id as any };
    const user = await db.collection('users').findOne(filter);
    if (!user) {
      return { success: false, error: 'Customer not found' };
    }
    const passwordHash = await bcrypt.hash(rawPassword, 10);
    await db.collection('users').updateOne(filter, {
      $set: {
        passwordHash,
        displayPassword: rawPassword,
        updatedAt: new Date(),
      },
    });
    await db.collection('admin_audit_logs').insertOne({
      adminName: 'Admin',
      action: 'CUSTOMER_PASSWORD_RESET',
      target: user.name || user.phone || id,
      details: 'Admin reset customer password',
      createdAt: new Date(),
    }).catch(() => {});

    return {
      success: true,
      message: 'Password updated successfully',
      displayPassword: rawPassword,
    };
  }

  @Post(['api/coins/adjust', 'api/admin/finance/coins/adjust'])
  async adjustCoins(@Body() body: any) {
    const db = this.db;
    const { userId, amount, type, reason } = body;
    const numAmount = Math.abs(Number(amount) || 0);
    if (!numAmount) {
      return { success: false, error: 'Invalid coin amount' };
    }
    const filter = Types.ObjectId.isValid(userId) ? { _id: new Types.ObjectId(userId) } : { _id: userId };
    const user = await db.collection('users').findOne(filter);
    if (!user) {
      return { success: false, error: 'User not found' };
    }
    const current = Number(user.shoppingCoins !== undefined ? user.shoppingCoins : user.coins) || 0;
    const isDebit = type === 'Debit' || type === 'SPEND';
    const delta = isDebit ? -numAmount : numAmount;
    const nextBalance = Math.max(0, current + delta);
    const txType = isDebit ? 'SPEND' : 'EARN';
    const txDesc = reason || 'Admin adjustment';

    await db.collection('users').updateOne(filter, {
      $set: {
        coins: nextBalance,
        shoppingCoins: nextBalance,
        updatedAt: new Date(),
      },
    });

    const txDoc = {
      userId: user._id,
      userName: user.name || (user as any).fullName || 'Customer',
      coins: numAmount,
      amount: numAmount,
      type: txType,
      referenceType: 'ADMIN_ADJUSTMENT',
      description: txDesc,
      reason: txDesc,
      balanceBefore: current,
      balanceAfter: nextBalance,
      status: 'COMPLETED',
      createdAt: new Date(),
    };
    const insertRes = await db.collection('coin_transactions').insertOne(txDoc);

    try {
      this.trackingGateway?.server?.emit('coins_updated', {
        userId: user._id.toString(),
        coins: nextBalance,
        shoppingCoins: nextBalance,
        amount: numAmount,
        type: txType,
        reason: txDesc,
        timestamp: new Date().toISOString(),
      });
      this.trackingGateway?.server?.emit('wallet_updated', {
        userId: user._id.toString(),
        coins: nextBalance,
        shoppingCoins: nextBalance,
      });
    } catch (_) {}

    return {
      success: true,
      message: 'Coins adjusted successfully',
      balance: nextBalance,
      transaction: { ...txDoc, _id: insertRes.insertedId },
    };
  }

  /**
   * Update Order Status
   */
  @Put('api/admin/orders/:orderNumber/status')
  async updateOrderStatus(@Param('orderNumber') orderNumber: string, @Body() body: any) {
    const db = this.db;
    const { status, notes } = body;
    const order = await db.collection('orders').findOne({
      $or: [{ orderNumber }, { id: orderNumber }, ...(Types.ObjectId.isValid(orderNumber) ? [{ _id: new Types.ObjectId(orderNumber) }] : [])],
    });

    if (!order) {
      return { success: false, error: 'Order not found' };
    }

    await db.collection('orders').updateOne(
      { _id: order._id },
      {
        $set: { status, updatedAt: new Date() },
        $push: {
          timeline: {
            stage: status,
            timestamp: new Date().toISOString(),
            notes: notes || 'Status updated via Admin',
          },
        } as any,
      },
    );

    const payload = {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      status,
      notes: notes || 'Status updated via Admin',
      storeId: order.storeId ? order.storeId.toString() : undefined,
      deliveryPartnerId: order.deliveryPartnerId ? order.deliveryPartnerId.toString() : undefined,
      userId: order.userId ? order.userId.toString() : undefined,
      timestamp: new Date().toISOString(),
    };

    try {
      this.trackingGateway?.server?.emit('order_status', payload);
      this.trackingGateway?.server?.to(`order_${order._id.toString()}`).emit('order_status', payload);
      if (order.orderNumber) {
        this.trackingGateway?.server?.to(`order_${order.orderNumber}`).emit('order_status', payload);
      }
    } catch (_) {}

    return { success: true, message: 'Order status updated and broadcasted to all apps' };
  }

  /**
   * Cancel Order
   */
  @Post('api/admin/orders/:orderNumber/cancel')
  async cancelOrder(@Param('orderNumber') orderNumber: string, @Body() body: any) {
    const db = this.db;
    const { reason, refundAmount } = body;
    const order = await db.collection('orders').findOne({
      $or: [{ orderNumber }, { id: orderNumber }, ...(Types.ObjectId.isValid(orderNumber) ? [{ _id: new Types.ObjectId(orderNumber) }] : [])],
    });

    if (!order) {
      return { success: false, error: 'Order not found' };
    }

    await db.collection('orders').updateOne(
      { _id: order._id },
      {
        $set: {
          status: 'CANCELLED',
          cancelReason: reason || 'Cancelled by Admin',
          refundAmount: refundAmount || 0,
          updatedAt: new Date(),
        },
        $push: {
          timeline: {
            stage: 'CANCELLED',
            timestamp: new Date().toISOString(),
            notes: reason || 'Order cancelled by Admin',
          },
        } as any,
      },
    );

    const payload = {
      orderId: order._id.toString(),
      orderNumber: order.orderNumber,
      status: 'CANCELLED',
      reason: reason || 'Cancelled by Admin',
      storeId: order.storeId ? order.storeId.toString() : undefined,
      deliveryPartnerId: order.deliveryPartnerId ? order.deliveryPartnerId.toString() : undefined,
      userId: order.userId ? order.userId.toString() : undefined,
      timestamp: new Date().toISOString(),
    };

    try {
      this.trackingGateway?.server?.emit('order_status', payload);
      this.trackingGateway?.server?.to(`order_${order._id.toString()}`).emit('order_status', payload);
      if (order.orderNumber) {
        this.trackingGateway?.server?.to(`order_${order.orderNumber}`).emit('order_status', payload);
      }
    } catch (_) {}

    return { success: true, message: 'Order cancelled successfully and broadcasted to all apps' };
  }

  /**
   * Set Area Pricing
   */
  @Post(['api/admin/areas/pricing', 'api/admin/pricing'])
  async setAreaPricing(@Body() body: any) {
    const db = this.db;
    const { variantId, areaId, price, productId } = body;
    if (!variantId && !productId) {
      return { success: false, error: 'variantId or productId required' };
    }

    const vId = variantId && Types.ObjectId.isValid(variantId) ? new Types.ObjectId(variantId) : variantId;
    const aId = areaId && Types.ObjectId.isValid(areaId) ? new Types.ObjectId(areaId) : areaId;
    const pId = productId && Types.ObjectId.isValid(productId) ? new Types.ObjectId(productId) : productId;

    const filterConditions: any[] = [];
    if (vId && aId) {
      filterConditions.push(
        { variantId: vId, areaId: aId },
        { variantId: variantId.toString(), areaId: areaId.toString() },
      );
    } else if (pId && aId) {
      filterConditions.push(
        { productId: pId, areaId: aId },
        { productId: productId.toString(), areaId: areaId.toString() },
      );
    } else if (vId) {
      filterConditions.push({ variantId: vId });
    }

    const numericPrice = Number(price);
    const updateDoc: any = {
      price: numericPrice,
      sellingPrice: numericPrice,
      updatedAt: new Date(),
    };
    if (vId) updateDoc.variantId = vId;
    if (aId) updateDoc.areaId = aId;
    if (pId) updateDoc.productId = pId;
    if (body.mrp !== undefined) updateDoc.mrp = Number(body.mrp);
    if (body.stock !== undefined) updateDoc.stock = Number(body.stock);
    if (body.isAvailable !== undefined) updateDoc.isAvailable = Boolean(body.isAvailable);

    // Find all matching documents (covers both ObjectId and legacy String storage)
    const matchQuery = filterConditions.length > 0 ? { $or: filterConditions } : { variantId };
    const existingMatches = await db.collection('area_pricing').find(matchQuery).toArray();

    let targetDocId = existingMatches.length > 0 ? existingMatches[0]._id : null;
    if (existingMatches.length > 1) {
      // Retain the primary document and purge all duplicate legacy records
      const idsToDelete = existingMatches.slice(1).map((m: any) => m._id);
      await db.collection('area_pricing').deleteMany({ _id: { $in: idsToDelete } });
    }

    let savedDoc: any;
    if (targetDocId) {
      await db.collection('area_pricing').updateOne(
        { _id: targetDocId },
        { $set: updateDoc },
      );
      savedDoc = await db.collection('area_pricing').findOne({ _id: targetDocId });
    } else {
      updateDoc.createdAt = new Date();
      const insertRes = await db.collection('area_pricing').insertOne(updateDoc);
      savedDoc = await db.collection('area_pricing').findOne({ _id: insertRes.insertedId });
    }

    // Invalidate backend home cache immediately
    clearHomeCache();

    // Broadcast real-time catalog update to all connected apps (Customer, Store, Rider, Admin)
    try {
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'PRICE_UPDATE',
        productId: productId?.toString(),
        variantId: variantId?.toString(),
        areaId: areaId?.toString(),
        price: numericPrice,
        timestamp: new Date().toISOString(),
      });
      this.trackingGateway?.server?.emit('catalog:price-updated', {
        productId: productId?.toString(),
        variantId: variantId?.toString(),
        areaId: areaId?.toString(),
        price: numericPrice,
      });
      this.trackingGateway?.server?.emit('inventory_update', {
        productId: productId?.toString(),
        areaId: areaId?.toString(),
        price: numericPrice,
      });
    } catch (e) {}

    return {
      success: true,
      message: 'Area price updated and broadcasted',
      data: savedDoc,
    };
  }

  /**
   * Adjust Store Inventory Stock
   */
  @Post(['api/admin/stores/inventory/adjust', 'api/stores/inventory/adjust'])
  async adjustStoreInventoryStock(@Body() body: any) {
    const db = this.db;
    const { storeId, productId, variantId, deltaQty, reason, inventoryId, isHiddenInStore } = body;
    const delta = Number(deltaQty || 0);

    const pObjId = productId && Types.ObjectId.isValid(productId) ? new Types.ObjectId(productId) : productId;
    const sObjId = storeId && Types.ObjectId.isValid(storeId) ? new Types.ObjectId(storeId) : storeId;
    const vObjId = variantId && Types.ObjectId.isValid(variantId) ? new Types.ObjectId(variantId) : variantId;

    const filter: any = {};
    if (inventoryId && Types.ObjectId.isValid(inventoryId)) {
      filter._id = new Types.ObjectId(inventoryId);
    } else if (pObjId && sObjId) {
      const storeIn = sObjId !== storeId ? [sObjId, storeId.toString()] : [sObjId];
      const prodIn = pObjId !== productId ? [pObjId, productId.toString()] : [pObjId];
      filter.storeId = { $in: storeIn };
      filter.productId = { $in: prodIn };
      if (vObjId) {
        const varIn = vObjId !== variantId ? [vObjId, variantId.toString()] : [vObjId];
        filter.variantId = { $in: varIn };
      }
    } else if (pObjId) {
      filter.$or = [{ productId: pObjId }, { productId: productId.toString() }];
    }

    const invItem = await db.collection('inventory').findOne(filter);
    const prodDoc = pObjId ? await db.collection('products').findOne({ $or: [{ _id: pObjId }, { _id: productId }] }) : null;
    const currentStock = invItem
      ? Math.max(0, Number(invItem.availableQty ?? invItem.stock ?? 0))
      : Math.max(0, Number(prodDoc?.stock ?? 50));
    const newStock = Math.max(0, currentStock + delta);

    if (invItem) {
      const setPayload: any = {
        stock: newStock,
        availableQty: newStock,
        updatedAt: new Date(),
      };
      if (isHiddenInStore !== undefined) {
        setPayload.isHiddenInStore = Boolean(isHiddenInStore);
      }
      await db.collection('inventory').updateOne(
        { _id: invItem._id },
        { $set: setPayload },
      );
    } else if (pObjId) {
      const storeDoc = sObjId ? await db.collection('stores').findOne({ _id: sObjId }) : null;
      await db.collection('inventory').insertOne({
        productId: pObjId,
        productName: prodDoc?.name || 'Product',
        storeId: sObjId || null,
        storeName: storeDoc?.name || 'Dark Store',
        warehouseId: sObjId || null,
        ...(vObjId ? { variantId: vObjId } : {}),
        stock: newStock,
        availableQty: newStock,
        reservedQty: 0,
        soldQty: 0,
        lowStockThreshold: 10,
        shelfLocation: prodDoc?.shelfLocation || 'A1-R2',
        isHiddenInStore: Boolean(isHiddenInStore),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    // Only update master product.stock when no specific store was targeted (store-wise adjustments stay isolated per dark store)
    if (!storeId && pObjId) {
      try {
        await db.collection('products').updateOne(
          { $or: [{ _id: pObjId }, { _id: productId }] },
          { $set: { stock: newStock, updatedAt: new Date() } },
        );
      } catch (_) {}
    }

    clearHomeCache();

    try {
      const payload = {
        productId: productId?.toString(),
        variantId: variantId?.toString(),
        storeId: storeId?.toString(),
        newAvailableStock: newStock,
        newReservedStock: invItem?.reservedQty || 0,
        timestamp: new Date().toISOString(),
      };
      this.trackingGateway?.server?.emit('inventory_update', payload);
      this.trackingGateway?.server?.emit('catalog:updated', {
        type: 'STOCK_UPDATE',
        ...payload,
      });
    } catch (_) {}

    return { success: true, message: 'Stock adjusted successfully', stock: newStock };
  }

  /**
   * Update Inventory Shelf Location
   */
  @Post(['api/admin/stores/inventory/shelf', 'api/stores/inventory/shelf'])
  async updateInventoryShelf(@Body() body: any) {
    const db = this.db;
    const { inventoryId, storeId, productId, shelfLocation } = body;
    const pObjId = productId && Types.ObjectId.isValid(productId) ? new Types.ObjectId(productId) : productId;
    const sObjId = storeId && Types.ObjectId.isValid(storeId) ? new Types.ObjectId(storeId) : storeId;

    const filter: any = {};
    if (inventoryId && Types.ObjectId.isValid(inventoryId)) {
      filter._id = new Types.ObjectId(inventoryId);
    } else if (pObjId && sObjId) {
      filter.$or = [
        { productId: pObjId, storeId: sObjId },
        { productId: productId.toString(), storeId: storeId.toString() },
      ];
    } else if (pObjId) {
      filter.$or = [{ productId: pObjId }, { productId: productId.toString() }];
    }

    await db.collection('inventory').updateOne(
      filter,
      { $set: { shelfLocation, updatedAt: new Date() } },
      { upsert: false },
    );

    try {
      this.trackingGateway?.server?.emit('inventory_update', {
        productId: productId?.toString(),
        storeId: storeId?.toString(),
        shelfLocation,
      });
    } catch (_) {}

    return { success: true, shelfLocation };
  }

  /**
   * Operational Zones (Areas) CRUD
   */
  @Post(['api/admin/areas', 'admin/areas'])
  async createArea(@Body() body: any) {
    const db = this.db;
    const newArea: any = {
      name: body.name,
      code: body.code || body.name?.toUpperCase().replace(/\s+/g, '_'),
      cityId: body.cityId || null,
      city: body.city || 'Ahmedabad',
      darkStore: body.darkStore || '',
      address: body.address || '',
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      centerLat: body.centerLat || 23.0225,
      centerLng: body.centerLng || 72.5714,
      radiusKm: body.radiusKm || 5,
      defaultDeliveryMinutes: body.defaultDeliveryMinutes || 9,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const res = await db.collection('areas').insertOne(newArea);
    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('areas:updated', { ...newArea, _id: res.insertedId.toString() });
      this.trackingGateway?.server?.emit('catalog:updated', { type: 'AREA_CREATED' });
    } catch (_) {}

    return { success: true, data: { ...newArea, _id: res.insertedId.toString() }, id: res.insertedId.toString() };
  }

  @Put(['api/admin/areas/:id', 'admin/areas/:id'])
  async updateArea(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const updates: any = { ...body, updatedAt: new Date() };
    delete updates._id;
    delete updates.id;

    await db.collection('areas').updateOne(filter, { $set: updates });
    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('areas:updated', { id, ...updates });
      this.trackingGateway?.server?.emit('catalog:updated', { type: 'AREA_UPDATED' });
    } catch (_) {}

    return { success: true, message: 'Area updated successfully' };
  }

  @Delete(['api/admin/areas/:id', 'admin/areas/:id'])
  async deleteArea(@Param('id') id: string) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };

    await db.collection('areas').deleteOne(filter);
    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('areas:updated', { id, deleted: true });
    } catch (_) {}

    return { success: true, message: 'Area deleted successfully' };
  }

  /**
   * Pincodes Master & Serviceability Toggle (Admin)
   */
  @Get(['api/v1/admin/pincodes', 'api/admin/pincodes', 'admin/pincodes'])
  @ApiOperation({ summary: 'Get all database pincodes and their serviceability status' })
  async getAdminPincodes(
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    try {
      const db = this.db;
      if (!db) return { success: false, data: [] };

      const [rawAreas, rawApproved, rawStores, rawCities] = await Promise.all([
        db.collection('areas').find({}).toArray(),
        db.collection('approved_pincodes').find({}).toArray(),
        db.collection('stores').find({}).toArray(),
        db.collection('cities').find({}).toArray(),
      ]);

      const pincodeMap = new Map<string, any>();

      // 1. Process areas
      for (const area of rawAreas) {
        const aId = area._id.toString();
        const pins = Array.isArray(area.pincodes) && area.pincodes.length > 0
          ? area.pincodes
          : (area.pincode ? [area.pincode] : []);

        const city = rawCities.find((c: any) => c._id?.toString() === area.cityId?.toString() || c.id === area.cityId);
        const cityName = area.cityName || city?.name || area.city || 'Ahmedabad';

        const areaStores = rawStores.filter((s: any) => {
          if (s.isActive === false) return false;
          if (s.areaId && s.areaId.toString() === aId) return true;
          if (s.areaName && area.name && s.areaName.toLowerCase() === area.name.toLowerCase()) return true;
          return false;
        });
        const assignedStore = areaStores[0];
        const assignedStoreName = assignedStore ? assignedStore.name : (area.hasActiveStore ? 'Assigned Dark Store' : 'No Store Assigned');
        const polygonCoords = area.polygon?.coordinates?.[0]?.length || area.geometry?.coordinates?.[0]?.length || 0;

        for (const pin of pins) {
          const cleanPin = String(pin).trim();
          if (!cleanPin) continue;

          const appMatch = rawApproved.find((ap: any) => String(ap.pincode).trim() === cleanPin);

          let isActive = area.isActive !== false;
          let isIncomeEnabled = true;
          let isDeliveryAllowed = true;
          if (appMatch) {
            if (appMatch.isActive !== undefined) isActive = appMatch.isActive;
            if (appMatch.isDeliveryAllowed !== undefined) isDeliveryAllowed = appMatch.isDeliveryAllowed;
            if (appMatch.isIncomeEnabled !== undefined) isIncomeEnabled = appMatch.isIncomeEnabled;
            isActive = isActive && isDeliveryAllowed;
          }

          pincodeMap.set(`${cleanPin}_${aId}`, {
            id: appMatch?._id?.toString() || `${cleanPin}_${aId}`,
            _id: appMatch?._id?.toString() || `${cleanPin}_${aId}`,
            pincode: cleanPin,
            areaId: aId,
            areaName: area.name,
            areaCode: area.code,
            cityName,
            cityId: area.cityId?.toString(),
            isActive,
            isDeliveryAllowed,
            isIncomeEnabled,
            polygonCoordsCount: polygonCoords,
            assignedStoreName,
            hasActiveStore: areaStores.length > 0,
            slaMinutes: Number(area.slaMinutes) || 9,
            centerLat: area.centerLat,
            centerLng: area.centerLng,
            allPins: pins,
          });
        }
      }

      // 2. Process approved_pincodes (including Gujarat expansion locations)
      for (const app of rawApproved) {
        const cleanPin = String(app.pincode).trim();
        if (!cleanPin) continue;

        // Check if already mapped with this area or standalone
        const existingKey = Array.from(pincodeMap.keys()).find(k => k.startsWith(`${cleanPin}_`));
        if (existingKey) {
          const existing = pincodeMap.get(existingKey);
          if (existing) {
            existing.id = app._id.toString();
            existing._id = app._id.toString();
            if (app.isActive !== undefined) existing.isActive = app.isActive;
            if (app.isDeliveryAllowed !== undefined) existing.isDeliveryAllowed = app.isDeliveryAllowed;
            if (app.isIncomeEnabled !== undefined) existing.isIncomeEnabled = app.isIncomeEnabled;
            existing.isActive = existing.isActive && existing.isDeliveryAllowed;
          }
        } else {
          const city = rawCities.find((c: any) =>
            (c.name && app.cityName && c.name.toLowerCase() === app.cityName.toLowerCase()) ||
            (c._id?.toString() === app.cityId?.toString())
          );
          const store = rawStores.find((s: any) => {
            if (s.isActive === false) return false;
            if (app.storeId && (s._id?.toString() === app.storeId.toString() || s.id === app.storeId)) return true;
            if (app.storeName && s.name && s.name.toLowerCase() === app.storeName.toLowerCase()) return true;
            if (s.pincode && String(s.pincode).trim() === cleanPin) return true;
            if (app.areaId && s.areaId && s.areaId.toString() === app.areaId.toString()) return true;
            return false;
          });

          const isActive = app.isActive !== false && app.isDeliveryAllowed !== false;

          pincodeMap.set(`${cleanPin}_standalone`, {
            id: app._id.toString(),
            _id: app._id.toString(),
            pincode: cleanPin,
            areaId: app.areaId?.toString() || undefined,
            areaName: app.areaName || cleanPin,
            areaCode: app.areaCode || `AREA-${cleanPin}`,
            cityName: app.cityName || city?.name || 'Gujarat',
            cityId: city?._id?.toString() || app.cityId?.toString(),
            isActive,
            isDeliveryAllowed: app.isDeliveryAllowed !== false,
            isIncomeEnabled: app.isIncomeEnabled !== false,
            polygonCoordsCount: 0,
            assignedStoreName: store ? store.name : 'No Store Assigned',
            hasActiveStore: !!store,
            slaMinutes: 15,
            centerLat: app.latitude,
            centerLng: app.longitude,
            allPins: [cleanPin],
          });
        }
      }

      let list = Array.from(pincodeMap.values());

      // Filter by status: 'Active' | 'Inactive'
      if (status && status !== 'all' && status !== 'All') {
        const s = status.toLowerCase();
        if (s === 'active') {
          list = list.filter((item) => item.isActive);
        } else if (s === 'inactive') {
          list = list.filter((item) => !item.isActive);
        }
      }

      // Filter by search query
      if (search && search.trim()) {
        const q = search.toLowerCase().trim();
        list = list.filter((item) =>
          item.pincode.toLowerCase().includes(q) ||
          item.areaName.toLowerCase().includes(q) ||
          item.cityName.toLowerCase().includes(q) ||
          (item.areaCode && item.areaCode.toLowerCase().includes(q))
        );
      }

      return {
        success: true,
        count: list.length,
        total: list.length,
        data: list,
      };
    } catch (err: any) {
      return { success: false, message: err?.message, data: [] };
    }
  }

  @Patch(['api/v1/admin/pincodes/:id/toggle-status', 'api/admin/pincodes/:id/toggle-status', 'admin/pincodes/:id/toggle-status'])
  @Post(['api/v1/admin/pincodes/:id/toggle-status', 'api/admin/pincodes/:id/toggle-status'])
  @ApiOperation({ summary: 'Toggle Active/Inactive status for a PIN code or Area' })
  async togglePincodeStatus(@Param('id') id: string, @Body() body: any) {
    try {
      const db = this.db;
      if (!db) return { success: false, message: 'Database not connected' };

      const rawIsActive = body.isActive !== undefined ? body.isActive : (body.isDeliveryAllowed !== undefined ? body.isDeliveryAllowed : true);
      const isActive = Boolean(rawIsActive);
      const reqPincode = body.pincode ? String(body.pincode).trim() : null;
      const reqAreaId = body.areaId ? String(body.areaId).trim() : null;

      let targetPincode: string | null = reqPincode;
      let targetAreaId: string | null = reqAreaId;

      // Check if id is a 6-digit pincode
      if (/^\d{6}$/.test(id)) {
        targetPincode = id;
      } else if (Types.ObjectId.isValid(id)) {
        const appDoc = await db.collection('approved_pincodes').findOne({ _id: new Types.ObjectId(id) });
        if (appDoc) {
          targetPincode = targetPincode || appDoc.pincode;
          targetAreaId = targetAreaId || (appDoc.areaId ? appDoc.areaId.toString() : null);
        } else {
          const areaDoc = await db.collection('areas').findOne({ _id: new Types.ObjectId(id) });
          if (areaDoc) {
            targetAreaId = id;
            if (Array.isArray(areaDoc.pincodes) && areaDoc.pincodes.length > 0) {
              targetPincode = targetPincode || areaDoc.pincodes[0];
            }
          }
        }
      }

      // 1. Update approved_pincodes
      if (targetPincode) {
        await db.collection('approved_pincodes').updateMany(
          { pincode: targetPincode },
          {
            $set: {
              isActive,
              isDeliveryAllowed: isActive,
              isRegistrationAllowed: isActive,
              isIncomeEnabled: isActive,
              updatedAt: new Date(),
            },
          },
          { upsert: true }
        );
      } else if (id && Types.ObjectId.isValid(id)) {
        await db.collection('approved_pincodes').updateOne(
          { _id: new Types.ObjectId(id) },
          {
            $set: {
              isActive,
              isDeliveryAllowed: isActive,
              isRegistrationAllowed: isActive,
              isIncomeEnabled: isActive,
              updatedAt: new Date(),
            },
          }
        );
      }

      // 2. Update areas
      if (targetAreaId && Types.ObjectId.isValid(targetAreaId)) {
        await db.collection('areas').updateOne(
          { _id: new Types.ObjectId(targetAreaId) },
          { $set: { isActive, updatedAt: new Date() } }
        );
      } else if (targetPincode) {
        await db.collection('areas').updateMany(
          { pincodes: targetPincode },
          { $set: { isActive, updatedAt: new Date() } }
        );
      }

      // 3. Clear cache and notify WebSocket subscribers
      clearHomeCache();
      try {
        this.trackingGateway?.server?.emit('pincodes:updated', {
          id,
          pincode: targetPincode,
          isActive,
          isDeliveryAllowed: isActive,
          isIncomeEnabled: isActive,
        });
        this.trackingGateway?.server?.emit('areas:updated', {
          id: targetAreaId || id,
          isActive,
        });
      } catch (_) {}

      return {
        success: true,
        message: `Pincode ${targetPincode || id} is now ${isActive ? 'Active' : 'Inactive'}`,
        data: {
          id,
          pincode: targetPincode,
          areaId: targetAreaId,
          isActive,
          isDeliveryAllowed: isActive,
          isIncomeEnabled: isActive,
        },
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to update pincode status' };
    }
  }

  /**
   * Add New Pincode (Admin)
   */
  @Post(['api/v1/admin/pincodes', 'api/admin/pincodes', 'admin/pincodes'])
  @ApiOperation({ summary: 'Add a new pincode to serviceability and approved_pincodes' })
  async createAdminPincode(@Body() body: any) {
    try {
      const db = this.db;
      if (!db) return { success: false, message: 'Database not connected' };

      const rawPincode = body.pincode ? String(body.pincode).trim() : '';
      if (!rawPincode || !/^\d{6}$/.test(rawPincode)) {
        return { success: false, message: 'Please provide a valid 6-digit PIN code' };
      }

      // Check if pincode already exists
      const existing = await db.collection('approved_pincodes').findOne({ pincode: rawPincode });
      if (existing) {
        return { success: false, message: `PIN code ${rawPincode} already exists in serviceability master` };
      }

      // Resolve City
      let cityObjId: Types.ObjectId | null = null;
      let cityName = body.cityName || '';
      if (body.cityId && Types.ObjectId.isValid(body.cityId)) {
        cityObjId = new Types.ObjectId(body.cityId);
        const cityDoc = await db.collection('cities').findOne({ _id: cityObjId });
        if (cityDoc) cityName = cityDoc.name || cityName;
      }

      // Resolve Area
      let areaObjId: Types.ObjectId | null = null;
      let areaName = body.areaName || '';
      let areaCode = body.areaCode || '';
      if (body.areaId && Types.ObjectId.isValid(body.areaId)) {
        areaObjId = new Types.ObjectId(body.areaId);
        const areaDoc = await db.collection('areas').findOne({ _id: areaObjId });
        if (areaDoc) {
          areaName = areaDoc.name || areaName;
          areaCode = areaDoc.code || areaCode;
          if (!cityObjId && areaDoc.cityId) {
            cityObjId = Types.ObjectId.isValid(areaDoc.cityId) ? new Types.ObjectId(areaDoc.cityId) : null;
          }
          if (!cityName) cityName = areaDoc.cityName || areaDoc.city || '';
        }
      }

      // Resolve Dark Store
      let storeObjId: Types.ObjectId | null = null;
      let storeName = body.storeName || '';
      if (body.storeId && Types.ObjectId.isValid(body.storeId)) {
        storeObjId = new Types.ObjectId(body.storeId);
        const storeDoc = await db.collection('stores').findOne({ _id: storeObjId });
        if (storeDoc) storeName = storeDoc.name || storeName;
      }

      const isActive = body.isActive !== false;
      const isDeliveryAllowed = body.isDeliveryAllowed !== false && isActive;
      const isIncomeEnabled = body.isIncomeEnabled !== false;

      const newDoc = {
        pincode: rawPincode,
        areaId: areaObjId,
        areaName: areaName || rawPincode,
        areaCode: areaCode || `AREA-${rawPincode}`,
        cityId: cityObjId,
        cityName: cityName || 'Gujarat',
        storeId: storeObjId,
        storeName: storeName || (storeObjId ? 'Assigned Dark Store' : 'No Store Assigned'),
        isActive,
        isDeliveryAllowed,
        isIncomeEnabled,
        isRegistrationAllowed: true,
        slaMinutes: Number(body.slaMinutes) || 9,
        centerLat: Number(body.centerLat) || 23.0225,
        centerLng: Number(body.centerLng) || 72.5714,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await db.collection('approved_pincodes').insertOne(newDoc);

      // Also add to area's pincodes array if area was chosen
      if (areaObjId) {
        await db.collection('areas').updateOne(
          { _id: areaObjId },
          { $addToSet: { pincodes: rawPincode } }
        );
      }

      clearHomeCache();
      try {
        this.trackingGateway?.server?.emit('pincodes:created', {
          id: result.insertedId.toString(),
          pincode: rawPincode,
          areaId: areaObjId?.toString(),
          isActive,
        });
      } catch (_) {}

      return {
        success: true,
        message: `PIN code ${rawPincode} added successfully`,
        data: {
          id: result.insertedId.toString(),
          _id: result.insertedId.toString(),
          ...newDoc,
        },
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to create pincode' };
    }
  }

  /**
   * Edit / Update Pincode (Admin)
   */
  @Put(['api/v1/admin/pincodes/:id', 'api/admin/pincodes/:id', 'admin/pincodes/:id'])
  @Patch(['api/v1/admin/pincodes/:id', 'api/admin/pincodes/:id', 'admin/pincodes/:id'])
  @ApiOperation({ summary: 'Update an existing pincode and its area mapping' })
  async updateAdminPincode(@Param('id') id: string, @Body() body: any) {
    try {
      const db = this.db;
      if (!db) return { success: false, message: 'Database not connected' };

      let targetDoc: any = null;
      if (Types.ObjectId.isValid(id)) {
        targetDoc = await db.collection('approved_pincodes').findOne({ _id: new Types.ObjectId(id) });
      }
      if (!targetDoc && /^\d{6}$/.test(id)) {
        targetDoc = await db.collection('approved_pincodes').findOne({ pincode: id });
      }
      if (!targetDoc && id.includes('_')) {
        const pinPart = id.split('_')[0];
        targetDoc = await db.collection('approved_pincodes').findOne({ pincode: pinPart });
      }

      const oldPincode = targetDoc?.pincode || (/^\d{6}$/.test(id) ? id : (body.oldPincode || body.pincode));
      const newPincode = body.pincode ? String(body.pincode).trim() : oldPincode;

      if (!newPincode || !/^\d{6}$/.test(newPincode)) {
        return { success: false, message: 'Please provide a valid 6-digit PIN code' };
      }

      // If pincode changed, check for conflict
      if (newPincode !== oldPincode) {
        const conflict = await db.collection('approved_pincodes').findOne({ pincode: newPincode });
        if (conflict) {
          return { success: false, message: `PIN code ${newPincode} already exists in database` };
        }
      }

      // Resolve City
      let cityObjId = targetDoc?.cityId || null;
      let cityName = body.cityName || targetDoc?.cityName || '';
      if (body.cityId && Types.ObjectId.isValid(body.cityId)) {
        cityObjId = new Types.ObjectId(body.cityId);
        const cityDoc = await db.collection('cities').findOne({ _id: cityObjId });
        if (cityDoc) cityName = cityDoc.name || cityName;
      }

      // Resolve Area
      let newAreaObjId = body.areaId && Types.ObjectId.isValid(body.areaId) ? new Types.ObjectId(body.areaId) : targetDoc?.areaId || null;
      let areaName = body.areaName || targetDoc?.areaName || '';
      let areaCode = body.areaCode || targetDoc?.areaCode || '';
      if (body.areaId && Types.ObjectId.isValid(body.areaId)) {
        const areaDoc = await db.collection('areas').findOne({ _id: newAreaObjId });
        if (areaDoc) {
          areaName = areaDoc.name || areaName;
          areaCode = areaDoc.code || areaCode;
          if (!cityName) cityName = areaDoc.cityName || areaDoc.city || '';
        }
      }

      // Resolve Store
      let storeObjId = body.storeId && Types.ObjectId.isValid(body.storeId) ? new Types.ObjectId(body.storeId) : targetDoc?.storeId || null;
      let storeName = body.storeName || targetDoc?.storeName || '';
      if (body.storeId && Types.ObjectId.isValid(body.storeId)) {
        const storeDoc = await db.collection('stores').findOne({ _id: storeObjId });
        if (storeDoc) storeName = storeDoc.name || storeName;
      }

      const isActive = body.isActive !== undefined ? Boolean(body.isActive) : (targetDoc?.isActive ?? true);
      const isDeliveryAllowed = body.isDeliveryAllowed !== undefined ? Boolean(body.isDeliveryAllowed) : isActive;
      const isIncomeEnabled = body.isIncomeEnabled !== undefined ? Boolean(body.isIncomeEnabled) : (targetDoc?.isIncomeEnabled ?? true);

      const updateFields: any = {
        pincode: newPincode,
        cityName: cityName || 'Gujarat',
        areaName: areaName || newPincode,
        areaCode: areaCode || `AREA-${newPincode}`,
        storeName: storeName || (storeObjId ? 'Assigned Dark Store' : 'No Store Assigned'),
        isActive,
        isDeliveryAllowed,
        isIncomeEnabled,
        updatedAt: new Date(),
      };
      if (cityObjId) updateFields.cityId = cityObjId;
      if (newAreaObjId) updateFields.areaId = newAreaObjId;
      if (storeObjId) updateFields.storeId = storeObjId;
      if (body.slaMinutes !== undefined) updateFields.slaMinutes = Number(body.slaMinutes) || 9;

      // Update approved_pincodes
      if (targetDoc?._id) {
        await db.collection('approved_pincodes').updateOne(
          { _id: targetDoc._id },
          { $set: updateFields }
        );
      } else {
        await db.collection('approved_pincodes').updateOne(
          { pincode: oldPincode },
          { $set: updateFields },
          { upsert: true }
        );
      }

      // Handle area changes in areas collection
      const oldAreaId = targetDoc?.areaId ? targetDoc.areaId.toString() : null;
      const newAreaIdStr = newAreaObjId ? newAreaObjId.toString() : null;

      if (oldAreaId && oldAreaId !== newAreaIdStr) {
        // Remove from old area
        await db.collection('areas').updateOne(
          { _id: new Types.ObjectId(oldAreaId) },
          { $pull: { pincodes: oldPincode } } as any
        );
      }

      if (newAreaObjId) {
        // Add to new area
        await db.collection('areas').updateOne(
          { _id: newAreaObjId },
          { $addToSet: { pincodes: newPincode } } as any
        );
      }

      // If pincode changed without area change, update in area
      if (oldPincode !== newPincode && oldAreaId === newAreaIdStr && newAreaObjId) {
        await db.collection('areas').updateOne(
          { _id: newAreaObjId },
          { $pull: { pincodes: oldPincode } } as any
        );
        await db.collection('areas').updateOne(
          { _id: newAreaObjId },
          { $addToSet: { pincodes: newPincode } } as any
        );
      }

      clearHomeCache();
      try {
        this.trackingGateway?.server?.emit('pincodes:updated', {
          id,
          pincode: newPincode,
          areaId: newAreaIdStr,
          isActive,
        });
      } catch (_) {}

      return {
        success: true,
        message: `PIN code ${newPincode} updated successfully`,
        data: updateFields,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to update pincode' };
    }
  }

  /**
   * Delete Pincode (Admin)
   */
  @Delete(['api/v1/admin/pincodes/:id', 'api/admin/pincodes/:id', 'admin/pincodes/:id'])
  @ApiOperation({ summary: 'Delete a pincode from serviceability and areas' })
  async deleteAdminPincode(@Param('id') id: string, @Query('pincode') qPincode?: string) {
    try {
      const db = this.db;
      if (!db) return { success: false, message: 'Database not connected' };

      let targetPincode = qPincode ? String(qPincode).trim() : null;
      let targetObjId: Types.ObjectId | null = null;

      if (Types.ObjectId.isValid(id)) {
        targetObjId = new Types.ObjectId(id);
        const doc = await db.collection('approved_pincodes').findOne({ _id: targetObjId });
        if (doc) targetPincode = targetPincode || doc.pincode;
      }

      if (!targetPincode) {
        if (/^\d{6}$/.test(id)) {
          targetPincode = id;
        } else if (id.includes('_')) {
          targetPincode = id.split('_')[0];
        }
      }

      if (!targetPincode) {
        return { success: false, message: 'Could not identify pincode to delete' };
      }

      // Check for active / pending orders in this pincode
      const activeOrdersCount = await db.collection('orders').countDocuments({
        'address.pincode': targetPincode,
        status: { $in: ['PENDING', 'ACCEPTED', 'PACKED', 'ASSIGNED', 'OUT_FOR_DELIVERY'] },
      });

      if (activeOrdersCount > 0) {
        return {
          success: false,
          message: `Cannot delete PIN code ${targetPincode}: There are ${activeOrdersCount} active/pending orders in this area. Please complete or cancel them first.`,
        };
      }

      // Delete from approved_pincodes
      if (targetObjId) {
        await db.collection('approved_pincodes').deleteOne({ _id: targetObjId });
      }
      await db.collection('approved_pincodes').deleteMany({ pincode: targetPincode });

      // Remove from any areas pincodes array
      await db.collection('areas').updateMany(
        { pincodes: targetPincode },
        { $pull: { pincodes: targetPincode } } as any
      );

      clearHomeCache();
      try {
        this.trackingGateway?.server?.emit('pincodes:deleted', {
          id,
          pincode: targetPincode,
        });
      } catch (_) {}

      return {
        success: true,
        message: `PIN code ${targetPincode} deleted successfully from serviceability master`,
        data: { pincode: targetPincode },
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to delete pincode' };
    }
  }

  /**
   * Cities CRUD
   */
  @Get(['api/admin/cities', 'admin/cities'])
  async getAdminCities() {
    const db = this.db;
    const cities = await db.collection('cities').find({}).sort({ sortOrder: 1, name: 1 }).toArray();
    return {
      success: true,
      data: cities.map((c: any) => ({
        id: c._id.toString(),
        name: c.name,
        code: c.code,
        state: c.state || 'Gujarat',
        status: c.status || (c.isActive ? 'Active' : 'Inactive'),
      })),
    };
  }

  @Post(['api/admin/cities', 'admin/cities'])
  async createAdminCity(@Body() body: any) {
    const db = this.db;
    const newCity = {
      name: body.name,
      code: body.code || body.name?.toUpperCase().replace(/\s+/g, '_'),
      state: body.state || 'Gujarat',
      status: body.status || 'Active',
      isActive: body.status !== 'Inactive',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const res = await db.collection('cities').insertOne(newCity);
    try {
      this.trackingGateway?.server?.emit('cities:updated', { ...newCity, id: res.insertedId.toString() });
    } catch (_) {}
    return { success: true, data: { ...newCity, id: res.insertedId.toString() } };
  }

  @Patch(['api/admin/cities/:id', 'admin/cities/:id'])
  async updateAdminCity(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const updates: any = { ...body, updatedAt: new Date() };
    delete updates.id;
    delete updates._id;

    await db.collection('cities').updateOne(filter, { $set: updates });
    try {
      this.trackingGateway?.server?.emit('cities:updated', { id, ...updates });
    } catch (_) {}
    return { success: true, data: { id, ...updates } };
  }

  @Delete(['api/admin/cities/:id', 'admin/cities/:id'])
  async deleteAdminCity(@Param('id') id: string) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    await db.collection('cities').deleteOne(filter);
    try {
      this.trackingGateway?.server?.emit('cities:updated', { id, deleted: true });
    } catch (_) {}
    return { success: true, message: 'City deleted' };
  }

  /**
   * Stores CRUD
   */
  @Post(['api/admin/stores', 'admin/stores', 'api/v1/admin/stores'])
  async createStore(@Body() body: any) {
    const db = this.db;
    const storeName = (body.name || 'Wom Up Dark Store').toString().trim();
    const rawCode = (body.code || `STR_${Date.now()}`).toString().trim().toUpperCase().replace(/\s+/g, '_');
    const cleanLoginId = (
      body.loginId ||
      rawCode.toLowerCase().replace(/[^a-z0-9._-]+/g, '.')
    ).toString().trim().toLowerCase();
    const plainPassword = (
      body.password ||
      body.loginPassword ||
      cleanLoginId
    ).toString().trim();
    const passwordHash = await bcrypt.hash(plainPassword, 10);

    const lat = Number(body.latitude || 23.0225);
    const lng = Number(body.longitude || 72.5714);
    const areaIdRaw = body.areaId || null;
    const areaObjId = areaIdRaw && Types.ObjectId.isValid(String(areaIdRaw))
      ? new Types.ObjectId(String(areaIdRaw))
      : areaIdRaw;
    const cityIdRaw = body.cityId || null;
    const cityObjId = cityIdRaw && Types.ObjectId.isValid(String(cityIdRaw))
      ? new Types.ObjectId(String(cityIdRaw))
      : cityIdRaw;

    const existingDup = await db.collection('stores').findOne({
      $or: [{ code: rawCode }, ...(cleanLoginId ? [{ loginId: cleanLoginId }] : [])],
    });
    if (existingDup) {
      return {
        success: false,
        error: `A dark store with code "${rawCode}" or loginId "${cleanLoginId}" already exists.`,
      };
    }

    const now = new Date();
    const newStore: any = {
      name: storeName,
      code: rawCode,
      loginId: cleanLoginId,
      loginPassword: plainPassword,
      loginPasswordHash: passwordHash,
      passwordUpdatedAt: now,
      city: body.city || body.cityName || 'Ahmedabad',
      cityName: body.cityName || body.city || 'Ahmedabad',
      cityId: cityObjId || null,
      areaId: areaObjId || null,
      areaName: body.areaName || '',
      address: body.address || '',
      pincode: (body.pincode || '380001').toString().trim(),
      latitude: lat,
      longitude: lng,
      location: { type: 'Point', coordinates: [lng, lat] },
      serviceRadiusKm: Number(body.serviceRadiusKm || 5),
      estimatedDeliveryMinutes: Number(body.estimatedDeliveryMinutes || 9),
      openingTime: body.openingTime || '07:00',
      closingTime: body.closingTime || '23:00',
      businessName: body.businessName || '',
      storeCategory: body.storeCategory || 'Grocery',
      description: body.description || '',
      country: body.country || 'India',
      state: body.state || 'Gujarat',
      operatingArea: body.operatingArea || body.areaName || '',
      contactPersonName: body.contactPersonName || body.ownerName || body.managerName || '',
      ownerName: body.ownerName || body.contactPersonName || '',
      managerName: body.managerName || body.contactPersonName || body.ownerName || '',
      phone: body.phone || body.managerPhone || '',
      managerPhone: body.managerPhone || body.phone || '',
      altPhone: body.altPhone || '',
      email: (body.email || '').toLowerCase(),
      landline: body.landline || '',
      workingDays: body.workingDays || 'Mon-Sun',
      aadhaarNumber: body.aadhaarNumber || '',
      ownerAadhaarFrontUrl: body.ownerAadhaarFrontUrl || '',
      ownerAadhaarBackUrl: body.ownerAadhaarBackUrl || '',
      imageUrl: body.imageUrl || '',
      gstNumber: (body.gstNumber || '').toUpperCase(),
      gstCertificateImage: body.gstCertificateImage || '',
      panNumber: (body.panNumber || '').toUpperCase(),
      panCardImage: body.panCardImage || '',
      businessCardImage: body.businessCardImage || '',
      status: body.status || 'ACTIVE',
      isActive: true,
      isOnShift: true,
      isOnline: true,
      staffOnShift: 1,
      staffTotal: 2,
      createdAt: now,
      updatedAt: now,
    };

    const res = await db.collection('stores').insertOne(newStore);
    const storeIdObj = res.insertedId;
    const storeIdStr = storeIdObj.toString();

    // Link back to operating area document if areaId/areaName matched
    if (areaObjId || body.areaName) {
      const areaFilter: any = areaObjId
        ? { $or: [{ _id: areaObjId }, { _id: String(areaIdRaw) }] }
        : { name: new RegExp(`^${String(body.areaName).trim()}$`, 'i') };
      await db.collection('areas').updateOne(areaFilter, {
        $set: {
          hubStoreId: storeIdObj,
          darkStore: storeName,
          updatedAt: now,
        },
        $addToSet: { assignedStores: storeIdStr },
        $inc: { currentStoreCount: 1 },
      });
    }

    // Seed independent inventory rows for all Global ('ALL') products & variants
    try {
      const globalProducts = await db.collection('products').find({
        isActive: { $ne: false },
        storeScope: { $ne: 'SPECIFIC' },
      }).toArray();
      const prodIds = globalProducts.map((p: any) => p._id);
      const variants = prodIds.length > 0
        ? await db.collection('product_variants').find({
            productId: { $in: [...prodIds, ...prodIds.map((id: any) => id.toString())] },
            isActive: { $ne: false },
          }).toArray()
        : [];

      const varsByProd = new Map<string, any[]>();
      for (const v of variants) {
        const pKey = v.productId?.toString();
        if (!pKey) continue;
        if (!varsByProd.has(pKey)) varsByProd.set(pKey, []);
        varsByProd.get(pKey)!.push(v);
      }

      const invBulk: any[] = [];
      for (const p of globalProducts) {
        const pKey = p._id.toString();
        const pVars = varsByProd.get(pKey) || [];
        const baseStock = Math.max(0, Number(p.stock ?? 50));
        if (pVars.length > 0) {
          for (const v of pVars) {
            const vStock = Math.max(0, Number(v.stock ?? baseStock));
            invBulk.push({
              storeId: storeIdObj,
              storeName,
              warehouseId: storeIdObj,
              productId: p._id,
              productName: p.name,
              category: p.category || 'General',
              variantId: v._id,
              sku: v.sku || `SKU-${pKey.slice(-6)}`,
              packSize: v.weightOrVolume || '1 unit',
              availableQty: vStock,
              stock: vStock,
              reservedQty: 0,
              soldQty: 0,
              lowStockThreshold: 10,
              shelfLocation: p.shelfLocation || 'A1-R2',
              isHiddenInStore: false,
              createdAt: now,
              updatedAt: now,
            });
          }
        } else {
          invBulk.push({
            storeId: storeIdObj,
            storeName,
            warehouseId: storeIdObj,
            productId: p._id,
            productName: p.name,
            category: p.category || 'General',
            sku: p.sku || `SKU-${pKey.slice(-6)}`,
            packSize: p.quantityLabel || '1 unit',
            availableQty: baseStock,
            stock: baseStock,
            reservedQty: 0,
            soldQty: 0,
            lowStockThreshold: 10,
            shelfLocation: p.shelfLocation || 'A1-R2',
            isHiddenInStore: false,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
      if (invBulk.length > 0) {
        await db.collection('inventory').insertMany(invBulk, { ordered: false }).catch(() => {});
      }
    } catch (_) {}

    clearHomeCache();

    try {
      this.trackingGateway?.server?.emit('stores:updated', { ...newStore, id: storeIdStr });
      this.trackingGateway?.server?.emit('areas:updated', { areaId: areaIdRaw, storeId: storeIdStr });
      this.trackingGateway?.server?.emit('catalog:updated', { type: 'STORE_CREATED', storeId: storeIdStr });
    } catch (_) {}

    return {
      success: true,
      data: {
        ...newStore,
        _id: storeIdStr,
        id: storeIdStr,
        plainPassword,
      },
    };
  }

  @Post(['api/admin/stores/:id/reset-password', 'admin/stores/:id/reset-password', 'api/v1/admin/stores/:id/reset-password'])
  async resetStorePassword(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const password = body.password || 'WomupStore@' + Math.floor(1000 + Math.random() * 9000);
    const hash = await bcrypt.hash(password, 10);
    await db.collection('stores').updateOne(filter, {
      $set: {
        loginPassword: password,
        loginPasswordHash: hash,
        passwordUpdatedAt: new Date(),
        updatedAt: new Date(),
      },
    });
    return { success: true, password, message: 'Store password reset successfully' };
  }

  @Put(['api/admin/stores/:id', 'admin/stores/:id', 'api/v1/admin/stores/:id'])
  async updateStore(@Param('id') id: string, @Body() body: any) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const updates = { ...body, updatedAt: new Date() };
    delete updates.id;
    delete updates._id;

    if (updates.password || updates.loginPassword) {
      const rawPass = updates.password || updates.loginPassword;
      updates.loginPassword = rawPass;
      updates.loginPasswordHash = await bcrypt.hash(rawPass, 10);
      updates.passwordUpdatedAt = new Date();
      delete updates.password;
    }

    await db.collection('stores').updateOne(filter, { $set: updates });
    try {
      this.trackingGateway?.server?.emit('stores:updated', { id, ...updates });
    } catch (_) {}
    return { success: true, data: { id, ...updates } };
  }

  @Delete(['api/admin/stores/:id', 'admin/stores/:id', 'api/v1/admin/stores/:id'])
  async deleteStore(@Param('id') id: string) {
    const db = this.db;
    const filter: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    await db.collection('stores').deleteOne(filter);
    try {
      this.trackingGateway?.server?.emit('stores:updated', { id, deleted: true });
    } catch (_) {}
    return { success: true, message: 'Store deleted' };
  }

  /**
   * Create New Customer User
   */
  @Post('api/admin/users')
  async createAdminUser(@Body() body: any) {
    const db = this.db;
    const { name, phone, email, address, zoneName } = body;

    const existing = await db.collection('users').findOne({ phone });
    if (existing) {
      return { success: false, error: 'User with this phone number already exists' };
    }

    const newUser = {
      name: name || 'WormUp Customer',
      phone: phone || '',
      email: email || '',
      role: 'CUSTOMER',
      isActive: true,
      walletBalance: 0,
      shoppingCoins: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const res = await db.collection('users').insertOne(newUser);

    if (address) {
      await db.collection('addresses').insertOne({
        userId: res.insertedId,
        street: address,
        city: zoneName || 'Ahmedabad',
        isDefault: true,
        label: 'Home',
        createdAt: new Date(),
      });
    }

    try {
      this.trackingGateway?.server?.emit('customer_created', { ...newUser, _id: res.insertedId.toString() });
    } catch (_) {}

    return { success: true, data: { ...newUser, _id: res.insertedId } };
  }

  /**
   * Payout Rates CRUD
   */
  @Get(['api/admin/payout-rates', 'admin/payout-rates', 'api/v1/admin/payout-rates', 'payout-rates', 'api/payout-rates', 'api/v1/payout-rates'])
  async getPayoutRates() {
    try {
      const db = this.db;
      const rates = await db
        .collection('rider_payout_rates')
        .find({})
        .sort({ scope: 1, cityName: 1, areaName: 1, createdAt: -1 })
        .toArray();

      const normalized = rates.map((r: any) => ({
        id: r._id.toString(),
        _id: r._id.toString(),
        scope: r.scope,
        cityId: r.cityId ? r.cityId.toString() : null,
        cityName: r.cityName || null,
        areaId: r.areaId ? r.areaId.toString() : null,
        areaName: r.areaName || null,
        ratePerKm: Number(r.ratePerKm) || 12,
        minimumPayout: Number(r.minimumPayout) || 30,
        maximumPayout: Number(r.maximumPayout) || 160,
        isActive: r.isActive !== false,
        effectiveFrom: r.effectiveFrom || r.createdAt,
        effectiveUntil: r.effectiveUntil || null,
        description: r.description || '',
        createdAt: r.createdAt || new Date(),
        updatedAt: r.updatedAt || new Date(),
      }));

      const globalRate = normalized.find((r: any) => r.scope === 'GLOBAL') || {
        id: 'default_global',
        scope: 'GLOBAL',
        ratePerKm: 12,
        minimumPayout: 35,
        maximumPayout: 160,
        isActive: true,
        description: 'Universal Platform Fallback',
      };

      const activeOverrides = normalized.filter((r: any) => r.scope !== 'GLOBAL' && r.isActive);
      const allRatesNums = normalized.map((r: any) => r.ratePerKm).filter((n: any) => !isNaN(n));
      const minRate = allRatesNums.length > 0 ? Math.min(...allRatesNums) : 10;
      const maxRate = allRatesNums.length > 0 ? Math.max(...allRatesNums) : 18;

      return {
        success: true,
        count: normalized.length,
        data: normalized,
        globalRate,
        stats: {
          totalRates: normalized.length,
          activeOverridesCount: activeOverrides.length,
          globalRatePerKm: globalRate.ratePerKm,
          rateRangeText: `₹${minRate} - ₹${maxRate}`,
          minRate,
          maxRate,
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/admin/payout-rates/resolve', 'admin/payout-rates/resolve', 'api/v1/admin/payout-rates/resolve'])
  async resolvePayoutRate(
    @Query('cityId') cityId?: string,
    @Query('cityName') cityName?: string,
    @Query('areaId') areaId?: string,
    @Query('areaName') areaName?: string,
    @Query('distanceKm') distanceKm?: string,
  ) {
    try {
      const db = this.db;
      const dist = parseFloat(distanceKm || '5.0') || 5.0;

      let resolvedRate: any = null;
      let winningScope = 'GLOBAL';

      if (areaId || areaName) {
        const areaQuery: any = { scope: 'AREA', isActive: { $ne: false } };
        if (areaId && Types.ObjectId.isValid(areaId)) {
          areaQuery.$or = [{ areaId: new Types.ObjectId(areaId) }, { areaId: areaId.toString() }];
        } else if (areaName) {
          areaQuery.areaName = new RegExp(`^${areaName.trim()}$`, 'i');
        }
        resolvedRate = await db.collection('rider_payout_rates').findOne(areaQuery);
        if (resolvedRate) winningScope = 'AREA';
      }

      if (!resolvedRate && (cityId || cityName)) {
        const cityQuery: any = { scope: 'CITY', isActive: { $ne: false } };
        if (cityId && Types.ObjectId.isValid(cityId)) {
          cityQuery.$or = [{ cityId: new Types.ObjectId(cityId) }, { cityId: cityId.toString() }];
        } else if (cityName) {
          cityQuery.cityName = new RegExp(`^${cityName.trim()}$`, 'i');
        }
        resolvedRate = await db.collection('rider_payout_rates').findOne(cityQuery);
        if (resolvedRate) winningScope = 'CITY';
      }

      if (!resolvedRate) {
        resolvedRate = await db.collection('rider_payout_rates').findOne({ scope: 'GLOBAL', isActive: { $ne: false } });
        if (resolvedRate) winningScope = 'GLOBAL';
      }

      const finalRatePerKm = resolvedRate ? Number(resolvedRate.ratePerKm) : 12;
      const minPayout = resolvedRate ? Number(resolvedRate.minimumPayout) : 35;
      const maxPayout = resolvedRate ? Number(resolvedRate.maximumPayout) : 160;

      const rawCalculated = dist * finalRatePerKm;
      const clampedPayout = Math.min(maxPayout, Math.max(minPayout, Math.round(rawCalculated)));

      return {
        success: true,
        winningScope,
        resolvedRate: {
          id: resolvedRate?._id?.toString() || 'fallback',
          scope: winningScope,
          ratePerKm: finalRatePerKm,
          minimumPayout: minPayout,
          maximumPayout: maxPayout,
          cityName: resolvedRate?.cityName || cityName || null,
          areaName: resolvedRate?.areaName || areaName || null,
          description: resolvedRate?.description || 'Rate applied',
        },
        calculation: {
          distanceKm: dist,
          ratePerKm: finalRatePerKm,
          rawPayout: Math.round(rawCalculated * 100) / 100,
          minimumFloorApplied: rawCalculated < minPayout,
          maximumCapApplied: rawCalculated > maxPayout,
          finalPayout: clampedPayout,
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post(['api/admin/payout-rates', 'admin/payout-rates', 'api/v1/admin/payout-rates'])
  async createPayoutRate(@Body() body: any) {
    try {
      const {
        scope,
        cityId,
        cityName,
        areaId,
        areaName,
        ratePerKm,
        minimumPayout,
        maximumPayout,
        description,
        effectiveFrom,
      } = body;

      if (!scope || !['GLOBAL', 'CITY', 'AREA'].includes(scope.toUpperCase())) {
        return { success: false, error: 'Scope must be GLOBAL, CITY, or AREA' };
      }

      const cleanScope = scope.toUpperCase();
      const rate = Number(ratePerKm);
      if (isNaN(rate) || rate <= 0) {
        return { success: false, error: 'Valid rate per km (greater than 0) is required' };
      }

      const minPay = Number(minimumPayout) || 30;
      const maxPay = Number(maximumPayout) || Math.max(minPay * 3, 150);

      const db = this.db;

      if (cleanScope === 'GLOBAL') {
        const existingGlobal = await db.collection('rider_payout_rates').findOne({ scope: 'GLOBAL' });
        if (existingGlobal) {
          await db.collection('rider_payout_rates').updateOne(
            { _id: existingGlobal._id },
            {
              $set: {
                ratePerKm: rate,
                minimumPayout: minPay,
                maximumPayout: maxPay,
                description: description || existingGlobal.description,
                updatedAt: new Date(),
              },
            }
          );
          try {
            this.trackingGateway?.server?.emit('payout_rate_updated', { scope: 'GLOBAL', ratePerKm: rate });
          } catch (_) {}
          return { success: true, message: 'Global default rate updated successfully', id: existingGlobal._id.toString() };
        }
      } else if (cleanScope === 'CITY') {
        if (!cityId && !cityName) {
          return { success: false, error: 'City is required for CITY scope' };
        }
        const existingCity = await db.collection('rider_payout_rates').findOne({
          scope: 'CITY',
          $or: [
            cityId && Types.ObjectId.isValid(cityId) ? { cityId: new Types.ObjectId(cityId) } : null,
            cityName ? { cityName: cityName.trim() } : null,
          ].filter(Boolean) as any,
        });
        if (existingCity) {
          return { success: false, error: `A city-wide rate for ${cityName} already exists` };
        }
      } else if (cleanScope === 'AREA') {
        if ((!areaId && !areaName) || (!cityId && !cityName)) {
          return { success: false, error: 'Both City and Area are required for AREA scope' };
        }
        const existingArea = await db.collection('rider_payout_rates').findOne({
          scope: 'AREA',
          $or: [
            areaId && Types.ObjectId.isValid(areaId) ? { areaId: new Types.ObjectId(areaId) } : null,
            areaName ? { areaName: areaName.trim() } : null,
          ].filter(Boolean) as any,
        });
        if (existingArea) {
          return { success: false, error: `An area override for ${areaName} already exists` };
        }
      }

      const newDoc = {
        scope: cleanScope,
        cityId: cityId && Types.ObjectId.isValid(cityId) ? new Types.ObjectId(cityId) : null,
        cityName: cityName ? cityName.trim() : null,
        areaId: areaId && Types.ObjectId.isValid(areaId) ? new Types.ObjectId(areaId) : null,
        areaName: areaName ? areaName.trim() : null,
        ratePerKm: rate,
        minimumPayout: minPay,
        maximumPayout: maxPay,
        isActive: true,
        effectiveFrom: effectiveFrom ? new Date(effectiveFrom) : new Date(),
        description: description ? description.trim() : '',
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const result = await db.collection('rider_payout_rates').insertOne(newDoc);
      try {
        this.trackingGateway?.server?.emit('payout_rate_updated', { ...newDoc, id: result.insertedId.toString() });
      } catch (_) {}

      return {
        success: true,
        message: 'Payout rate created successfully',
        id: result.insertedId.toString(),
        data: { ...newDoc, id: result.insertedId.toString() },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Patch(['api/admin/payout-rates/:id', 'admin/payout-rates/:id', 'api/v1/admin/payout-rates/:id'])
  @Put(['api/admin/payout-rates/:id', 'admin/payout-rates/:id', 'api/v1/admin/payout-rates/:id'])
  async updatePayoutRate(
    @Param('id') id: string,
    @Body() body: any,
  ) {
    try {
      const db = this.db;
      const updates: any = {};
      if (body.ratePerKm !== undefined) updates.ratePerKm = Number(body.ratePerKm);
      if (body.minimumPayout !== undefined) updates.minimumPayout = Number(body.minimumPayout);
      if (body.maximumPayout !== undefined) updates.maximumPayout = Number(body.maximumPayout);
      if (body.description !== undefined) updates.description = body.description.trim();
      if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
      updates.updatedAt = new Date();

      let query: any;
      if (id === 'global_default' || body.scope === 'GLOBAL') {
        query = { scope: 'GLOBAL' };
      } else {
        query = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
      }

      await db.collection('rider_payout_rates').updateOne(query, { $set: updates });
      try {
        this.trackingGateway?.server?.emit('payout_rate_updated', { id, ...updates });
      } catch (_) {}

      return { success: true, message: 'Payout rate updated successfully' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Patch(['api/admin/payout-rates/:id/toggle', 'admin/payout-rates/:id/toggle', 'api/v1/admin/payout-rates/:id/toggle'])
  async togglePayoutRate(@Param('id') id: string) {
    try {
      const db = this.db;
      const query: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
      const current = await db.collection('rider_payout_rates').findOne(query);

      if (!current) {
        return { success: false, error: 'Payout rate not found' };
      }

      const nextState = !current.isActive;
      await db.collection('rider_payout_rates').updateOne(query, {
        $set: { isActive: nextState, updatedAt: new Date() },
      });
      try {
        this.trackingGateway?.server?.emit('payout_rate_updated', { id, isActive: nextState });
      } catch (_) {}

      return { success: true, isActive: nextState, message: `Payout rate ${nextState ? 'activated' : 'paused'}` };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Delete(['api/admin/payout-rates/:id', 'admin/payout-rates/:id', 'api/v1/admin/payout-rates/:id'])
  async deletePayoutRate(@Param('id') id: string) {
    try {
      const db = this.db;
      const query: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
      const rate = await db.collection('rider_payout_rates').findOne(query);

      if (!rate) {
        return { success: false, error: 'Payout rate not found' };
      }

      if (rate.scope === 'GLOBAL') {
        return {
          success: false,
          error: 'Cannot delete the Global default payout rate. You can edit its values instead.',
        };
      }

      await db.collection('rider_payout_rates').deleteOne(query);
      try {
        this.trackingGateway?.server?.emit('payout_rate_updated', { id, deleted: true });
      } catch (_) {}

      return { success: true, message: 'Payout rate deleted successfully' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  /**
   * =========================================================================
   * FINANCE & WALLETS LEDGER (Dark Stores, Riders, Platform Revenue)
   * =========================================================================
   */

  @Get(['api/finance/wallets/summary', 'finance/wallets/summary', 'api/v1/finance/wallets/summary'])
  async getWalletsSummary() {
    try {
      const db = this.db;
      const [stores, riders, orders] = await Promise.all([
        db.collection('stores').find({}).toArray(),
        db.collection('delivery_partners').find({}).toArray(),
        db.collection('orders').find({}).toArray(),
      ]);

      const totalStoreGross = stores.reduce((sum: number, s: any) => sum + (s.totalEarned || s.walletBalance || s.balance || 0), 0);
      const totalStoreBalance = stores.reduce((sum: number, s: any) => sum + (s.walletBalance || s.balance || 0), 0);
      const totalStoreCommission = stores.reduce((sum: number, s: any) => sum + (s.totalCommission || 0), 0);

      const totalRiderBalance = riders.reduce((sum: number, r: any) => sum + (r.balance || r.walletBalance || 0), 0);
      const totalRiderLifetime = riders.reduce((sum: number, r: any) => sum + (r.lifetimeEarnings || r.totalEarnings || 0), 0);
      const totalRiderTips = riders.reduce((sum: number, r: any) => sum + (r.todayTip || 0), 0);
      const totalRiderBasePay = riders.reduce((sum: number, r: any) => sum + (r.todayBasePay || 0), 0);

      const ordersTotalAmount = orders.reduce((sum: number, o: any) => sum + (o.totalAmount || o.total || 0), 0);
      const handlingFees = orders.reduce((sum: number, o: any) => sum + (o.handlingFee || o.convenienceFee || 5), 0);
      const commissions = Math.round(ordersTotalAmount * 0.18);
      const totalRevenue = handlingFees + commissions;
      const netProfit = Math.round(totalRevenue * 0.75);

      return {
        success: true,
        data: {
          stores: {
            count: stores.length,
            totalBalance: totalStoreBalance,
            totalGross: totalStoreGross,
            totalCommission: totalStoreCommission,
          },
          riders: {
            count: riders.length,
            totalBalance: totalRiderBalance,
            totalLifetime: totalRiderLifetime,
            totalTips: totalRiderTips,
            totalBasePay: totalRiderBasePay,
          },
          platform: {
            handlingFees,
            commissions,
            totalRevenue,
            netProfit,
          },
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/wallets/stores', 'finance/wallets/stores', 'api/v1/finance/wallets/stores'])
  async getStoreWallets() {
    try {
      const db = this.db;
      const stores = await db.collection('stores').find({}).toArray();

      const data = stores.map((s: any) => {
        const id = s._id.toString();
        const code = s.code || `DS-${id.slice(-4).toUpperCase()}`;
        const cityName = s.cityName || s.city || 'Ahmedabad';
        const area = s.areaName || s.address || 'Ahmedabad';
        const balance = s.walletBalance ?? s.balance ?? 0;
        const totalEarned = s.totalEarned ?? Math.round(balance * 1.25);
        const commissionRate = s.commissionRate || 18;
        const totalCommission = s.totalCommission ?? Math.round(totalEarned * (commissionRate / 100));

        return {
          storeId: id,
          storeName: s.name,
          code,
          cityName,
          city: cityName,
          area,
          balance,
          pendingBalance: s.pendingBalance || 0,
          totalEarned,
          totalCommission,
          commissionRate,
          settlementCycle: s.settlementCycle || 'WEEKLY_NEFT',
          lastSettlementAt: s.lastSettlementAt || null,
          bankAccount: s.bankAccount || {
            bankName: s.bankName || 'HDFC Bank Ltd',
            accountNumber: s.bankAccountNumber || (s.phone ? `•••• •••• ${s.phone.slice(-4)}` : '•••• •••• 4820'),
            ifsc: s.bankIfsc || 'HDFC0001024',
            verified: true,
          },
          isActive: s.status === 'ACTIVE' || s.isActive !== false,
        };
      });

      return { success: true, count: data.length, data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/wallets/riders', 'finance/wallets/riders', 'api/v1/finance/wallets/riders'])
  async getRiderWallets() {
    try {
      const db = this.db;
      const riders = await db.collection('delivery_partners').find({}).toArray();

      const data = riders.map((r: any) => {
        const id = r._id.toString();
        const partnerCode = r.partnerCode || `RDR-${id.slice(-4).toUpperCase()}`;
        const name = r.name || r.fullName || 'Rider Partner';
        const phone = r.phone || r.phoneNumber || '';
        const cod = r.totalCodCollected ?? r.codPending ?? 0;
        const online = r.totalOnlineEarnings ?? r.totalEarnings ?? r.balance ?? 0;
        const net = (r.netBalance !== undefined) ? r.netBalance : (cod - online);
        const limit = r.outstandingCashLimit || 500;
        const isBlocked = r.isBlocked || r.isOrderBlocked || net >= limit;

        return {
          riderId: id,
          partnerCode,
          name,
          riderName: name,
          phone,
          phoneNumber: phone,
          vehicleNumber: r.vehicleNumber || 'GJ-01-XX-0000',
          balance: r.balance || r.walletBalance || online,
          lifetimeEarnings: r.lifetimeEarnings || r.totalEarnings || online,
          codPending: cod,
          totalOrders: r.totalOrders || r.totalDeliveries || 0,
          totalDeliveries: r.totalDeliveries || r.totalOrders || 0,
          completedDeliveries: r.completedDeliveries || r.totalDeliveries || 0,
          totalCodCollected: cod,
          totalOnlineEarnings: online,
          totalEarnings: online,
          netBalance: net,
          outstandingCashLimit: limit,
          isBlocked,
          isOrderBlocked: isBlocked,
          riderOwesAdmin: Math.max(0, net),
          adminOwesRider: Math.max(0, -net),
          settlementType: net >= 0 ? 'COLLECT_FROM_RIDER' : 'PAY_TO_RIDER',
          settlementCycle: 'DAILY_IMPS',
          lastSettlementAt: r.lastSettlementAt || null,
          bankAccount: r.bankAccount || {
            bankName: r.bankName || 'State Bank of India',
            accountNumber: r.bankAccountNumber || (phone ? `•••• •••• ${phone.slice(-4)}` : '•••• •••• 2840'),
            ifsc: r.bankIfsc || 'SBIN0004921',
            verified: true,
          },
          todaySettlement: {
            basePay: r.todayBasePay || 0,
            tip: r.todayTip || 0,
            incentive: r.todayIncentive || 0,
            total: (r.todayBasePay || 0) + (r.todayTip || 0) + (r.todayIncentive || 0),
          },
          isActive: r.status === 'ACTIVE' || r.isActive !== false,
        };
      });

      return { success: true, count: data.length, data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/wallets/platform', 'finance/wallets/platform', 'api/v1/finance/wallets/platform'])
  async getPlatformWallet() {
    try {
      const db = this.db;
      const orders = await db.collection('orders').find({}).toArray();

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const todayOrders = orders.filter((o: any) => new Date(o.createdAt || Date.now()) >= today);

      const todayGross = todayOrders.reduce((sum: number, o: any) => sum + (o.totalAmount || o.total || 0), 0);
      const todayHandling = todayOrders.reduce((sum: number, o: any) => sum + (o.handlingFee || o.convenienceFee || 5), 0);
      const todayCommission = Math.round(todayGross * 0.18);
      const todayRevenue = todayHandling + todayCommission;

      const lifetimeGross = orders.reduce((sum: number, o: any) => sum + (o.totalAmount || o.total || 0), 0);
      const handlingFees = orders.reduce((sum: number, o: any) => sum + (o.handlingFee || o.convenienceFee || 5), 0);
      const commissions = Math.round(lifetimeGross * 0.18);
      const totalRevenue = handlingFees + commissions;
      const netProfit = Math.round(totalRevenue * 0.75);

      return {
        success: true,
        data: {
          todayRevenue,
          todayHandling,
          todayCommission,
          todayOrdersCount: todayOrders.length,
          lifetime: {
            totalRevenue,
            handlingFees,
            commissions,
            netProfit,
          },
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/wallets/transactions', 'finance/wallets/transactions', 'api/v1/finance/wallets/transactions'])
  async getWalletTransactions(@Query() query: any) {
    try {
      const db = this.db;
      const limit = Number(query.limit) || 50;

      const filter: any = {};
      if (query.walletType && query.walletType !== 'ALL') {
        filter.walletType = query.walletType;
      }

      const txs = await db.collection('wallet_transactions').find(filter).sort({ createdAt: -1 }).limit(limit).toArray();

      if (txs.length > 0) {
        const formatted = txs.map((tx: any) => ({
          id: tx._id.toString(),
          walletType: tx.walletType,
          walletId: tx.walletId,
          orderId: tx.orderId || null,
          orderNumber: tx.orderNumber || null,
          title: tx.title || 'Settlement Transaction',
          party: tx.party || 'Platform Party',
          amount: tx.amount || 0,
          direction: tx.direction || (tx.type === 'DEBIT' ? 'DEBIT' : 'CREDIT'),
          method: tx.method || 'Bank NEFT',
          status: tx.status || 'SETTLED',
          time: tx.time || (tx.createdAt ? new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'),
          createdAt: tx.createdAt ? new Date(tx.createdAt).toISOString() : new Date().toISOString(),
        }));
        return { success: true, count: formatted.length, data: formatted };
      }

      // If no explicit settlements logged yet, derive real audit entries from recent live orders
      const orders = await db.collection('orders').find({}).sort({ createdAt: -1 }).limit(limit).toArray();
      const derived: any[] = [];

      for (const order of orders) {
        const gross = order.totalAmount || order.total || 0;
        if (gross <= 0) continue;
        const storeCut = Math.round(gross * 0.82);
        const platformCut = Math.round(gross * 0.18);
        const orderNum = order.orderNumber || (order._id ? order._id.toString().slice(-6).toUpperCase() : 'ORD');
        const timeStr = order.createdAt ? new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now';

        derived.push({
          id: `TXN-ST-${orderNum}`,
          walletType: 'STORE',
          walletId: order.storeId || 'store_hub',
          orderId: order._id?.toString(),
          orderNumber: orderNum,
          title: 'Store Gross Credit',
          party: order.darkStore || order.storeName || 'Dark Store Hub',
          amount: storeCut,
          direction: 'CREDIT',
          method: order.paymentMethod || 'Online Pay',
          status: 'SETTLED',
          time: timeStr,
          createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString(),
        });

        derived.push({
          id: `TXN-PF-${orderNum}`,
          walletType: 'PLATFORM',
          walletId: 'platform_treasury',
          orderId: order._id?.toString(),
          orderNumber: orderNum,
          title: 'Platform Fee (18%)',
          party: 'Platform Treasury',
          amount: platformCut,
          direction: 'CREDIT',
          method: 'Order Auto-Split',
          status: 'SETTLED',
          time: timeStr,
          createdAt: order.createdAt ? new Date(order.createdAt).toISOString() : new Date().toISOString(),
        });
      }

      return { success: true, count: derived.length, data: derived };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post(['api/finance/wallets/settle-store', 'finance/wallets/settle-store', 'api/v1/finance/wallets/settle-store'])
  async settleStoreWallet(@Body() body: any) {
    try {
      const db = this.db;
      const { storeId, amount, referenceNotes } = body;
      const settleAmount = Number(amount) || 0;

      let query: any = { _id: storeId };
      if (Types.ObjectId.isValid(storeId)) {
        query = { _id: new Types.ObjectId(storeId) };
      }

      const store = await db.collection('stores').findOne(query);
      if (!store) {
        return { success: false, error: 'Store not found' };
      }

      const currentBalance = store.walletBalance ?? store.balance ?? 0;
      const newBalance = Math.max(0, currentBalance - settleAmount);

      await db.collection('stores').updateOne(query, {
        $set: {
          walletBalance: newBalance,
          balance: newBalance,
          lastSettlementAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });

      const txRecord = {
        walletType: 'STORE',
        walletId: storeId,
        party: store.name,
        title: 'Store Settlement Payout',
        amount: settleAmount,
        direction: 'DEBIT',
        method: 'Bank NEFT',
        status: 'SETTLED',
        time: 'Just now',
        notes: referenceNotes || 'Weekly NEFT settlement',
        createdAt: new Date().toISOString(),
      };
      await db.collection('wallet_transactions').insertOne(txRecord);

      return {
        success: true,
        message: `Settled ₹${settleAmount} for ${store.name}`,
        newBalance,
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post(['api/finance/wallets/settle-rider', 'finance/wallets/settle-rider', 'api/v1/finance/wallets/settle-rider'])
  async settleRiderWallet(@Body() body: any) {
    try {
      const db = this.db;
      const { riderId, amount, referenceNotes, actionType } = body;
      const settleAmount = Number(amount) || 0;

      let query: any = { _id: riderId };
      if (Types.ObjectId.isValid(riderId)) {
        query = { _id: new Types.ObjectId(riderId) };
      }

      const rider = await db.collection('delivery_partners').findOne(query);
      if (!rider) {
        return { success: false, error: 'Rider not found' };
      }

      const currentCod = rider.totalCodCollected ?? 0;
      const newCod = (actionType === 'COLLECT_FROM_RIDER') ? Math.max(0, currentCod - settleAmount) : currentCod;
      const currentOnline = rider.totalOnlineEarnings ?? 0;
      const newOnline = (actionType === 'PAY_TO_RIDER') ? Math.max(0, currentOnline - settleAmount) : currentOnline;
      const newNet = newCod - newOnline;
      const isBlocked = newNet >= (rider.outstandingCashLimit || 500);

      await db.collection('delivery_partners').updateOne(query, {
        $set: {
          totalCodCollected: newCod,
          totalOnlineEarnings: newOnline,
          netBalance: newNet,
          isBlocked,
          isOrderBlocked: isBlocked,
          lastSettlementAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });

      const txRecord = {
        walletType: 'RIDER',
        walletId: riderId,
        party: rider.name || rider.fullName || 'Rider',
        title: actionType === 'COLLECT_FROM_RIDER' ? 'Rider Cash Settlement Collection' : 'Rider Earnings Payout',
        amount: settleAmount,
        direction: actionType === 'COLLECT_FROM_RIDER' ? 'CREDIT' : 'DEBIT',
        method: 'Instant IMPS',
        status: 'SETTLED',
        time: 'Just now',
        notes: referenceNotes || 'Ledger Net Settlement',
        createdAt: new Date().toISOString(),
      };
      await db.collection('wallet_transactions').insertOne(txRecord);

      return {
        success: true,
        message: `Settled ₹${settleAmount} with ${rider.name || 'Rider'}`,
        newBalance: newNet,
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/wallets/riders/:id/ledger', 'finance/wallets/riders/:id/ledger', 'api/v1/finance/wallets/riders/:id/ledger'])
  async getRiderLedger(@Param('id') riderId: string) {
    try {
      const db = this.db;
      let query: any = { _id: riderId };
      if (Types.ObjectId.isValid(riderId)) {
        query = { _id: new Types.ObjectId(riderId) };
      }

      const rider = await db.collection('delivery_partners').findOne(query);
      const orders = await db
        .collection('orders')
        .find({
          $or: [{ deliveryPartnerId: riderId }, { riderId: riderId }],
        })
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray();

      const ledgerEntries = orders.map((o: any) => ({
        id: o._id.toString(),
        orderNumber: o.orderNumber || o._id.toString().slice(-6).toUpperCase(),
        totalAmount: o.totalAmount || o.total || 0,
        paymentMethod: o.paymentMethod || 'COD',
        codCollected: (o.paymentMethod === 'COD' || o.paymentMethod === 'CASH') ? (o.totalAmount || o.total || 0) : 0,
        riderEarning: o.deliveryFee || 25,
        status: o.status || 'Delivered',
        date: o.createdAt ? new Date(o.createdAt).toLocaleString() : 'Recent',
      }));

      return {
        success: true,
        partner: rider ? {
          id: rider._id.toString(),
          name: rider.name || rider.fullName,
          phone: rider.phone,
          netBalance: rider.netBalance || 0,
          isBlocked: rider.isBlocked || false,
        } : null,
        data: ledgerEntries,
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/settlements/requests', 'finance/settlements/requests', 'api/v1/finance/settlements/requests'])
  async getRiderSettlementRequests(@Query('status') status?: string) {
    try {
      const db = this.db;
      const query: any = {};
      if (status && status !== 'ALL') {
        query.status = status;
      }

      const requests = await db
        .collection('rider_settlement_requests')
        .find(query)
        .sort({ createdAt: -1 })
        .toArray();

      return {
        success: true,
        count: requests.length,
        data: requests.map((r: any) => ({
          id: r._id.toString(),
          ...r,
          _id: r._id.toString(),
        })),
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post(['api/finance/settlements/requests/:id/approve', 'finance/settlements/requests/:id/approve', 'api/v1/finance/settlements/requests/:id/approve'])
  async approveRiderSettlementRequest(@Param('id') requestId: string, @Body() body: any) {
    try {
      const db = this.db;
      let q: any = { _id: requestId };
      if (Types.ObjectId.isValid(requestId)) q = { _id: new Types.ObjectId(requestId) };

      const req = await db.collection('rider_settlement_requests').findOne(q);
      if (!req) return { success: false, error: 'Request not found' };

      await db.collection('rider_settlement_requests').updateOne(q, {
        $set: {
          status: 'APPROVED',
          adminRemarks: body.adminRemarks || 'Settlement verified and approved',
          approvedAt: new Date().toISOString(),
        },
      });

      // Update rider COD collected
      if (req.riderId) {
        let riderQuery: any = { _id: req.riderId };
        if (Types.ObjectId.isValid(req.riderId)) riderQuery = { _id: new Types.ObjectId(req.riderId) };

        const rider = await db.collection('delivery_partners').findOne(riderQuery);
        if (rider) {
          const currentCod = rider.totalCodCollected || 0;
          const newCod = Math.max(0, currentCod - (req.amount || 0));
          const net = newCod - (rider.totalOnlineEarnings || 0);
          const isBlocked = net >= (rider.outstandingCashLimit || 500);

          await db.collection('delivery_partners').updateOne(riderQuery, {
            $set: {
              totalCodCollected: newCod,
              netBalance: net,
              isBlocked,
              isOrderBlocked: isBlocked,
              updatedAt: new Date().toISOString(),
            },
          });
        }
      }

      return { success: true, message: 'Settlement approved and rider unblocked' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post(['api/finance/settlements/requests/:id/reject', 'finance/settlements/requests/:id/reject', 'api/v1/finance/settlements/requests/:id/reject'])
  async rejectRiderSettlementRequest(@Param('id') requestId: string, @Body() body: any) {
    try {
      const db = this.db;
      let q: any = { _id: requestId };
      if (Types.ObjectId.isValid(requestId)) q = { _id: new Types.ObjectId(requestId) };

      await db.collection('rider_settlement_requests').updateOne(q, {
        $set: {
          status: 'REJECTED',
          rejectionReason: body.reason || 'Payment not verified',
          rejectedAt: new Date().toISOString(),
        },
      });

      return { success: true, message: 'Settlement request rejected' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get(['api/finance/settings/upi', 'finance/settings/upi', 'api/v1/finance/settings/upi'])
  async getCompanyUpiSettings() {
    try {
      const db = this.db;
      const setting = await db.collection('system_settings').findOne({ settingKey: 'company_upi' });

      if (setting && setting.data) {
        return { success: true, data: setting.data };
      }

      return {
        success: true,
        data: {
          adminUpiId: 'wormup@okicici',
          adminUpiName: 'Womup Technologies Pvt Ltd',
          supportPhone: '+91 98765 43210',
          qrCodeUrl: '',
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post(['api/finance/settings/upi', 'finance/settings/upi', 'api/v1/finance/settings/upi'])
  async updateCompanyUpiSettings(@Body() body: any) {
    try {
      const db = this.db;
      const data = {
        adminUpiId: body.adminUpiId,
        adminUpiName: body.adminUpiName || 'Womup Technologies Pvt Ltd',
        supportPhone: body.supportPhone || '+91 98765 43210',
        qrCodeUrl: body.qrCodeUrl || '',
        updatedAt: new Date().toISOString(),
      };

      await db.collection('system_settings').updateOne(
        { settingKey: 'company_upi' },
        { $set: { settingKey: 'company_upi', data } },
        { upsert: true }
      );

      return { success: true, message: 'Company UPI settings saved successfully', data };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // =========================================================================
  // STORE MANUAL UPI SETTLEMENTS (STORE <-> ADMIN)
  // =========================================================================
  @Get([
    'api/finance/store-settlements',
    'finance/store-settlements',
    'api/v1/admin/store-settlements',
    'admin/store-settlements',
  ])
  async getStoreSettlementRequests(
    @Query('status') status?: string,
    @Query('storeId') storeId?: string,
  ) {
    try {
      const db = this.db;
      const query: any = {};
      if (status && status !== 'ALL') {
        query.status = status;
      }
      if (storeId) {
        if (Types.ObjectId.isValid(storeId)) {
          query.$or = [{ storeId: new Types.ObjectId(storeId) }, { storeCode: storeId }];
        } else {
          query.storeCode = storeId;
        }
      }

      const requests = await db
        .collection('store_settlement_requests')
        .find(query)
        .sort({ createdAt: -1 })
        .toArray();

      return {
        success: true,
        count: requests.length,
        data: requests.map((r: any) => ({
          id: r._id.toString(),
          ...r,
          _id: r._id.toString(),
        })),
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post([
    'api/finance/store-settlements/:id/approve',
    'finance/store-settlements/:id/approve',
    'api/v1/admin/store-settlements/:id/approve',
    'admin/store-settlements/:id/approve',
  ])
  @Patch([
    'api/finance/store-settlements/:id/approve',
    'api/v1/admin/store-settlements/:id/approve',
    'admin/store-settlements/:id/approve',
  ])
  async approveStoreSettlementRequest(@Param('id') requestId: string, @Body() body: any) {
    try {
      const db = this.db;
      let q: any = { _id: requestId };
      if (Types.ObjectId.isValid(requestId)) q = { _id: new Types.ObjectId(requestId) };

      const req = await db.collection('store_settlement_requests').findOne(q);
      if (!req) return { success: false, error: 'Settlement request not found' };

      const approvedAt = new Date();
      await db.collection('store_settlement_requests').updateOne(q, {
        $set: {
          status: 'APPROVED',
          adminRemarks: body.adminRemarks || 'Settlement verified and approved by Admin',
          approvedAt: approvedAt.toISOString(),
        },
      });

      // Update store wallet
      if (req.storeId) {
        let storeQuery: any = { storeId: req.storeId };
        if (Types.ObjectId.isValid(req.storeId)) {
          storeQuery = {
            $or: [{ storeId: new Types.ObjectId(req.storeId) }, { storeId: req.storeId.toString() }],
          };
        }

        const wallet = await db.collection('store_wallets').findOne(storeQuery);
        const currentBalance = Number(wallet?.balance) || 0;
        const currentPaid = Number(wallet?.alreadyPaid) || 0;
        const newBalance = Math.max(0, currentBalance - (req.amount || 0));
        const newPaid = currentPaid + (req.amount || 0);

        await db.collection('store_wallets').updateOne(
          storeQuery,
          {
            $set: {
              balance: newBalance,
              alreadyPaid: newPaid,
              lastSettlementAt: approvedAt,
              updatedAt: approvedAt,
            },
          },
          { upsert: true }
        );

        // Record in ledger
        await db.collection('wallet_transactions').insertOne({
          walletType: 'STORE',
          storeId: req.storeId,
          storeName: req.storeName || 'Dark Store',
          type: 'SETTLEMENT',
          direction: 'CREDIT',
          amount: req.amount,
          utrNumber: req.utrNumber,
          description: `Store settlement approved via UPI (UTR: ${req.utrNumber})`,
          status: 'COMPLETED',
          createdAt: approvedAt,
        });

        // Mark completed orders as SETTLED
        await db.collection('orders').updateMany(
          {
            $or: [
              { storeId: req.storeId },
              { 'store.id': req.storeId.toString() },
              { 'store._id': req.storeId.toString() },
            ],
            status: { $in: ['DELIVERED', 'COMPLETED'] },
            settlementStatus: { $ne: 'SETTLED' },
          },
          {
            $set: {
              settlementStatus: 'SETTLED',
              settledAt: approvedAt,
              settlementUtr: req.utrNumber,
            },
          }
        );
      }

      return {
        success: true,
        message: `Settlement request for ${req.storeName} (₹${req.amount}) approved successfully.`,
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Post([
    'api/finance/store-settlements/:id/reject',
    'finance/store-settlements/:id/reject',
    'api/v1/admin/store-settlements/:id/reject',
    'admin/store-settlements/:id/reject',
  ])
  @Patch([
    'api/finance/store-settlements/:id/reject',
    'api/v1/admin/store-settlements/:id/reject',
    'admin/store-settlements/:id/reject',
  ])
  async rejectStoreSettlementRequest(@Param('id') requestId: string, @Body() body: any) {
    try {
      const db = this.db;
      let q: any = { _id: requestId };
      if (Types.ObjectId.isValid(requestId)) q = { _id: new Types.ObjectId(requestId) };

      const rejectedAt = new Date();
      await db.collection('store_settlement_requests').updateOne(q, {
        $set: {
          status: 'REJECTED',
          adminRemarks: body.adminRemarks || body.reason || 'Payment UTR verification failed / Not received in bank account',
          rejectedAt: rejectedAt.toISOString(),
        },
      });

      return { success: true, message: 'Settlement request rejected.' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // ── Platform Settings (Global Points, Blue Tick & Registration Levels) ──
  private getDefaultPlatformSettings() {
    return {
      ...DEFAULT_PLATFORM_SETTINGS,
      registrationLevels: { ...DEFAULT_PLATFORM_SETTINGS.registrationLevels },
      inrLevelIncome: { ...DEFAULT_PLATFORM_SETTINGS.inrLevelIncome },
      updatedAt: new Date(),
    };
  }

  @Get([
    'api/v1/admin/settings',
    'api/admin/settings',
    'admin/settings',
    'api/v1/settings/public',
    'api/settings/public',
    'api/v1/platform-settings',
  ])
  @ApiOperation({ summary: 'Get global platform settings (points, blue tick, referral levels, withdrawal, discounts)' })
  async getPlatformSettings() {
    const col = this.db.collection('platform_settings');
    let doc: any = await col.findOne({ _id: 'global' as any });
    if (!doc) {
      doc = this.getDefaultPlatformSettings();
      await col.updateOne({ _id: 'global' as any }, { $setOnInsert: doc }, { upsert: true });
    }
    return { success: true, data: mergePlatformSettings(doc) };
  }

  @Put(['api/v1/admin/settings', 'api/admin/settings', 'admin/settings'])
  @Post(['api/v1/admin/settings', 'api/admin/settings', 'admin/settings'])
  @Patch(['api/v1/admin/settings', 'api/admin/settings', 'admin/settings'])
  @ApiOperation({ summary: 'Update global platform settings and broadcast change' })
  async updatePlatformSettings(@Body() body: any) {
    const current = await loadPlatformSettings(this.db, true);
    const hasRegObj = body?.registrationLevels && typeof body.registrationLevels === 'object';
    const hasInrObj = body?.inrLevelIncome && typeof body.inrLevelIncome === 'object';

    const doc = mergePlatformSettings({
      blueTickEligiblePoints: body?.blueTickEligiblePoints ?? current.blueTickEligiblePoints,
      blueTickEligibleCustomerCount:
        body?.blueTickEligibleCustomerCount ?? current.blueTickEligibleCustomerCount,
      monthlyCustomerPoints: body?.monthlyCustomerPoints ?? current.monthlyCustomerPoints,
      pointsToInrRate: body?.pointsToInrRate ?? current.pointsToInrRate,
      registrationCoinsEnabled:
        body?.registrationCoinsEnabled ?? current.registrationCoinsEnabled,
      registrationLevels: hasRegObj ? body.registrationLevels : current.registrationLevels,
      inrLevelIncomeEnabled:
        body?.inrLevelIncomeEnabled ?? current.inrLevelIncomeEnabled,
      inrLevelIncome: hasInrObj ? body.inrLevelIncome : current.inrLevelIncome,
      teamLevelIncomeEnabled:
        body?.teamLevelIncomeEnabled ?? current.teamLevelIncomeEnabled,
      teamVegIncomePercent:
        body?.teamVegIncomePercent ?? current.teamVegIncomePercent,
      teamOtherIncomePercent:
        body?.teamOtherIncomePercent ?? current.teamOtherIncomePercent,
      withdrawalRulesEnabled:
        body?.withdrawalRulesEnabled ?? current.withdrawalRulesEnabled,
      minWithdrawalAmount:
        body?.minWithdrawalAmount ?? current.minWithdrawalAmount,
      withdrawalFeeType:
        body?.withdrawalFeeType ?? current.withdrawalFeeType,
      withdrawalFeeValue:
        body?.withdrawalFeeValue ?? current.withdrawalFeeValue,
      tdsPercent:
        body?.tdsPercent ?? current.tdsPercent,
      shoppingDiscountEnabled:
        body?.shoppingDiscountEnabled ?? current.shoppingDiscountEnabled,
      shoppingCoinsMaxUsagePercent:
        body?.shoppingCoinsMaxUsagePercent ?? current.shoppingCoinsMaxUsagePercent,
      shoppingCoinsEarnPercent:
        body?.shoppingCoinsEarnPercent ?? current.shoppingCoinsEarnPercent,
      womupMoneyMaxUsagePercent:
        body?.womupMoneyMaxUsagePercent ?? current.womupMoneyMaxUsagePercent,
      womupMoneyEarnPercent:
        body?.womupMoneyEarnPercent ?? current.womupMoneyEarnPercent,
      appThemeColor:
        body?.appThemeColor ?? current.appThemeColor,
      vendorRegistrationEnabled:
        body?.vendorRegistrationEnabled ?? current.vendorRegistrationEnabled,
      vendorProfileEditEnabled:
        body?.vendorProfileEditEnabled ?? current.vendorProfileEditEnabled,
      darkStoreRegistrationEnabled:
        body?.darkStoreRegistrationEnabled ?? current.darkStoreRegistrationEnabled,
      darkStoreProfileEditEnabled:
        body?.darkStoreProfileEditEnabled ?? current.darkStoreProfileEditEnabled,
      updatedAt: new Date(),
    });

    await this.db.collection('platform_settings').updateOne(
      { _id: 'global' as any },
      { $set: doc },
      { upsert: true },
    );

    invalidatePlatformSettingsCache();

    try {
      (this as any).trackingGateway?.server?.emit('settings:updated', doc);
      (this as any).trackingGateway?.server?.emit('platform_settings_updated', doc);
    } catch {}

    return {
      success: true,
      message: 'Settings saved and broadcasted successfully',
      data: doc,
    };
  }



  // =========================================================================
  // BE A VENDOR (PUBLIC ENQUIRY + ADMIN LEAD MANAGEMENT)
  // =========================================================================
  @Post(['api/v1/vendor/be-a-vendor', 'api/vendor/be-a-vendor', 'vendor/be-a-vendor'])
  async submitBeAVendorRequest(@Body() body: any) {
    try {
      const db = this.db;
      const name = String(body?.name || '').trim();
      const rawMobile = String(body?.mobile || '').replace(/\D/g, '').slice(-10);
      const email = String(body?.email || '').trim().toLowerCase();
      const city = String(body?.city || '').trim();
      const pincode = String(body?.pincode || '').replace(/\D/g, '').slice(0, 6);
      const categoryName = String(body?.categoryName || '').trim();
      const categoryId = String(body?.categoryId || '').trim();

      if (name.length < 2) {
        return { success: false, message: 'Please enter your full name (min 2 characters).' };
      }
      if (!/^\d{10}$/.test(rawMobile)) {
        return { success: false, message: 'Please enter a valid 10-digit mobile number.' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, message: 'Please enter a valid email address.' };
      }
      if (!city) {
        return { success: false, message: 'Please enter your city.' };
      }
      if (!/^\d{6}$/.test(pincode)) {
        return { success: false, message: 'Please enter a valid 6-digit pincode.' };
      }
      if (!categoryName) {
        return { success: false, message: 'Please select a business category.' };
      }

      const phoneRegex = new RegExp(`${rawMobile}$`);
      const existingVendor = await db.collection('vendors').findOne({
        $or: [
          { ownerPhone: phoneRegex },
          { vendorMobile: phoneRegex },
          { vendorEmail: email },
        ],
      });
      if (existingVendor) {
        return {
          success: false,
          code: 'ALREADY_VENDOR',
          message: 'You are already a registered vendor, please login.',
        };
      }

      const existingReq = await db.collection('vendor_requests').findOne({
        status: { $in: ['PENDING', 'CONTACTED'] },
        $or: [{ mobile: rawMobile }, { email }],
      });
      if (existingReq) {
        return {
          success: false,
          code: 'ALREADY_PENDING',
          message: 'Your request is already pending. Our Admin team will contact you shortly.',
          request: existingReq,
        };
      }

      const requestId = `VREQ-${Math.floor(100000 + Math.random() * 900000)}`;
      const now = new Date();
      const doc: any = {
        requestId,
        name,
        mobile: rawMobile,
        email,
        city,
        pincode,
        categoryId,
        categoryName,
        status: 'PENDING',
        adminNotes: '',
        reviewedBy: '',
        reviewedAt: null,
        convertedVendorId: '',
        createdAt: now,
        updatedAt: now,
      };
      const ins = await db.collection('vendor_requests').insertOne(doc);
      const saved = { ...doc, _id: ins.insertedId.toString(), id: ins.insertedId.toString() };

      try {
        (this as any).trackingGateway?.server?.emit('new_vendor_request', saved);
      } catch {}

      return {
        success: true,
        message: 'Thank you! Your vendor request has been submitted. Our Admin team will contact you shortly.',
        request: saved,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to submit request' };
    }
  }

  @Get(['api/v1/vendor/be-a-vendor/status', 'api/vendor/be-a-vendor/status', 'vendor/be-a-vendor/status'])
  async checkBeAVendorStatus(@Query('query') query?: string) {
    try {
      const db = this.db;
      const q = String(query || '').trim();
      if (!q) return { success: false, message: 'Enter mobile number or email to check status.' };
      const digits = q.replace(/\D/g, '').slice(-10);
      const doc = await db.collection('vendor_requests').findOne(
        {
          $or: [
            ...(digits.length === 10 ? [{ mobile: digits }] : []),
            { email: q.toLowerCase() },
            { requestId: q.toUpperCase() },
          ],
        },
        { sort: { createdAt: -1 } },
      );
      if (!doc) return { success: false, message: 'No vendor request found for that mobile/email.' };
      return {
        success: true,
        request: { ...doc, id: doc._id.toString(), _id: doc._id.toString() },
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed checking status' };
    }
  }

  @Get(['api/v1/admin/vendor-requests', 'api/admin/vendor-requests', 'admin/vendor-requests'])
  async getAdminVendorRequests(
    @Query('status') status?: string,
    @Query('city') city?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    try {
      const db = this.db;
      const filter: any = {};
      if (status && status !== 'ALL') filter.status = status.toUpperCase();
      if (city && city !== 'ALL') filter.city = { $regex: `^${city.trim()}$`, $options: 'i' };
      if (category && category !== 'ALL') filter.categoryName = { $regex: `^${category.trim()}$`, $options: 'i' };
      if (search && search.trim()) {
        const q = search.trim();
        filter.$or = [
          { requestId: { $regex: q, $options: 'i' } },
          { name: { $regex: q, $options: 'i' } },
          { mobile: { $regex: q, $options: 'i' } },
          { email: { $regex: q, $options: 'i' } },
          { city: { $regex: q, $options: 'i' } },
          { pincode: { $regex: q, $options: 'i' } },
          { categoryName: { $regex: q, $options: 'i' } },
        ];
      }

      const [requests, allForCounts] = await Promise.all([
        db.collection('vendor_requests').find(filter).sort({ createdAt: -1 }).limit(300).toArray(),
        db.collection('vendor_requests').find({}, { projection: { status: 1 } }).toArray(),
      ]);

      const counts = { total: allForCounts.length, pending: 0, contacted: 0, approved: 0, rejected: 0 };
      for (const r of allForCounts) {
        const st = String(r.status || 'PENDING').toUpperCase();
        if (st === 'PENDING') counts.pending++;
        else if (st === 'CONTACTED') counts.contacted++;
        else if (st === 'APPROVED') counts.approved++;
        else if (st === 'REJECTED') counts.rejected++;
      }

      return {
        success: true,
        counts,
        requests: requests.map((r: any) => ({ ...r, id: r._id.toString(), _id: r._id.toString() })),
      };
    } catch (err: any) {
      return { success: false, requests: [], error: err.message };
    }
  }

  @Patch(['api/v1/admin/vendor-requests/:id/status', 'api/admin/vendor-requests/:id/status', 'admin/vendor-requests/:id/status'])
  async updateAdminVendorRequestStatus(
    @Param('id') id: string,
    @Body() body: { status?: string; adminNotes?: string; reviewedBy?: string; convertedVendorId?: string },
  ) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) return { success: false, message: 'Invalid request ID' };
      const update: any = { updatedAt: new Date() };
      if (body.status) update.status = body.status.toUpperCase();
      if (body.adminNotes !== undefined) update.adminNotes = body.adminNotes;
      if (body.reviewedBy) update.reviewedBy = body.reviewedBy;
      if (body.convertedVendorId) update.convertedVendorId = body.convertedVendorId;
      update.reviewedAt = new Date();

      await db.collection('vendor_requests').updateOne({ _id: new Types.ObjectId(id) }, { $set: update });
      const updated = await db.collection('vendor_requests').findOne({ _id: new Types.ObjectId(id) });
      return {
        success: true,
        request: updated ? { ...updated, id: updated._id.toString(), _id: updated._id.toString() } : null,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed updating request' };
    }
  }

  @Delete(['api/v1/admin/vendor-requests/:id', 'api/admin/vendor-requests/:id', 'admin/vendor-requests/:id'])
  async deleteAdminVendorRequest(@Param('id') id: string) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) return { success: false, message: 'Invalid request ID' };
      await db.collection('vendor_requests').deleteOne({ _id: new Types.ObjectId(id) });
      return { success: true, message: 'Vendor request deleted' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed deleting request' };
    }
  }

  // =========================================================================
  // BE A DARK STORE (PUBLIC ENQUIRY + ADMIN LEAD MANAGEMENT)
  // =========================================================================
  @Post(['api/v1/store/be-a-dark-store', 'api/store/be-a-dark-store', 'store/be-a-dark-store'])
  async submitBeADarkStoreRequest(@Body() body: any) {
    try {
      const db = this.db;
      const name = String(body?.name || '').trim();
      const rawMobile = String(body?.mobile || '').replace(/\D/g, '').slice(-10);
      const email = String(body?.email || '').trim().toLowerCase();
      const city = String(body?.city || '').trim();
      const pincode = String(body?.pincode || '').replace(/\D/g, '').slice(0, 6);
      const categoryName = String(body?.categoryName || '').trim();
      const categoryId = String(body?.categoryId || '').trim();

      if (name.length < 2) {
        return { success: false, message: 'Please enter your full name (min 2 characters).' };
      }
      if (!/^\d{10}$/.test(rawMobile)) {
        return { success: false, message: 'Please enter a valid 10-digit mobile number.' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, message: 'Please enter a valid email address.' };
      }
      if (!city) {
        return { success: false, message: 'Please enter your city.' };
      }
      if (!/^\d{6}$/.test(pincode)) {
        return { success: false, message: 'Please enter a valid 6-digit pincode.' };
      }
      if (!categoryName) {
        return { success: false, message: 'Please select a business category.' };
      }

      const phoneRegex = new RegExp(`${rawMobile}$`);
      const existingStore = await db.collection('stores').findOne({
        $or: [
          { phone: phoneRegex },
          { managerPhone: phoneRegex },
          { email },
        ],
      });
      if (existingStore) {
        return {
          success: false,
          code: 'ALREADY_STORE',
          message: 'You are already a registered Dark Store, please login.',
        };
      }

      const existingReq = await db.collection('store_requests').findOne({
        status: { $in: ['PENDING', 'CONTACTED'] },
        $or: [{ mobile: rawMobile }, { email }],
      });
      if (existingReq) {
        return {
          success: false,
          code: 'ALREADY_PENDING',
          message: 'Your Dark Store request is already pending. Our Admin team will contact you shortly.',
          request: existingReq,
        };
      }

      const requestId = `DREQ-${Math.floor(100000 + Math.random() * 900000)}`;
      const now = new Date();
      const doc: any = {
        requestId,
        name,
        mobile: rawMobile,
        email,
        city,
        pincode,
        categoryId,
        categoryName,
        status: 'PENDING',
        adminNotes: '',
        reviewedBy: '',
        reviewedAt: null,
        convertedStoreId: '',
        createdAt: now,
        updatedAt: now,
      };
      const ins = await db.collection('store_requests').insertOne(doc);
      const saved = { ...doc, _id: ins.insertedId.toString(), id: ins.insertedId.toString() };

      try {
        (this as any).trackingGateway?.server?.emit('new_dark_store_request', saved);
      } catch {}

      return {
        success: true,
        message: 'Thank you! Your Dark Store request has been submitted. Our Admin team will contact you shortly.',
        request: saved,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to submit Dark Store request' };
    }
  }

  @Get(['api/v1/store/be-a-dark-store/status', 'api/store/be-a-dark-store/status', 'store/be-a-dark-store/status'])
  async checkBeADarkStoreStatus(@Query('query') query?: string) {
    try {
      const db = this.db;
      const q = String(query || '').trim();
      if (!q) return { success: false, message: 'Enter mobile number, email, or request ID to check status.' };
      const digits = q.replace(/\D/g, '').slice(-10);
      const doc = await db.collection('store_requests').findOne(
        {
          $or: [
            ...(digits.length === 10 ? [{ mobile: digits }] : []),
            { email: q.toLowerCase() },
            { requestId: q.toUpperCase() },
          ],
        },
        { sort: { createdAt: -1 } },
      );
      if (!doc) return { success: false, message: 'No Dark Store request found for that mobile/email.' };
      return {
        success: true,
        request: { ...doc, id: doc._id.toString(), _id: doc._id.toString() },
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed checking status' };
    }
  }

  @Get(['api/v1/admin/store-requests', 'api/admin/store-requests', 'admin/store-requests'])
  async getAdminStoreRequests(
    @Query('status') status?: string,
    @Query('city') city?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    try {
      const db = this.db;
      const filter: any = {};
      if (status && status !== 'ALL') filter.status = status.toUpperCase();
      if (city && city !== 'ALL') filter.city = { $regex: `^${city.trim()}$`, $options: 'i' };
      if (category && category !== 'ALL') filter.categoryName = { $regex: `^${category.trim()}$`, $options: 'i' };
      if (search && search.trim()) {
        const q = search.trim();
        filter.$or = [
          { requestId: { $regex: q, $options: 'i' } },
          { name: { $regex: q, $options: 'i' } },
          { mobile: { $regex: q, $options: 'i' } },
          { email: { $regex: q, $options: 'i' } },
          { city: { $regex: q, $options: 'i' } },
          { pincode: { $regex: q, $options: 'i' } },
          { categoryName: { $regex: q, $options: 'i' } },
        ];
      }

      const [requests, allForCounts] = await Promise.all([
        db.collection('store_requests').find(filter).sort({ createdAt: -1 }).limit(300).toArray(),
        db.collection('store_requests').find({}, { projection: { status: 1 } }).toArray(),
      ]);

      const counts = { total: allForCounts.length, pending: 0, contacted: 0, approved: 0, rejected: 0 };
      for (const r of allForCounts) {
        const st = String(r.status || 'PENDING').toUpperCase();
        if (st === 'PENDING') counts.pending++;
        else if (st === 'CONTACTED') counts.contacted++;
        else if (st === 'APPROVED') counts.approved++;
        else if (st === 'REJECTED') counts.rejected++;
      }

      return {
        success: true,
        counts,
        requests: requests.map((r: any) => ({ ...r, id: r._id.toString(), _id: r._id.toString() })),
      };
    } catch (err: any) {
      return { success: false, requests: [], error: err.message };
    }
  }

  @Patch(['api/v1/admin/store-requests/:id/status', 'api/admin/store-requests/:id/status', 'admin/store-requests/:id/status'])
  async updateAdminStoreRequestStatus(
    @Param('id') id: string,
    @Body() body: { status?: string; adminNotes?: string; reviewedBy?: string; convertedStoreId?: string },
  ) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) return { success: false, message: 'Invalid request ID' };
      const update: any = { updatedAt: new Date() };
      if (body.status) update.status = body.status.toUpperCase();
      if (body.adminNotes !== undefined) update.adminNotes = body.adminNotes;
      if (body.reviewedBy) update.reviewedBy = body.reviewedBy;
      if (body.convertedStoreId) update.convertedStoreId = body.convertedStoreId;
      update.reviewedAt = new Date();

      await db.collection('store_requests').updateOne({ _id: new Types.ObjectId(id) }, { $set: update });
      const updated = await db.collection('store_requests').findOne({ _id: new Types.ObjectId(id) });
      return {
        success: true,
        request: updated ? { ...updated, id: updated._id.toString(), _id: updated._id.toString() } : null,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed updating request' };
    }
  }

  @Delete(['api/v1/admin/store-requests/:id', 'api/admin/store-requests/:id', 'admin/store-requests/:id'])
  async deleteAdminStoreRequest(@Param('id') id: string) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) return { success: false, message: 'Invalid request ID' };
      await db.collection('store_requests').deleteOne({ _id: new Types.ObjectId(id) });
      return { success: true, message: 'Dark Store request deleted' };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed deleting request' };
    }
  }

  // =========================================================================
  // LOCAL STORE TRANSACTIONS & OFFLINE PURCHASE HISTORY (ADMIN)
  // =========================================================================
  @Get([
    'api/v1/admin/local-store-transactions',
    'api/admin/local-store-transactions',
    'admin/local-store-transactions',
    'api/v1/admin/offline-purchases',
    'api/admin/offline-purchases',
    'admin/offline-purchases',
  ])
  async getAdminLocalStoreTransactions(
    @Query('status') status?: string,
    @Query('paymentMethod') paymentMethod?: string,
    @Query('search') search?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('referrer') referrer?: string,
    @Query('vendor') vendor?: string,
    @Query('category') category?: string,
  ) {
    try {
      const db = this.db;
      const filter: any = {};
      if (status && status !== 'ALL') {
        filter.status = status.toUpperCase();
      }
      if (paymentMethod && paymentMethod !== 'ALL') {
        filter.paymentMethod = paymentMethod.toUpperCase();
      }
      if (startDate || endDate) {
        filter.createdAt = {};
        if (startDate) {
          const sd = new Date(startDate);
          if (!isNaN(sd.getTime())) filter.createdAt.$gte = sd;
        }
        if (endDate) {
          const ed = new Date(endDate);
          if (!isNaN(ed.getTime())) {
            ed.setHours(23, 59, 59, 999);
            filter.createdAt.$lte = ed;
          }
        }
        if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
      }

      const [rawTxs, vendors, users] = await Promise.all([
        db.collection('vendor_transactions').find(filter).sort({ createdAt: -1 }).limit(15000).toArray(),
        db
          .collection('vendors')
          .find(
            {},
            {
              projection: {
                storeName: 1,
                vendorCode: 1,
                ownerName: 1,
                ownerPhone: 1,
                vendorMobile: 1,
                city: 1,
                categoryName: 1,
                businessCategory: 1,
                shoppingCoinPercent: 1,
                vendorPersantage: 1,
              },
            },
          )
          .toArray()
          .catch(() => []),
        db
          .collection('users')
          .find(
            {},
            {
              projection: {
                fullName: 1,
                name: 1,
                customerCode: 1,
                referralCode: 1,
                phoneNumber: 1,
                email: 1,
                sponsorCode: 1,
              },
            },
          )
          .toArray()
          .catch(() => []),
      ]);

      const vendorMap = new Map<string, any>();
      for (const v of vendors as any[]) {
        vendorMap.set(String(v._id), v);
      }
      const userMap = new Map<string, any>();
      for (const u of users as any[]) {
        userMap.set(String(u._id), u);
      }

      let enriched = (rawTxs as any[]).map((tx) => {
        const v = tx.vendorId ? vendorMap.get(String(tx.vendorId)) : null;
        const u = tx.customerId ? userMap.get(String(tx.customerId)) : null;
        const billAmount = Number(tx.billAmount || tx.totalAmount || 0);
        const coinsUsed = Number(tx.coinsUsed || 0);
        const walletUsed = Number(tx.walletUsed || tx.incomeWalletUsed || 0);
        const cashPaid = Number(tx.cashPaid ?? Math.max(0, billAmount - coinsUsed - walletUsed));
        const coinsEarned = Number(tx.coinsEarned || 0);
        const platformCommission = Number(tx.platformCommission || 0);
        const vendorPayout = Number(tx.vendorPayout ?? Math.max(0, billAmount - platformCommission));
        const customerDiscountAmt = Number(tx.customerDiscountAmt ?? coinsUsed);
        const customerDiscountPct = Number(
          tx.customerDiscountPct ??
            (billAmount > 0
              ? Number(((customerDiscountAmt / billAmount) * 100).toFixed(2))
              : Number(v?.shoppingCoinPercent ?? 0)),
        );
        const vendorPct = Number(
          tx.vendorPct ??
            v?.vendorPersantage ??
            (billAmount > 0 ? Number(((platformCommission / billAmount) * 100).toFixed(2)) : 0),
        );

        return {
          id: String(tx._id),
          orderNumber: tx.orderNumber || '-',
          status: String(tx.status || 'SUCCESS').toUpperCase(),
          paymentMethod: String(tx.paymentMethod || 'CASH').toUpperCase(),
          paymentGateway: String(tx.paymentGateway || 'INTERNAL').toUpperCase(),
          gatewayStatus: String(tx.gatewayStatus || 'CREATED').toUpperCase(),
          qrScanned: tx.qrScanned !== false,
          verifiedBy: tx.verifiedBy || '',
          verifiedAt: tx.verifiedAt || null,
          createdAt: tx.createdAt || null,
          updatedAt: tx.updatedAt || null,

          billAmount,
          coinsUsed,
          walletUsed,
          cashPaid,
          customerPaid: Number(tx.customerPaid ?? cashPaid),
          customerDiscountAmt,
          customerDiscountPct,
          vendorPayable: Number(tx.vendorPayable ?? platformCommission),
          vendorPct,
          vendorAmount: Number(tx.vendorAmount ?? vendorPayout),
          adminAmount: Number(tx.adminAmount ?? platformCommission),
          coinsEarned,
          platformCommission,
          vendorPayout,

          vendorId: tx.vendorId ? String(tx.vendorId) : '',
          vendorName: tx.vendorName || v?.storeName || 'Unknown Store',
          vendorCode: tx.vendorCode || v?.vendorCode || '-',
          vendorOwnerName: v?.ownerName || '-',
          vendorPhone: tx.vendorPhone || v?.ownerPhone || v?.vendorMobile || '-',
          vendorCity: v?.city || '-',
          vendorCategory: tx.vendorCategory || v?.categoryName || v?.businessCategory || '-',
          vendorCoinPct: Number(v?.shoppingCoinPercent ?? 0),
          vendorCommissionPct: Number(v?.vendorPersantage ?? 0),

          customerId: tx.customerId ? String(tx.customerId) : '',
          customerName: tx.customerName || u?.fullName || u?.name || 'Walk-in Customer',
          customerCode: tx.customerCode || u?.customerCode || u?.referralCode || '-',
          customerPhone: tx.customerPhone || u?.phoneNumber || '-',
          customerEmail: u?.email || '-',
          customerSponsorCode: u?.sponsorCode || '-',

          razorpayOrderId: tx.razorpayOrderId || '',
          razorpayPaymentId: tx.razorpayPaymentId || '',
          razorpaySignature: tx.razorpaySignature || '',
        };
      });

      if (referrer && referrer.trim()) {
        const rq = referrer.trim().toLowerCase();
        enriched = enriched.filter((t) =>
          [t.customerName, t.customerCode, t.customerPhone, t.customerSponsorCode].some((val) =>
            String(val || '').toLowerCase().includes(rq),
          ),
        );
      }

      if (vendor && vendor.trim()) {
        const vq = vendor.trim().toLowerCase();
        enriched = enriched.filter((t) =>
          [t.vendorName, t.vendorCode, t.vendorPhone].some((val) =>
            String(val || '').toLowerCase().includes(vq),
          ),
        );
      }

      if (category && category !== 'ALL' && category !== 'All Categories') {
        const cq = category.trim().toLowerCase();
        enriched = enriched.filter((t) => String(t.vendorCategory || '').toLowerCase() === cq);
      }

      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        enriched = enriched.filter((t) =>
          [
            t.orderNumber,
            t.vendorName,
            t.vendorCode,
            t.vendorPhone,
            t.vendorCity,
            t.vendorCategory,
            t.customerName,
            t.customerCode,
            t.customerPhone,
            t.razorpayOrderId,
            t.razorpayPaymentId,
          ].some((val) => String(val || '').toLowerCase().includes(q)),
        );
      }

      const summary = {
        totalTransactions: enriched.length,
        totalBillAmount: 0,
        totalCoinsUsed: 0,
        totalWalletUsed: 0,
        totalCashPaid: 0,
        totalCoinsEarned: 0,
        totalPlatformCommission: 0,
        totalVendorPayout: 0,
        statusCounts: { success: 0, verified: 0, pending: 0, rejected: 0 },
      };

      for (const t of enriched) {
        summary.totalBillAmount += t.billAmount;
        summary.totalCoinsUsed += t.coinsUsed;
        summary.totalWalletUsed += t.walletUsed;
        summary.totalCashPaid += t.cashPaid;
        summary.totalCoinsEarned += t.coinsEarned;
        summary.totalPlatformCommission += t.platformCommission;
        summary.totalVendorPayout += t.vendorPayout;
        if (t.status === 'SUCCESS') summary.statusCounts.success++;
        else if (t.status === 'VERIFIED') summary.statusCounts.verified++;
        else if (t.status === 'PENDING') summary.statusCounts.pending++;
        else if (t.status === 'REJECTED') summary.statusCounts.rejected++;
      }

      return { success: true, summary, transactions: enriched };
    } catch (err: any) {
      return { success: false, transactions: [], error: err?.message || 'Failed loading local store transactions' };
    }
  }

  @Post([
    'api/v1/admin/offline-purchases/import-batch',
    'api/admin/offline-purchases/import-batch',
    'admin/offline-purchases/import-batch',
  ])
  async importOfflinePurchasesBatch(@Body() body: { rows?: any[] }) {
    try {
      const db = this.db;
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      if (rows.length === 0) {
        return { success: true, inserted: 0, skipped: 0 };
      }

      const [existingTxs, vendors, users] = await Promise.all([
        db
          .collection('vendor_transactions')
          .find({}, { projection: { orderNumber: 1, legacyId: 1, vendorCode: 1, customerPhone: 1, billAmount: 1, createdAt: 1 } })
          .toArray(),
        db
          .collection('vendors')
          .find({}, { projection: { _id: 1, vendorCode: 1, ownerPhone: 1, vendorMobile: 1, storeName: 1 } })
          .toArray(),
        db
          .collection('users')
          .find({}, { projection: { _id: 1, customerCode: 1, referralCode: 1, phoneNumber: 1 } })
          .toArray(),
      ]);

      const existingOrderNums = new Set<string>();
      const existingLegacyIds = new Set<string>();
      const existingComposite = new Set<string>();
      for (const t of existingTxs as any[]) {
        if (t.orderNumber) existingOrderNums.add(String(t.orderNumber).toUpperCase());
        if (t.legacyId !== undefined && t.legacyId !== null) existingLegacyIds.add(String(t.legacyId));
        const dMin = t.createdAt ? Math.floor(new Date(t.createdAt).getTime() / 60000) : 0;
        const phone = String(t.customerPhone || '').replace(/\D/g, '').slice(-10);
        const amt = Number(t.billAmount || 0).toFixed(2);
        if (phone && dMin > 0) existingComposite.add(`${phone}_${amt}_${dMin}`);
      }

      const vendorByCode = new Map<string, any>();
      const vendorByPhone = new Map<string, any>();
      for (const v of vendors as any[]) {
        if (v.vendorCode) vendorByCode.set(String(v.vendorCode).toUpperCase(), v);
        const p1 = String(v.ownerPhone || '').replace(/\D/g, '').slice(-10);
        const p2 = String(v.vendorMobile || '').replace(/\D/g, '').slice(-10);
        if (p1.length === 10) vendorByPhone.set(p1, v);
        if (p2.length === 10) vendorByPhone.set(p2, v);
      }

      const userByCode = new Map<string, any>();
      const userByPhone = new Map<string, any>();
      for (const u of users as any[]) {
        if (u.customerCode) userByCode.set(String(u.customerCode).toUpperCase(), u);
        if (u.referralCode) userByCode.set(String(u.referralCode).toUpperCase(), u);
        const p = String(u.phoneNumber || '').replace(/\D/g, '').slice(-10);
        if (p.length === 10) userByPhone.set(p, u);
      }

      const toInsert: any[] = [];
      let skipped = 0;

      for (const r of rows) {
        const legacyId = String(r.legacyId || '').trim();
        const orderNumber = `LEGACY-${legacyId}`;
        const custPhone = String(r.customerPhone || '').replace(/\D/g, '').slice(-10);
        const billAmount = Number(r.billAmount || 0);
        const createdAt = r.createdAt ? new Date(r.createdAt) : new Date();
        const dMin = !isNaN(createdAt.getTime()) ? Math.floor(createdAt.getTime() / 60000) : 0;
        const compKey = custPhone && dMin > 0 ? `${custPhone}_${billAmount.toFixed(2)}_${dMin}` : '';

        if (
          existingOrderNums.has(orderNumber.toUpperCase()) ||
          (legacyId && existingLegacyIds.has(legacyId)) ||
          (compKey && existingComposite.has(compKey))
        ) {
          skipped++;
          continue;
        }

        const vCode = String(r.vendorCode || '').toUpperCase();
        const vPhone = String(r.vendorPhone || '').replace(/\D/g, '').slice(-10);
        const matchedVendor = vendorByCode.get(vCode) || vendorByPhone.get(vPhone) || null;

        const cCode = String(r.customerCode || '').toUpperCase();
        const matchedUser = userByCode.get(cCode) || userByPhone.get(custPhone) || null;

        const customerDiscountAmt = Number(r.customerDiscountAmt || 0);
        const customerPaid = Number(r.customerPaid ?? Math.max(0, billAmount - customerDiscountAmt));
        const vendorPayable = Number(r.vendorPayable || 0);
        const vendorAmount = Number(r.vendorAmount ?? Math.max(0, billAmount - vendorPayable));
        const adminAmount = Number(r.adminAmount ?? Math.max(0, vendorPayable - customerDiscountAmt));

        toInsert.push({
          orderNumber,
          legacyId: Number(legacyId) || legacyId,
          vendorId: matchedVendor?._id || new Types.ObjectId('000000000000000000000000'),
          vendorName: String(r.vendorName || matchedVendor?.storeName || 'Partner Store').trim(),
          vendorCode: String(r.vendorCode || matchedVendor?.vendorCode || '-').trim(),
          vendorPhone: String(r.vendorPhone || matchedVendor?.ownerPhone || '').trim(),
          vendorCategory: String(r.vendorCategory || 'General').trim(),
          customerId: matchedUser?._id || undefined,
          customerName: String(r.customerName || 'Customer').trim(),
          customerCode: String(r.customerCode || '-').trim(),
          customerPhone: custPhone || String(r.customerPhone || '').trim(),
          billAmount,
          paymentMethod: 'CASH',
          coinsUsed: customerDiscountAmt,
          walletUsed: 0,
          cashPaid: customerPaid,
          customerPaid,
          customerDiscountAmt,
          customerDiscountPct: Number(r.customerDiscountPct || 0),
          vendorPayable,
          vendorPct: Number(r.vendorPct || 0),
          vendorAmount,
          vendorPayout: vendorAmount,
          adminAmount,
          platformCommission: adminAmount,
          companyDiscount: adminAmount,
          coinsEarned: 0,
          status: 'SUCCESS',
          qrScanned: true,
          paymentGateway: 'INTERNAL',
          gatewayStatus: 'CAPTURED',
          createdAt,
          updatedAt: createdAt,
        });

        existingOrderNums.add(orderNumber.toUpperCase());
        if (legacyId) existingLegacyIds.add(legacyId);
        if (compKey) existingComposite.add(compKey);
      }

      if (toInsert.length > 0) {
        await db.collection('vendor_transactions').insertMany(toInsert, { ordered: false });
      }

      return { success: true, inserted: toInsert.length, skipped };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Batch import failed' };
    }
  }

  // =========================================================================
  // MASTER CITIES / STATES / COUNTRIES (100% DB-DRIVEN FOR VENDOR & DARK STORE)
  // =========================================================================
  @Get([
    'api/v1/location/master-cities',
    'api/location/master-cities',
    'location/master-cities',
    'api/v1/admin/master-cities',
    'api/admin/master-cities',
    'admin/master-cities',
  ])
  async listMasterCities(
    @Query('country') country?: string,
    @Query('state') state?: string,
    @Query('search') search?: string,
    @Query('mode') mode?: string,
    @Query('page') pageRaw?: string,
    @Query('limit') limitRaw?: string,
  ) {
    try {
      const db = this.db;
      const col = db.collection('master_cities');

      // mode=tree returns compact cascading tree for Vendor & Dark Store dropdowns
      if (mode === 'tree') {
        const docs = await col
          .find({ isActive: { $ne: false } }, { projection: { country: 1, state: 1, cityName: 1 } })
          .sort({ country: 1, state: 1, cityName: 1 })
          .toArray();
        const tree: Record<string, Record<string, string[]>> = {};
        for (const d of docs as any[]) {
          const c = String(d.country || 'India').trim();
          const s = String(d.state || '').trim();
          const city = String(d.cityName || '').trim();
          if (!s || !city) continue;
          if (!tree[c]) tree[c] = {};
          if (!tree[c][s]) tree[c][s] = [];
          tree[c][s].push(city);
        }
        return { success: true, tree, total: docs.length };
      }

      const filter: any = {};
      if (country && country !== 'ALL' && country !== 'All Countries') {
        filter.country = { $regex: `^${country.trim()}$`, $options: 'i' };
      }
      if (state && state !== 'ALL' && state !== 'All States') {
        filter.state = { $regex: `^${state.trim()}$`, $options: 'i' };
      }
      if (search && search.trim()) {
        const q = search.trim();
        filter.$or = [
          { cityName: { $regex: q, $options: 'i' } },
          { state: { $regex: q, $options: 'i' } },
          { country: { $regex: q, $options: 'i' } },
        ];
      }

      const page = Math.max(1, Number(pageRaw || 1));
      const limit = Math.min(200, Math.max(10, Number(limitRaw || 50)));
      const [items, total, distinctCountries, distinctStates] = await Promise.all([
        col
          .find(filter)
          .sort({ seqId: 1, cityName: 1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .toArray(),
        col.countDocuments(filter),
        col.distinct('country'),
        col.distinct('state', country && country !== 'ALL' ? { country: { $regex: `^${country.trim()}$`, $options: 'i' } } : {}),
      ]);

      return {
        success: true,
        total,
        page,
        limit,
        countries: (distinctCountries as string[]).filter(Boolean).sort(),
        states: (distinctStates as string[]).filter(Boolean).sort(),
        items: items.map((d: any) => ({
          id: String(d._id),
          seqId: Number(d.seqId || 0),
          country: d.country || 'India',
          state: d.state || '',
          cityName: d.cityName || '',
          isActive: d.isActive !== false,
          createdAt: d.createdAt || null,
        })),
      };
    } catch (err: any) {
      return { success: false, items: [], error: err?.message || 'Failed loading master cities' };
    }
  }

  @Post([
    'api/v1/admin/master-cities',
    'api/admin/master-cities',
    'admin/master-cities',
  ])
  async createMasterCity(@Body() body: any) {
    try {
      const db = this.db;
      const col = db.collection('master_cities');
      const country = String(body?.country || 'India').trim();
      const state = String(body?.state || '').trim();
      const cityName = String(body?.cityName || '').trim();
      if (!country || !state || !cityName) {
        return { success: false, message: 'Country, State, and City Name are required.' };
      }

      const existing = await col.findOne({
        country: { $regex: `^${country}$`, $options: 'i' },
        state: { $regex: `^${state}$`, $options: 'i' },
        cityName: { $regex: `^${cityName}$`, $options: 'i' },
      });
      if (existing) {
        return { success: false, message: `${cityName} (${state}, ${country}) already exists.` };
      }

      const latest: any = await col.find({}).sort({ seqId: -1 }).limit(1).toArray();
      const nextSeqId = (latest[0]?.seqId ? Number(latest[0].seqId) : 0) + 1;
      const now = new Date();
      const doc = {
        seqId: nextSeqId,
        country,
        state,
        cityName,
        isActive: body?.isActive !== false,
        createdAt: now,
        updatedAt: now,
      };
      const ins = await col.insertOne(doc);
      return { success: true, item: { id: String(ins.insertedId), ...doc } };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed adding city' };
    }
  }

  @Put([
    'api/v1/admin/master-cities/:id',
    'api/admin/master-cities/:id',
    'admin/master-cities/:id',
  ])
  async updateMasterCity(@Param('id') id: string, @Body() body: any) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) return { success: false, message: 'Invalid ID' };
      const update: any = { updatedAt: new Date() };
      if (body?.country !== undefined) update.country = String(body.country).trim();
      if (body?.state !== undefined) update.state = String(body.state).trim();
      if (body?.cityName !== undefined) update.cityName = String(body.cityName).trim();
      if (body?.isActive !== undefined) update.isActive = Boolean(body.isActive);
      await db.collection('master_cities').updateOne({ _id: new Types.ObjectId(id) }, { $set: update });
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed updating city' };
    }
  }

  @Delete([
    'api/v1/admin/master-cities/:id',
    'api/admin/master-cities/:id',
    'admin/master-cities/:id',
  ])
  async deleteMasterCity(@Param('id') id: string) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) return { success: false, message: 'Invalid ID' };
      await db.collection('master_cities').deleteOne({ _id: new Types.ObjectId(id) });
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed deleting city' };
    }
  }

  @Post([
    'api/v1/admin/master-cities/import-batch',
    'api/admin/master-cities/import-batch',
    'admin/master-cities/import-batch',
  ])
  async importMasterCitiesBatch(@Body() body: { rows?: any[] }) {
    try {
      const db = this.db;
      const col = db.collection('master_cities');
      const rows = Array.isArray(body?.rows) ? body.rows : [];
      if (rows.length === 0) return { success: true, inserted: 0, skipped: 0 };

      const existing = await col
        .find({}, { projection: { country: 1, state: 1, cityName: 1 } })
        .toArray();
      const seen = new Set<string>();
      for (const e of existing as any[]) {
        seen.add(`${String(e.country || '').toUpperCase()}|${String(e.state || '').toUpperCase()}|${String(e.cityName || '').toUpperCase()}`);
      }

      const toInsert: any[] = [];
      let skipped = 0;
      for (const r of rows) {
        const country = String(r.country || 'India').trim();
        const state = String(r.state || '').trim();
        const cityName = String(r.cityName || '').trim();
        if (!state || !cityName) {
          skipped++;
          continue;
        }
        const key = `${country.toUpperCase()}|${state.toUpperCase()}|${cityName.toUpperCase()}`;
        if (seen.has(key)) {
          skipped++;
          continue;
        }
        seen.add(key);
        const createdAt = r.createdAt ? new Date(r.createdAt) : new Date();
        toInsert.push({
          seqId: Number(r.seqId || 0),
          country,
          state,
          cityName,
          isActive: true,
          createdAt: !isNaN(createdAt.getTime()) ? createdAt : new Date(),
          updatedAt: new Date(),
        });
      }

      if (toInsert.length > 0) {
        await col.insertMany(toInsert, { ordered: false });
      }
      return { success: true, inserted: toInsert.length, skipped };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Batch import failed' };
    }
  }

  // =========================================================================
  // VENDOR, DARK STORE & RIDER SUPPORT TICKETS (ADMIN)
  // =========================================================================
  @Get([
    'api/v1/admin/support/vendor-darkstore',
    'api/admin/support/vendor-darkstore',
    'admin/support/vendor-darkstore',
  ])
  async getVendorDarkStoreSupportTickets(
    @Query('status') status?: string,
    @Query('role') role?: string,
    @Query('search') search?: string,
  ) {
    try {
      const db = this.db;
      const filter: any = {
        $or: [
          { role: { $in: ['VENDOR', 'DARK_STORE'] } },
          { entityCode: { $regex: /^VND|^STR/i } },
          { category: { $regex: /vendor|dark store|billing|qr|settlement|payout|inventory/i } },
        ],
      };
      if (role && role !== 'ALL') {
        filter.role = role.toUpperCase();
      }
      if (status && status !== 'ALL') {
        filter.status = status.toUpperCase();
      }
      if (search && search.trim()) {
        const q = search.trim();
        filter.$and = [
          {
            $or: [
              { ticketNumber: { $regex: q, $options: 'i' } },
              { customerName: { $regex: q, $options: 'i' } },
              { customerPhone: { $regex: q, $options: 'i' } },
              { subject: { $regex: q, $options: 'i' } },
              { entityCode: { $regex: q, $options: 'i' } },
              { storeName: { $regex: q, $options: 'i' } },
            ],
          },
        ];
      }
      const tickets = await db
        .collection('customer_support_tickets')
        .find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .toArray();
      return {
        success: true,
        tickets: tickets.map((t: any) => ({ ...t, id: t._id.toString(), _id: t._id.toString() })),
      };
    } catch (err: any) {
      return { success: false, tickets: [], error: err.message };
    }
  }

  @Patch([
    'api/v1/admin/support/vendor-darkstore/:id',
    'api/admin/support/vendor-darkstore/:id',
    'admin/support/vendor-darkstore/:id',
  ])
  async updateVendorDarkStoreTicket(
    @Param('id') id: string,
    @Body() body: { status?: string; adminResponse?: string; resolvedBy?: string },
  ) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) {
        return { success: false, message: 'Invalid ticket ID' };
      }
      const update: any = { updatedAt: new Date() };
      if (body.status) update.status = body.status.toUpperCase();
      if (body.adminResponse !== undefined) update.adminResponse = body.adminResponse;
      if (body.resolvedBy) update.resolvedBy = body.resolvedBy;
      if (update.status === 'RESOLVED' || update.status === 'CLOSED') {
        update.resolvedAt = new Date();
      }
      await db.collection('customer_support_tickets').updateOne(
        { _id: new Types.ObjectId(id) },
        { $set: update },
      );
      const updated = await db.collection('customer_support_tickets').findOne({ _id: new Types.ObjectId(id) });
      try {
        (this as any).trackingGateway?.server?.emit('support:ticket_updated', updated);
      } catch {}
      return { success: true, ticket: updated };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  @Get([
    'api/v1/admin/support/riders',
    'api/admin/support/riders',
    'admin/support/riders',
  ])
  async getRiderSupportTickets(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    try {
      const db = this.db;
      const riderFilter: any = {};
      if (status && status !== 'ALL') riderFilter.status = status.toUpperCase();

      const rawRiderTickets = await db
        .collection('supporttickets')
        .find(riderFilter)
        .sort({ createdAt: -1 })
        .limit(150)
        .toArray();

      const riderIds = rawRiderTickets
        .map((t: any) => t.riderId)
        .filter((id: any) => id && Types.ObjectId.isValid(String(id)))
        .map((id: any) => new Types.ObjectId(String(id)));

      const riders = riderIds.length > 0
        ? await db.collection('delivery_partners').find({ _id: { $in: riderIds } }).toArray()
        : [];
      const riderMap = new Map(riders.map((r: any) => [r._id.toString(), r]));

      const mappedRiderTickets = rawRiderTickets.map((t: any) => {
        const rider: any = t.riderId ? riderMap.get(String(t.riderId)) : null;
        return {
          id: t._id.toString(),
          _id: t._id.toString(),
          ticketNumber: `RDR-${t._id.toString().slice(-6).toUpperCase()}`,
          role: 'RIDER',
          riderName: rider?.name || rider?.fullName || 'Delivery Partner',
          riderPhone: rider?.phone || rider?.mobile || '',
          riderCode: rider?.partnerCode || rider?.code || '',
          category: t.category || 'Rider Issue',
          subject: t.category || 'Rider Support',
          message: t.description || t.message || '',
          status: (t.status || 'OPEN').toUpperCase(),
          adminResponse: t.adminResponse || '',
          resolvedBy: t.resolvedBy || '',
          createdAt: t.createdAt || new Date(),
          sourceCollection: 'supporttickets',
        };
      });

      const custFilter: any = { role: 'RIDER' };
      if (status && status !== 'ALL') custFilter.status = status.toUpperCase();
      const extraRiderTickets = await db
        .collection('customer_support_tickets')
        .find(custFilter)
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();

      const mappedExtra = extraRiderTickets.map((t: any) => ({
        id: t._id.toString(),
        _id: t._id.toString(),
        ticketNumber: t.ticketNumber,
        role: 'RIDER',
        riderName: t.customerName || 'Delivery Partner',
        riderPhone: t.customerPhone || '',
        riderCode: t.entityCode || '',
        category: t.category || 'Rider Issue',
        subject: t.subject || t.category || 'Rider Support',
        message: t.message || '',
        status: (t.status || 'OPEN').toUpperCase(),
        adminResponse: t.adminResponse || '',
        resolvedBy: t.resolvedBy || '',
        createdAt: t.createdAt || new Date(),
        sourceCollection: 'customer_support_tickets',
      }));

      let merged = [...mappedRiderTickets, ...mappedExtra].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );

      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        merged = merged.filter(
          (t) =>
            String(t.ticketNumber).toLowerCase().includes(q) ||
            String(t.riderName).toLowerCase().includes(q) ||
            String(t.riderPhone).toLowerCase().includes(q) ||
            String(t.category).toLowerCase().includes(q) ||
            String(t.message).toLowerCase().includes(q),
        );
      }

      return { success: true, tickets: merged };
    } catch (err: any) {
      return { success: false, tickets: [], error: err.message };
    }
  }

  @Patch([
    'api/v1/admin/support/riders/:id',
    'api/admin/support/riders/:id',
    'admin/support/riders/:id',
  ])
  async updateRiderSupportTicket(
    @Param('id') id: string,
    @Body() body: { status?: string; adminResponse?: string; resolvedBy?: string; sourceCollection?: string },
  ) {
    try {
      const db = this.db;
      if (!Types.ObjectId.isValid(id)) {
        return { success: false, message: 'Invalid ticket ID' };
      }
      const update: any = { updatedAt: new Date() };
      if (body.status) update.status = body.status.toUpperCase();
      if (body.adminResponse !== undefined) update.adminResponse = body.adminResponse;
      if (body.resolvedBy) update.resolvedBy = body.resolvedBy;
      if (update.status === 'RESOLVED' || update.status === 'CLOSED') {
        update.resolvedAt = new Date();
      }
      const colName = body.sourceCollection === 'customer_support_tickets' ? 'customer_support_tickets' : 'supporttickets';
      await db.collection(colName).updateOne({ _id: new Types.ObjectId(id) }, { $set: update });
      const updated = await db.collection(colName).findOne({ _id: new Types.ObjectId(id) });
      try {
        (this as any).trackingGateway?.server?.emit('support:ticket_updated', updated);
      } catch {}
      return { success: true, ticket: updated };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  // ── Vendor Business Categories (Separate from Dark Store Product Catalog) ──
  private getBusinessCategoryDefaultStyle(name: string): { icon: string; bgColor: string } {
    const n = String(name || '').toLowerCase();
    if (n.includes('vegetable') || n.includes('fruit')) return { icon: '🥕', bgColor: '#DCFCE7' };
    if (n.includes('grocery') || n.includes('kirana')) return { icon: '🛒', bgColor: '#FCE7F3' };
    if (n.includes('medical') || n.includes('health') || n.includes('pharmacy')) return { icon: '⚕️', bgColor: '#E0F2FE' };
    if (n.includes('salon') || n.includes('beauty')) return { icon: '✂️', bgColor: '#FFEDD5' };
    if (n.includes('garment') || n.includes('cloth')) return { icon: '👕', bgColor: '#F3E8FF' };
    if (n.includes('ev') || n.includes('vehicle')) return { icon: '⚡', bgColor: '#EEF2FF' };
    if (n.includes('home')) return { icon: '🏠', bgColor: '#E0F2FE' };
    if (n.includes('dance')) return { icon: '💃', bgColor: '#FCE7F3' };
    if (n.includes('sweet') || n.includes('namkeen')) return { icon: '🍬', bgColor: '#FEF3C7' };
    if (n.includes('lab')) return { icon: '🔬', bgColor: '#EDE9FE' };
    if (n.includes('photo')) return { icon: '📷', bgColor: '#F1F5F9' };
    if (n.includes('tour') || n.includes('travel')) return { icon: '✈️', bgColor: '#E0F2FE' };
    return { icon: '🏪', bgColor: '#FFF1F7' };
  }

  private async ensureDefaultBusinessCategories() {
    const col = this.db.collection('business_categories');
    const count = await col.countDocuments();
    if (count > 0) return;
    const defaults = [
      { seqId: 41, name: 'EV Vehicles', isSpecial: false },
      { seqId: 40, name: 'Company Grocery Shop', isSpecial: true },
      { seqId: 39, name: 'Company Vegetables & Fruits Shop', isSpecial: true },
      { seqId: 38, name: 'Home Care', isSpecial: false },
      { seqId: 37, name: 'HealthCare', isSpecial: false },
      { seqId: 36, name: 'Dance Studio/Class', isSpecial: false },
      { seqId: 35, name: 'Sweets/Namkeen', isSpecial: false },
      { seqId: 34, name: 'Laboratory', isSpecial: false },
      { seqId: 33, name: 'Photography', isSpecial: false },
      { seqId: 32, name: 'Tours/Travels', isSpecial: false },
      { seqId: 31, name: 'Vegetables', isSpecial: false },
      { seqId: 30, name: 'Grocery', isSpecial: false },
      { seqId: 29, name: 'Medical', isSpecial: false },
      { seqId: 28, name: 'Salon', isSpecial: false },
      { seqId: 27, name: 'Garments', isSpecial: false },
    ];
    const now = new Date();
    await col.insertMany(
      defaults.map((d) => {
        const style = this.getBusinessCategoryDefaultStyle(d.name);
        return {
          seqId: d.seqId,
          name: d.name,
          slug: d.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
          imageUrl: '',
          icon: style.icon,
          bgColor: style.bgColor,
          isSpecial: d.isSpecial,
          isActive: true,
          storeScope: 'VENDOR',
          createdAt: now,
          updatedAt: now,
        };
      }),
    );
  }

  @Get([
    'api/v1/admin/business-categories',
    'api/admin/business-categories',
    'admin/business-categories',
    'api/v1/vendor/business-categories',
  ])
  @ApiOperation({ summary: 'List Vendor Business Categories (separate from Dark Store catalog)' })
  async listBusinessCategories() {
    await this.ensureDefaultBusinessCategories();
    const docs = await this.db
      .collection('business_categories')
      .find({})
      .sort({ seqId: -1, createdAt: -1 })
      .toArray();
    return {
      success: true,
      data: docs.map((d: any) => {
        const fallback = this.getBusinessCategoryDefaultStyle(d.name);
        return {
          id: String(d._id),
          seqId: Number(d.seqId || 0),
          name: d.name || '',
          slug: d.slug || '',
          imageUrl: d.imageUrl || '',
          icon: d.icon || fallback.icon,
          bgColor: d.bgColor || fallback.bgColor,
          isSpecial: Boolean(d.isSpecial),
          isActive: d.isActive !== false,
          storeScope: 'VENDOR',
          createdAt: d.createdAt || new Date(),
        };
      }),
    };
  }

  @Post(['api/v1/admin/business-categories', 'api/admin/business-categories', 'admin/business-categories'])
  @ApiOperation({ summary: 'Create Vendor Business Category' })
  async createBusinessCategory(@Body() body: any) {
    const name = String(body?.name || '').trim();
    if (!name) return { success: false, error: 'Category name is required' };
    const col = this.db.collection('business_categories');
    let nextSeqId: number;
    if (body?.seqId !== undefined && Number.isFinite(Number(body.seqId)) && Number(body.seqId) > 0) {
      nextSeqId = Number(body.seqId);
    } else {
      const latest: any = await col.find({}).sort({ seqId: -1 }).limit(1).toArray();
      nextSeqId = (latest[0]?.seqId ? Number(latest[0].seqId) : 41) + 1;
    }
    const parsedCreatedAt = body?.createdAt ? new Date(body.createdAt) : null;
    const now = parsedCreatedAt && !isNaN(parsedCreatedAt.getTime()) ? parsedCreatedAt : new Date();
    const fallback = this.getBusinessCategoryDefaultStyle(name);
    const doc = {
      seqId: nextSeqId,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      imageUrl: String(body?.imageUrl || '').trim(),
      icon: String(body?.icon || fallback.icon).trim(),
      bgColor: String(body?.bgColor || fallback.bgColor).trim(),
      isSpecial: Boolean(body?.isSpecial),
      isActive: body?.isActive !== false,
      storeScope: 'VENDOR',
      createdAt: now,
      updatedAt: new Date(),
    };
    const result = await col.insertOne(doc);
    try {
      (this as any).trackingGateway?.server?.emit('business_categories:updated', { action: 'create', id: String(result.insertedId) });
    } catch {}
    return { success: true, data: { id: String(result.insertedId), ...doc } };
  }

  @Put(['api/v1/admin/business-categories/:id', 'api/admin/business-categories/:id', 'admin/business-categories/:id'])
  @ApiOperation({ summary: 'Update Vendor Business Category' })
  async updateBusinessCategory(@Param('id') id: string, @Body() body: any) {
    const name = String(body?.name || '').trim();
    if (!name) return { success: false, error: 'Category name is required' };
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    await this.db.collection('business_categories').updateOne(q, {
      $set: {
        name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        imageUrl: String(body?.imageUrl || '').trim(),
        ...(body?.icon !== undefined ? { icon: String(body.icon || '').trim() } : {}),
        ...(body?.bgColor !== undefined ? { bgColor: String(body.bgColor || '').trim() } : {}),
        isSpecial: Boolean(body?.isSpecial),
        isActive: body?.isActive !== false,
        updatedAt: new Date(),
      },
    });
    try {
      (this as any).trackingGateway?.server?.emit('business_categories:updated', { action: 'update', id });
    } catch {}
    return { success: true };
  }

  @Delete(['api/v1/admin/business-categories/:id', 'api/admin/business-categories/:id', 'admin/business-categories/:id'])
  @ApiOperation({ summary: 'Delete Vendor Business Category' })
  async deleteBusinessCategory(@Param('id') id: string) {
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    await this.db.collection('business_categories').deleteOne(q);
    try {
      (this as any).trackingGateway?.server?.emit('business_categories:updated', { action: 'delete', id });
    } catch {}
    return { success: true };
  }

  // ── Category Page Sections & Tiles (Customer Categories Tab) ──
  private async ensureDefaultCategorySections() {
    const col = this.db.collection('category_sections');
    const count = await col.countDocuments();
    if (count > 0) return;
    const now = new Date();
    const defaults = [
      {
        title: 'Grocery & Kitchen',
        subtitle: 'Fresh essentials delivered to your doorstep',
        sortOrder: 1,
        isActive: true,
        items: [
          { id: 'c1', title: 'Vegetables & Fruits', bgColor: '#ECF6F8', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467133/wormup/categories/darkstore/zbke90lao7f1bh9x56pc.png', sortOrder: 1, isActive: true },
          { id: 'c_atta', title: 'Atta, Rice & Dal', bgColor: '#FEF7ED', imageUrl: '', sortOrder: 2, isActive: true },
          { id: 'c4', title: 'Oil, Ghee & Masala', bgColor: '#FEF7ED', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467165/wormup/categories/darkstore/uhahcazz5fakygyojdag.png', sortOrder: 3, isActive: true },
          { id: 'c3', title: 'Dairy, Bread & Eggs', bgColor: '#F4F4FC', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467157/wormup/categories/darkstore/ni2w4liyp1qvrm5gsfys.png', sortOrder: 4, isActive: true },
          { id: 'c5', title: 'Bakery & Biscuits', bgColor: '#F7F1FB', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467174/wormup/categories/darkstore/spmjkobhvsfbbp6xmcl0.png', sortOrder: 5, isActive: true },
          { id: 'c_dry', title: 'Dry Fruits & Cereals', bgColor: '#FBF6F0', imageUrl: '', sortOrder: 6, isActive: true },
          { id: 'c_meat', title: 'Chicken, Meat & Fish', bgColor: '#FEF2F2', imageUrl: '', sortOrder: 7, isActive: true },
          { id: 'c_kitchen', title: 'Kitchenware & Appliances', bgColor: '#E8F2FB', imageUrl: '', sortOrder: 8, isActive: true },
        ],
      },
      {
        title: 'Snacks & Drinks',
        subtitle: 'Munchies, cold beverages & sweets',
        sortOrder: 2,
        isActive: true,
        items: [
          { id: 'c2', title: 'Chips & Crisps', bgColor: '#FBF6F0', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467151/wormup/categories/darkstore/a7en4t2kzylda2vjkgne.png', sortOrder: 1, isActive: true },
          { id: 'c6', title: 'Cold Drinks & Juices', bgColor: '#FBF0F4', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467182/wormup/categories/darkstore/q5n34pdq5k9zjtrxeu7e.png', sortOrder: 2, isActive: true },
          { id: 'c_choc', title: 'Chocolates & Candies', bgColor: '#FEF7ED', imageUrl: '', sortOrder: 3, isActive: true },
          { id: 'c_nood', title: 'Noodles & Pasta', bgColor: '#FFF1F7', imageUrl: '', sortOrder: 4, isActive: true },
        ],
      },
      {
        title: 'Beauty & Personal Care',
        subtitle: 'Skincare, haircare & hygiene favorites',
        sortOrder: 3,
        isActive: true,
        items: [
          { id: 'c_bath', title: 'Bath & Body', bgColor: '#F4EFFB', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467195/wormup/categories/darkstore/iynnanpo29nor5edhdzw.png', sortOrder: 1, isActive: true },
          { id: 'c_hair', title: 'Hair Care', bgColor: '#F4EFFB', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467195/wormup/categories/darkstore/iynnanpo29nor5edhdzw.png', sortOrder: 2, isActive: true },
          { id: 'c_skin', title: 'Skin Care', bgColor: '#F4EFFB', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467195/wormup/categories/darkstore/iynnanpo29nor5edhdzw.png', sortOrder: 3, isActive: true },
          { id: 'c9', title: 'Baby Care', bgColor: '#F4F0FE', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467200/wormup/categories/darkstore/kzdoz2xnmwgylvjcxzfx.png', sortOrder: 4, isActive: true },
        ],
      },
      {
        title: 'Household Essentials',
        subtitle: 'Home, kitchen & cleaning supplies',
        sortOrder: 4,
        isActive: true,
        items: [
          { id: 'c7', title: 'Household Essentials', bgColor: '#E8F2FB', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467188/wormup/categories/darkstore/ontshznxax1yik230egz.png', sortOrder: 1, isActive: true },
          { id: 'c8', title: 'Personal Care', bgColor: '#F4EFFB', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467195/wormup/categories/darkstore/iynnanpo29nor5edhdzw.png', sortOrder: 2, isActive: true },
          { id: 'c10', title: 'Pet Care', bgColor: '#EFF9F6', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467203/wormup/categories/darkstore/qs1p2x6hr0mtzunvrtmz.png', sortOrder: 3, isActive: true },
          { id: 'c11', title: 'Frozen Foods', bgColor: '#EAF1FD', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467206/wormup/categories/darkstore/rverezd3lhnz18q9b1wk.png', sortOrder: 4, isActive: true },
        ],
      },
      {
        title: 'Picks for Your Lifestyle',
        subtitle: 'Specialty curated categories',
        sortOrder: 5,
        isActive: true,
        items: [
          { id: 'c_spirit', title: 'Spiritual Needs', bgColor: '#FEF7ED', imageUrl: '', sortOrder: 1, isActive: true },
          { id: 'c_pet2', title: 'Pet Store', bgColor: '#EFF9F6', imageUrl: 'https://res.cloudinary.com/dp6ukil0g/image/upload/v1798467203/wormup/categories/darkstore/qs1p2x6hr0mtzunvrtmz.png', sortOrder: 2, isActive: true },
          { id: 'c_fash', title: 'Fashion Basics', bgColor: '#F3E8FF', imageUrl: '', sortOrder: 3, isActive: true },
          { id: 'c_toy', title: 'Toy Store', bgColor: '#FCE7F3', imageUrl: '', sortOrder: 4, isActive: true },
        ],
      },
    ];
    await col.insertMany(defaults.map((d) => ({ ...d, createdAt: now, updatedAt: now })));
  }

  @Get([
    'api/v1/category-sections',
    'api/v1/admin/category-sections',
    'api/admin/category-sections',
    'admin/category-sections',
  ])
  @ApiOperation({ summary: 'List all Category Page Sections and their category tiles' })
  async listCategorySections() {
    await this.ensureDefaultCategorySections();
    const docs = await this.db
      .collection('category_sections')
      .find({})
      .sort({ sortOrder: 1, createdAt: 1 })
      .toArray();
    return {
      success: true,
      data: docs.map((d: any) => ({
        id: String(d._id),
        title: d.title || '',
        subtitle: d.subtitle || '',
        sortOrder: Number(d.sortOrder || 0),
        isActive: d.isActive !== false,
        items: (Array.isArray(d.items) ? d.items : []).sort(
          (a: any, b: any) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0),
        ),
      })),
    };
  }

  @Post(['api/v1/admin/category-sections', 'api/admin/category-sections', 'admin/category-sections'])
  @ApiOperation({ summary: 'Create a Category Page Section' })
  async createCategorySection(@Body() body: any) {
    const title = String(body?.title || '').trim();
    if (!title) return { success: false, error: 'Section title is required' };
    const col = this.db.collection('category_sections');
    const count = await col.countDocuments();
    const now = new Date();
    const doc = {
      title,
      subtitle: String(body?.subtitle || '').trim(),
      sortOrder: Number(body?.sortOrder ?? count + 1),
      isActive: body?.isActive !== false,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    const res = await col.insertOne(doc);
    return { success: true, data: { id: String(res.insertedId), ...doc } };
  }

  @Put(['api/v1/admin/category-sections/:id', 'api/admin/category-sections/:id', 'admin/category-sections/:id'])
  @ApiOperation({ summary: 'Update a Category Page Section' })
  async updateCategorySection(@Param('id') id: string, @Body() body: any) {
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const updates: any = { updatedAt: new Date() };
    if (body?.title !== undefined) updates.title = String(body.title).trim();
    if (body?.subtitle !== undefined) updates.subtitle = String(body.subtitle).trim();
    if (body?.sortOrder !== undefined) updates.sortOrder = Number(body.sortOrder);
    if (body?.isActive !== undefined) updates.isActive = Boolean(body.isActive);
    await this.db.collection('category_sections').updateOne(q, { $set: updates });
    return { success: true };
  }

  @Delete(['api/v1/admin/category-sections/:id', 'api/admin/category-sections/:id', 'admin/category-sections/:id'])
  @ApiOperation({ summary: 'Delete a Category Page Section' })
  async deleteCategorySection(@Param('id') id: string) {
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    await this.db.collection('category_sections').deleteOne(q);
    return { success: true };
  }

  @Post(['api/v1/admin/category-sections/:id/items', 'api/admin/category-sections/:id/items', 'admin/category-sections/:id/items'])
  @ApiOperation({ summary: 'Add a category tile to a section' })
  async addSectionCategoryItem(@Param('id') id: string, @Body() body: any) {
    const title = String(body?.title || '').trim();
    if (!title) return { success: false, error: 'Category title is required' };
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const item = {
      id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      imageUrl: String(body?.imageUrl || '').trim(),
      bgColor: String(body?.bgColor || '#F4F4FC').trim(),
      sortOrder: Number(body?.sortOrder ?? 1),
      isActive: body?.isActive !== false,
    };
    await this.db.collection('category_sections').updateOne(q, {
      $push: { items: item } as any,
      $set: { updatedAt: new Date() },
    });
    return { success: true, data: item };
  }

  @Put(['api/v1/admin/category-sections/:id/items/:itemId', 'api/admin/category-sections/:id/items/:itemId', 'admin/category-sections/:id/items/:itemId'])
  @ApiOperation({ summary: 'Update a category tile inside a section' })
  async updateSectionCategoryItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: any,
  ) {
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    const setFields: any = { updatedAt: new Date() };
    if (body?.title !== undefined) setFields['items.$.title'] = String(body.title).trim();
    if (body?.imageUrl !== undefined) setFields['items.$.imageUrl'] = String(body.imageUrl).trim();
    if (body?.bgColor !== undefined) setFields['items.$.bgColor'] = String(body.bgColor).trim();
    if (body?.sortOrder !== undefined) setFields['items.$.sortOrder'] = Number(body.sortOrder);
    if (body?.isActive !== undefined) setFields['items.$.isActive'] = Boolean(body.isActive);
    await this.db.collection('category_sections').updateOne(
      { ...q, 'items.id': itemId },
      { $set: setFields },
    );
    return { success: true };
  }

  @Delete(['api/v1/admin/category-sections/:id/items/:itemId', 'api/admin/category-sections/:id/items/:itemId', 'admin/category-sections/:id/items/:itemId'])
  @ApiOperation({ summary: 'Delete a category tile from a section' })
  async deleteSectionCategoryItem(@Param('id') id: string, @Param('itemId') itemId: string) {
    const q: any = Types.ObjectId.isValid(id) ? { _id: new Types.ObjectId(id) } : { _id: id };
    await this.db.collection('category_sections').updateOne(q, {
      $pull: { items: { id: itemId } } as any,
      $set: { updatedAt: new Date() },
    });
    return { success: true };
  }
}


