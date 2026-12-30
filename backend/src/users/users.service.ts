import { Injectable, NotFoundException, BadRequestException, Optional, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as crypto from 'crypto';
import { extractSortedLevels, getPlatformSettings, getTeamIncomeRates } from '../common/platform-settings.util';
import { reverseReferralBonusesForDeletedUser } from './referral-clawback.helper';
import { User, UserDocument } from './schemas/user.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { IncomeTransaction, IncomeTransactionDocument } from './schemas/income-transaction.schema';
import { CoinTransaction, CoinTransactionDocument } from '../coins/schemas/coin-transaction.schema';
import { TeamPurchaseIncome, TeamPurchaseIncomeDocument } from './schemas/team-purchase-income.schema';
import { ApprovedPincode, ApprovedPincodeDocument } from '../areas/schemas/approved-pincode.schema';
import { WithdrawalRequest, WithdrawalRequestDocument } from './schemas/withdrawal-request.schema';
import { PincodeChangeRequest, PincodeChangeRequestDocument } from './schemas/pincode-change-request.schema';
import { CustomerSupportTicket, CustomerSupportTicketDocument } from './schemas/customer-support-ticket.schema';
import { UpdateUserDto } from './dto/update-user.dto';
import { DeliveryPartner, DeliveryPartnerDocument } from '../delivery/schemas/delivery-partner.schema';
import { Vendor, VendorDocument } from '../local-shops/schemas/vendor.schema';
import { assertCrossRoleIdentityUniqueness } from '../common/services/cross-role-validator';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { NotificationService } from '../notifications/notification.service';
import { performCustomerAccountDeletion } from './account-deletion.helper';

export function sanitizePublicDocUrl(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') || trimmed.startsWith('file://')) return trimmed;
  if (trimmed.includes('localhost') || trimmed.includes('127.0.0.1')) {
    const filename = trimmed.split('/uploads/')[1] || trimmed.split('/').pop();
    return `https://womup-app-uquz.onrender.com/uploads/${filename}`;
  }
  if (trimmed.startsWith('/uploads/')) {
    return `https://womup-app-uquz.onrender.com${trimmed}`;
  }
  if (trimmed.startsWith('http://womup-app-uquz.onrender.com')) {
    return trimmed.replace('http://', 'https://');
  }
  return trimmed;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly myTeamCache = new Map<string, { levels: Array<UserDocument[]>; expiresAt: number }>();
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(IncomeTransaction.name)
    private incomeTxModel: Model<IncomeTransactionDocument>,
    @InjectModel(CoinTransaction.name)
    private coinTxModel: Model<CoinTransactionDocument>,
    @InjectModel(TeamPurchaseIncome.name)
    private teamIncomeModel: Model<TeamPurchaseIncomeDocument>,
    @InjectModel(ApprovedPincode.name)
    private approvedPincodeModel: Model<ApprovedPincodeDocument>,
    @InjectModel(WithdrawalRequest.name)
    private withdrawalRequestModel: Model<WithdrawalRequestDocument>,
    @InjectModel(PincodeChangeRequest.name)
    private pincodeRequestModel: Model<PincodeChangeRequestDocument>,
    @InjectModel(DeliveryPartner.name)
    private partnerModel: Model<DeliveryPartnerDocument>,
    @InjectModel(Vendor.name)
    private vendorModel: Model<VendorDocument>,
    private readonly trackingGateway: TrackingGateway,
    @Optional()
    @InjectModel(CustomerSupportTicket.name)
    private supportTicketModel?: Model<CustomerSupportTicketDocument>,
    @Optional() private readonly notificationService?: NotificationService,
  ) {}

  async evaluatePincodeEligibility(pincode?: string): Promise<boolean> {
    const cleanPin = (pincode || '').trim();
    if (!cleanPin || cleanPin.length !== 6) return false;

    // 100% Database-driven: Sirf aur sirf MongoDB approved_pincodes se check hoga
    const approved = await this.approvedPincodeModel.findOne({
      pincode: cleanPin,
    });

    if (!approved) {
      return false; // DB me nahi hai -> Eligible nahi hai
    }

    if (
      (approved as any).isActive === false ||
      approved.isIncomeEnabled === false ||
      approved.isDeliveryAllowed === false ||
      approved.isRegistrationAllowed === false
    ) {
      return false; // Admin ne inactive kiya hai -> Eligible nahi hai
    }

    return true;
  }

  private getNextMidnight(): Date {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow;
  }

  async settleUserPendingIncome(userId: string) {
    // SRS Requirement 2: Daily Income Distribution - 12:00 AM Cron Job
    // Users receive their eligible incomes only once per day at 12:00 AM IST via DailyIncomeDistributionService.
    // Income is distributed atomically during the midnight cron job and does not auto-settle on profile reads.
    return;
  }

  async getProfile(userId: string) {
    await this.settleUserPendingIncome(userId);
    const user = await this.userModel.findById(userId).select('-__v').exec();
    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    // Auto-sync teamSize & direct5ActiveCount if missing/zero
    if (!user.teamSize || user.teamSize === 0) {
      try {
        const settings = await getPlatformSettings(this.userModel.db);
        const platformSettings = await getPlatformSettings(this.userModel.db);
    const blueTickPoints = platformSettings.blueTickEligiblePoints;
    const blueTickCount = platformSettings.blueTickEligibleCustomerCount;
    const teamRates = getTeamIncomeRates(platformSettings);

    const downlineLevels = await this.get7LevelDownline(user._id);
        const totalTeamSize = downlineLevels.reduce((acc, lvl) => acc + lvl.length, 0);
        const direct5Active = downlineLevels[0]?.filter((m) => (m.monthlyPurchaseValue || 0) >= settings.blueTickEligiblePoints).length || 0;
        if (totalTeamSize > 0) {
          user.teamSize = totalTeamSize;
          user.direct5ActiveCount = direct5Active;
          await user.save();
        }
      } catch (e) {
        // Safe fallback
      }
    }

    return user;
  }

  async updateProfile(userId: string, updateData: UpdateUserDto) {
    const currentUser = await this.userModel.findById(userId).exec();
    if (!currentUser) {
      throw new NotFoundException('User not found');
    }

    const updateOps: any = { $set: {} };

    for (const [key, val] of Object.entries(updateData)) {
      if (val !== undefined) {
        updateOps.$set[key] = val;
      }
    }

    if (updateData.firstName || updateData.surname) {
      const fName = updateData.firstName || currentUser.firstName || '';
      const sName = updateData.surname || currentUser.surname || '';
      if (!updateData.name && (fName || sName)) {
        updateOps.$set.name = `${fName} ${sName}`.trim();
      }
    }

    if (updateData.birthday) {
      // Award 50 bonus shopping coins on first-time birthday save
      if (!currentUser.birthday) {
        updateOps.$inc = { shoppingCoins: 50 };
      }
    }

    // Dynamic Pincode Re-evaluation Edge Case:
    // If user changes their pincode, automatically recalculate isIncomeEligible
    const newPin = updateData.customerPincode || (updateData as any).registrationPincode || (updateData as any).pincode;
    if (newPin) {
      const cleanPin = String(newPin).trim();
      updateOps.$set.customerPincode = cleanPin;
      updateOps.$set.registrationPincode = cleanPin;
      updateOps.$set.isIncomeEligible = await this.evaluatePincodeEligibility(cleanPin);
    }

    const user = await this.userModel
      .findByIdAndUpdate(userId, updateOps, { new: true })
      .select('-__v')
      .exec();

    return user;
  }

  async registerPushToken(
    userId: string,
    token: string,
    platform: 'android' | 'ios' | 'web' = 'android',
    appVersion?: string,
  ) {
    const updateFields: any = { updatedAt: new Date() };
    if (platform === 'android') {
      updateFields.androidToken = token;
    } else if (platform === 'ios') {
      updateFields.iosToken = token;
    } else {
      updateFields.androidToken = token;
    }
    await this.userModel.findByIdAndUpdate(userId, { $set: updateFields }).exec();
    return { success: true, message: 'Push token registered successfully' };
  }

  async getWishlist(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const items = await this.productModel.find({ _id: { $in: user.wishlist || [] } }).exec();
    return items;
  }

  async toggleWishlist(userId: string, productId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.wishlist) {
      user.wishlist = [];
    }

    const product = Types.ObjectId.isValid(productId)
      ? await this.productModel.findById(productId).exec()
      : await this.productModel.findOne({
          $or: [{ slug: productId }, { name: new RegExp(productId, 'i') }],
        }).exec();

    const resolvedId = product ? product._id : (Types.ObjectId.isValid(productId) ? new Types.ObjectId(productId) : null);
    if (!resolvedId) {
      throw new NotFoundException('Product not found for wishlist');
    }

    const prodIdStr = resolvedId.toString();
    const existingIndex = user.wishlist.findIndex(
      (id) => id && id.toString() === prodIdStr,
    );

    let isInWishlist = false;
    if (existingIndex > -1) {
      user.wishlist.splice(existingIndex, 1);
      isInWishlist = false;
    } else {
      user.wishlist.unshift(resolvedId);
      isInWishlist = true;
    }

    await user.save();
    const items = await this.productModel.find({ _id: { $in: user.wishlist } }).exec();
    const result = {
      action: isInWishlist ? 'ADDED' : 'REMOVED',
      isInWishlist,
      items,
    };

    // Emit live cross-device update to user's web and mobile apps
    this.trackingGateway.emitWishlistUpdated(userId, items);

    return result;
  }

  async clearWishlist(userId: string) {
    await this.userModel.findByIdAndUpdate(userId, { $set: { wishlist: [] } });
    this.trackingGateway.emitWishlistUpdated(userId, []);
    return { items: [] };
  }

  // ── Aadhaar Verification & Referral Income ──────────────────────────
  async verifyAadhaar(
    userId: string,
    dto: {
      aadhaarNumber?: string;
      fullNameAsPerAadhaar?: string;
      birthDate?: string;
      birthdate?: string;
      birthday?: string;
      gender?: string;
      customer_image_aadhar_front?: string;
      customer_image_aadhar_back?: string;
      aadhaarFrontImage?: string;
      aadhaarBackImage?: string;
      panNumber?: string;
      panCardNumber?: string;
      panCardImage?: string;
      panImage?: string;
      customer_image_pan?: string;
      bankName?: string;
      branchName?: string;
      accountHolderName?: string;
      accountNumber?: string;
      ifscCode?: string;
      upiId?: string;
      passbookImage?: string;
      bankProofImage?: string;
      cancelledChequeImage?: string;
      bankProofUrl?: string;
    },
  ) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User profile not found');
    }

    const cleanAadhaar = (dto.aadhaarNumber || '').replace(/\D/g, '');
    if (dto.aadhaarNumber && cleanAadhaar.length !== 12) {
      throw new BadRequestException('Please provide a valid 12-digit Aadhaar number');
    }

    if (cleanAadhaar) {
      await assertCrossRoleIdentityUniqueness({
        targetRole: 'Customer',
        aadhaarNumber: cleanAadhaar,
        excludeUserId: user._id,
        userModel: this.userModel,
        partnerModel: this.partnerModel,
        vendorModel: this.vendorModel,
      });
      user.aadhaarNumber = cleanAadhaar;
      (user as any).customer_aadhar_no = cleanAadhaar;
    }

    if (dto.fullNameAsPerAadhaar && dto.fullNameAsPerAadhaar.trim()) {
      user.fullNameAsPerAadhaar = dto.fullNameAsPerAadhaar.trim();
    }

    const cleanDob = (dto.birthDate || dto.birthdate || dto.birthday || '').trim();
    if (cleanDob) {
      user.birthDate = cleanDob;
      (user as any).customer_birthdate = cleanDob;
      if (!user.birthday) {
        user.birthday = cleanDob;
      }
    }

    if (dto.gender && dto.gender.trim()) {
      user.gender = dto.gender.trim();
      (user as any).customer_gender = dto.gender.trim();
    }

    if (dto.customer_image_aadhar_front || dto.aadhaarFrontImage) {
      const front = sanitizePublicDocUrl(dto.customer_image_aadhar_front || dto.aadhaarFrontImage);
      user.customer_image_aadhar_front = front;
      user.aadharFrontImage = front;
    }
    if (dto.customer_image_aadhar_back || dto.aadhaarBackImage) {
      const back = sanitizePublicDocUrl(dto.customer_image_aadhar_back || dto.aadhaarBackImage);
      user.customer_image_aadhar_back = back;
      user.aadharBackImage = back;
    }

    // Save PAN Card Details
    const rawPan = (dto.panNumber || dto.panCardNumber || '').trim().toUpperCase().replace(/\s+/g, '');
    if (rawPan) {
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(rawPan)) {
        throw new BadRequestException('Please provide a valid 10-character PAN number (e.g. ABCDE1234F)');
      }
      user.panNumber = rawPan;
      (user as any).customer_pan_no = rawPan;
    }
    const rawPanImg = dto.panCardImage || dto.panImage || dto.customer_image_pan;
    if (rawPanImg) {
      const panUrl = sanitizePublicDocUrl(rawPanImg);
      user.panCardImage = panUrl;
      user.customer_image_pan = panUrl;
    }

    // Save Bank Details
    if (dto.bankName) user.bankName = dto.bankName.trim();
    if (dto.branchName) user.branchName = dto.branchName.trim();
    if (dto.accountHolderName) user.accountHolderName = dto.accountHolderName.trim();
    if (dto.accountNumber) {
      user.accountNumber = dto.accountNumber.trim();
      (user as any).bankAccountNo = dto.accountNumber.trim();
    }
    if (dto.ifscCode) user.ifscCode = dto.ifscCode.trim().toUpperCase();
    if (dto.upiId) user.upiId = dto.upiId.trim();

    const bankProof =
      dto.bankProofImage ||
      dto.passbookImage ||
      dto.cancelledChequeImage ||
      dto.bankProofUrl ||
      (dto as any).customer_image_bank;
    if (bankProof) {
      user.passbookImage = bankProof;
      user.bankProofImage = bankProof;
      user.cancelledChequeImage = bankProof;
      (user as any).customer_image_bank = bankProof;
    }

    // Submit for Real Admin Review (Pending state)
    user.aadhaarVerified = false;
    user.verificationStatus = 'PENDING';
    user.customerIsVerify = 2; // 2 = NO
    user.customerKycStatus = 1; // 1 = PENDING
    user.kycStatus = 'Pending';
    user.kycSubmittedAt = new Date();

    await user.save();

    // Live update app that verification is now pending admin approval
    this.trackingGateway.emitWalletUpdated(userId, {
      verificationStatus: 'PENDING',
      aadhaarVerified: false,
      customerKycStatus: 1,
      customerIsVerify: 2,
      fullNameAsPerAadhaar: user.fullNameAsPerAadhaar,
      bankName: user.bankName,
      accountNumber: user.accountNumber,
      ifscCode: user.ifscCode,
    });

    if (this.notificationService) {
      this.notificationService.create({
        recipientType: 'ADMIN',
        recipientId: 'admin',
        role: 'ADMIN',
        type: 'CUSTOMER_KYC_REQUEST',
        title: '👤 New Customer KYC Submitted',
        message: `${user.name || 'A customer'} submitted KYC & bank details for verification.`,
        entityType: 'CUSTOMER_KYC',
        entityId: String(user._id),
        actionType: 'CUSTOMER_APPROVAL',
        dedupeKey: `CUSTOMER_KYC_SUBMITTED:${String(user._id)}:${user.kycSubmittedAt ? new Date(user.kycSubmittedAt).getTime() : Date.now()}`,
        metadata: { userId: String(user._id), userName: user.name, phone: user.phone },
      }).catch(err => console.warn(`Failed creating admin KYC notification: ${err.message}`));
    }

    return {
      success: true,
      message: 'KYC & Bank details submitted successfully. Account is pending admin verification.',
      user: {
        id: user._id.toString(),
        name: user.name,
        verificationStatus: 'PENDING',
        customerKycStatus: 1,
        customerIsVerify: 2,
        aadhaarVerified: false,
        fullNameAsPerAadhaar: user.fullNameAsPerAadhaar,
        aadhaarNumber: user.aadhaarNumber,
        customer_image_aadhar_front: user.customer_image_aadhar_front,
        customer_image_aadhar_back: user.customer_image_aadhar_back,
        panNumber: user.panNumber || '',
        customer_pan_no: (user as any).customer_pan_no || user.panNumber || '',
        panCardImage: user.panCardImage || '',
        customer_image_pan: user.customer_image_pan || user.panCardImage || '',
        bankName: user.bankName,
        accountNumber: user.accountNumber,
        ifscCode: user.ifscCode,
        accountHolderName: user.accountHolderName,
        upiId: user.upiId,
        passbookImage: user.passbookImage,
        bankProofImage: user.bankProofImage,
        shoppingCoins: user.shoppingCoins,
        availableIncome: Math.max(0, user.availableIncome || 0),
        pendingIncome: Math.max(0, user.pendingIncome || 0),
      },
    };
  }

  // ── Customer Income Withdrawal Request (Dynamic Min, Fee & TDS from Admin Platform Settings) ──
  async withdrawIncome(userId: string, amount: number, bankDetails?: any) {
    await this.settleUserPendingIncome(userId);
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const settings = await getPlatformSettings(this.userModel.db, true);
    const minWithdrawal = Math.max(1, settings.minWithdrawalAmount || 1000);

    const withdrawAmt = Number(amount);
    if (isNaN(withdrawAmt) || withdrawAmt <= 0) {
      throw new BadRequestException('Please provide a valid withdrawal amount');
    }

    // Rule 1: Dynamic minimum withdrawal (default ₹1000)
    if (withdrawAmt < minWithdrawal) {
      throw new BadRequestException(`Minimum withdrawal amount is ₹${minWithdrawal} as per policy`);
    }

    // Rule 2: Must have sufficient availableIncome
    const currentAvailable = Number(user.availableIncome || 0);
    if (currentAvailable < withdrawAmt) {
      throw new BadRequestException(`Insufficient available balance. You have ₹${currentAvailable.toLocaleString('en-IN')}`);
    }

    // Rule 3: Dynamic Withdrawal Fee + TDS deduction
    const rulesActive = settings.withdrawalRulesEnabled !== false;
    const feeType = settings.withdrawalFeeType === 'FLAT' ? 'FLAT' : 'PERCENTAGE';
    const feeValue = rulesActive ? Number(settings.withdrawalFeeValue || 0) : 0;
    const withdrawalFee = rulesActive
      ? feeType === 'FLAT'
        ? Number(feeValue.toFixed(2))
        : Number(((withdrawAmt * feeValue) / 100).toFixed(2))
      : 0;
    const tdsPercent = rulesActive ? Number(settings.tdsPercent ?? 20) : 0;
    const tdsDeduction = Number(((withdrawAmt * tdsPercent) / 100).toFixed(2));
    const netPayout = Math.max(0, Number((withdrawAmt - withdrawalFee - tdsDeduction).toFixed(2)));

    // Deduct immediately from available balance to prevent double-spending (HOLD)
    user.availableIncome = Number((currentAvailable - withdrawAmt).toFixed(2));
    user.walletBalance = Math.max(0, Number(((user.walletBalance || 0) - withdrawAmt).toFixed(2)));
    await user.save();

    // Prepare bank / UPI details from user profile or request
    const payoutDestination = {
      accountHolderName: bankDetails?.accountHolderName || user.accountHolderName || user.fullNameAsPerAadhaar || user.name,
      bankName: bankDetails?.bankName || user.bankName || 'Bank Transfer',
      accountNumber: bankDetails?.accountNumber || user.accountNumber,
      ifscCode: bankDetails?.ifscCode || user.ifscCode,
      upiId: bankDetails?.upiId || user.upiId || bankDetails?.destination,
      destination: bankDetails?.destination || user.upiId || user.accountNumber,
    };

    // Create PENDING WithdrawalRequest document for Admin review (with settings snapshot)
    const withdrawalDoc = await this.withdrawalRequestModel.create({
      userId: user._id,
      userName: user.fullNameAsPerAadhaar || user.name,
      userPhone: user.phone,
      amount: withdrawAmt,
      withdrawalFee,
      feeType,
      feeValueSnapshot: feeValue,
      tdsAmount: tdsDeduction,
      tdsPercentSnapshot: tdsPercent,
      netAmount: netPayout,
      bankDetails: payoutDestination,
      status: 'PENDING',
    });

    // Record Income Transaction with status 'PENDING'
    const feeDesc = withdrawalFee > 0 ? `, Fee: -₹${withdrawalFee}` : '';
    await this.incomeTxModel.create({
      userId: user._id,
      type: 'WITHDRAWAL',
      amount: -withdrawAmt,
      earnedAt: new Date(),
      availableFrom: new Date(),
      isUsable: false,
      status: 'PENDING',
      description: `Withdrawal Request #${withdrawalDoc._id.toString().slice(-6).toUpperCase()} of ₹${withdrawAmt} (TDS ${tdsPercent}%: -₹${tdsDeduction}${feeDesc}, Net: ₹${netPayout}). Status: Pending Admin Review`,
    });

    // Notify user's real-time wallet
    this.trackingGateway.emitWalletUpdated(userId, {
      availableIncome: user.availableIncome,
      pendingIncome: user.pendingIncome,
      walletBalance: user.walletBalance,
    });

    // Notify Admin via WebSocket
    this.trackingGateway.server?.emit('new_withdrawal_request', {
      requestId: String(withdrawalDoc._id),
      userName: user.name,
      amount: withdrawAmt,
      netAmount: netPayout,
    });

    return {
      success: true,
      message: 'Withdrawal request submitted successfully. Admin will review it shortly.',
      data: {
        requestId: withdrawalDoc._id.toString(),
        requestedAmount: withdrawAmt,
        tdsDeducted: tdsDeduction,
        netPayout,
        availableIncome: user.availableIncome,
        status: 'PENDING',
      },
    };
  }

  async getDashboardBanner(userId: string) {
    const user = await this.userModel.findById(userId).lean();
    if (!user) {
      return {
        bannerType: 'WARNING',
        kycStatus: 0,
        title: 'Complete KYC · Unlock ₹20 Bonus',
        subtitle: 'Verify Aadhaar in 2 minutes',
        ctaText: 'Verify Now',
        ctaAction: 'OPEN_KYC',
        icon: 'alert-circle',
        backgroundColor: '#FEF3C7',
        borderColor: '#FCD34D',
        textColor: '#B45309',
        isDismissible: false,
      };
    }

    const kycStatus = user.customerKycStatus ?? (user.aadhaarVerified ? 2 : (user.verificationStatus === 'PENDING' ? 1 : 0));
    const isVerified = user.customerIsVerify === 1 || user.aadhaarVerified || kycStatus === 2;

    if (isVerified) {
      return {
        bannerType: 'SUCCESS',
        kycStatus: 2,
        title: 'KYC Verified · Income Unlocked',
        subtitle: user.sponsorCode && !['WOM001', 'WOMUP001', 'WORMUP001'].includes(user.sponsorCode) ? '₹20 bonus credited to sponsor' : 'All income features unlocked',
        ctaText: 'View Wallet',
        ctaAction: 'VIEW_WALLET',
        icon: 'check-circle',
        backgroundColor: '#DCFCE7',
        borderColor: '#86EFAC',
        textColor: '#166534',
        isDismissible: true,
        autoHideAfterDays: 3,
        approvedAt: user.verifiedAt,
      };
    }

    if (kycStatus === 1 || user.verificationStatus === 'PENDING') {
      return {
        bannerType: 'INFO',
        kycStatus: 1,
        statusLabel: 'Under Review',
        title: 'KYC Under Review',
        subtitle: 'Verification in 24 hours',
        ctaText: 'View Status',
        ctaAction: 'VIEW_STATUS',
        icon: 'clock',
        backgroundColor: '#DBEAFE',
        borderColor: '#93C5FD',
        textColor: '#1E40AF',
        isDismissible: false,
      };
    }

    if (kycStatus === 3 || user.verificationStatus === 'REJECTED') {
      return {
        bannerType: 'ERROR',
        kycStatus: 3,
        statusLabel: 'Rejected',
        title: 'KYC Rejected · Resubmit',
        subtitle: `Reason: ${user.kycRejectReason || (user as any).customerAadharRejectionReason || 'Document not clear'}`,
        ctaText: 'Resubmit',
        ctaAction: 'RESUBMIT',
        icon: 'x-circle',
        backgroundColor: '#FEE2E2',
        borderColor: '#FCA5A5',
        textColor: '#991B1B',
        isDismissible: false,
      };
    }

    // Default: Not submitted
    return {
      bannerType: 'WARNING',
      kycStatus: 0,
      statusLabel: 'Pending KYC',
      title: 'Pending KYC · Unlock ₹20 Bonus',
      subtitle: 'Verify Aadhaar & PAN in 2 minutes',
      ctaText: 'Verify Now',
      ctaAction: 'OPEN_KYC',
      icon: 'alert-circle',
      backgroundColor: '#FEF3C7',
      borderColor: '#FCD34D',
      textColor: '#B45309',
      isDismissible: false,
    };
  }

  async getWalletSummary(userId: string) {
    await this.settleUserPendingIncome(userId);
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    const transactions = await this.incomeTxModel
      .find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .exec();

    return {
      shoppingCoins: user.shoppingCoins ?? 2000,
      pendingIncome: Math.max(0, user.pendingIncome ?? 0),
      availableIncome: Math.max(0, user.availableIncome ?? 0),
      appDownloadIncome: user.appDownloadIncome ?? 0,
      verificationStatus: user.verificationStatus ?? 'NON_VERIFIED',
      aadhaarVerified: !!user.aadhaarVerified,
      fullNameAsPerAadhaar: user.fullNameAsPerAadhaar,
      sponsorCode: user.sponsorCode,
      referralCode: user.referralCode,
      verifiedReferralsCount: user.verifiedReferralsCount ?? 0,
      monthlyPurchaseValue: user.monthlyPurchaseValue ?? 0,
      isActiveMember: !!user.isActiveMember,
      direct5ActiveCount: user.direct5ActiveCount ?? 0,
      teamSize: user.teamSize ?? 0,
      recentTransactions: transactions,
    };
  }

  // ── Customer Income History with Breakdown ──
  async getIncomeHistory(userId: string, page = 1, limit = 50) {
    await this.settleUserPendingIncome(userId);
    const uId = new Types.ObjectId(userId);
    const skip = (page - 1) * limit;

    const user = await this.userModel.findById(uId).select('availableIncome pendingIncome walletBalance name');
    if (!user) throw new NotFoundException('User not found');

    const [transactions, total] = await Promise.all([
      this.incomeTxModel
        .find({ userId: uId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('sourceUserId', 'name fullNameAsPerAadhaar phone')
        .lean(),
      this.incomeTxModel.countDocuments({ userId: uId }),
    ]);

    // Compute verified ledger breakdown for available (unlocked) amounts
    const availableTxs = await this.incomeTxModel.find({ userId: uId, status: 'AVAILABLE' }).lean();
    let downloadIncomeTotal = 0;
    let monthlyTeamIncomeTotal = 0;
    let otherIncomeTotal = 0;
    let withdrawalTotal = 0;

    for (const tx of availableTxs) {
      if (tx.type === 'APP_DOWNLOAD' || tx.type === 'REFERRAL') {
        downloadIncomeTotal += tx.amount || 0;
      } else if (tx.type === 'TEAM_PURCHASE') {
        monthlyTeamIncomeTotal += tx.amount || 0;
      } else if (tx.type === 'WITHDRAWAL') {
        withdrawalTotal += Math.abs(tx.amount || 0);
      } else {
        otherIncomeTotal += tx.amount || 0;
      }
    }

    return {
      availableBalance: Math.max(0, user.availableIncome || 0),
      pendingBalance: Math.max(0, user.pendingIncome || 0),
      walletBalance: Math.max(0, user.walletBalance || 0),
      breakdown: {
        downloadIncome: Number(downloadIncomeTotal.toFixed(2)),
        monthlyTeamIncome: Number(monthlyTeamIncomeTotal.toFixed(2)),
        withdrawals: Number(withdrawalTotal.toFixed(2)),
        otherIncome: Number(otherIncomeTotal.toFixed(2)),
        netAvailable: Number((user.availableIncome || 0).toFixed(2)),
      },
      transactions: transactions.map((t) => ({
        id: t._id.toString(),
        type: t.type,
        amount: t.amount,
        status: t.status,
        description: t.description,
        availableFrom: t.availableFrom,
        earnedAt: t.earnedAt || (t as any).createdAt,
        createdAt: (t as any).createdAt,
        sourceUser: (t as any).sourceUserId ? {
          name: (t as any).sourceUserId.fullNameAsPerAadhaar || (t as any).sourceUserId.name,
        } : undefined,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ── Record Customer Purchase (Vegetable vs Other) for Team GMV ──
  async recordPurchase(userId: string, amount: number, isVegetable: boolean) {
    const user = await this.userModel.findById(userId);
    if (!user) return;

    const purchaseAmt = Number(amount) || 0;
    if (purchaseAmt <= 0) return;

    user.monthlyPurchaseValue = Number(((user.monthlyPurchaseValue || 0) + purchaseAmt).toFixed(2));
    if (isVegetable) {
      user.monthlyVegetablePurchase = Number(((user.monthlyVegetablePurchase || 0) + purchaseAmt).toFixed(2));
    } else {
      user.monthlyOtherPurchase = Number(((user.monthlyOtherPurchase || 0) + purchaseAmt).toFixed(2));
    }

    const settings = await getPlatformSettings(this.userModel.db);
    const wasActive = user.isActiveMember;
    if (user.monthlyPurchaseValue >= settings.blueTickEligiblePoints) {
      user.isActiveMember = true;
    }

    await user.save();

    // If member just became active, update their direct sponsor's direct5ActiveCount
    if (!wasActive && user.isActiveMember) {
      const sponsorId = user.referredBy || (user.isCompanySponsored ? null : user.sponsorId);
      if (sponsorId) {
        const directActiveCount = await this.userModel.countDocuments({
          $or: [{ referredBy: sponsorId }, { sponsorId: sponsorId }],
          isActiveMember: true,
        });
        await this.userModel.findByIdAndUpdate(sponsorId, {
          direct5ActiveCount: directActiveCount,
        });
      }
    }
  }

  // ── Helper: Fetch 7 Levels Downline Tree ──
  private async get7LevelDownline(rootUserId: Types.ObjectId, maxLevels = 7): Promise<Array<UserDocument[]>> {
    const levels: Array<UserDocument[]> = [];

    const rootUser = await this.userModel.findById(rootUserId);
    const isAdminAccount = rootUser && (
      rootUser.role === 'ADMIN' ||
      (rootUser as any).isCompanyAccount ||
      ['WOMADMIN', 'WORMADMIN', 'WOM001', 'WOMUP001', 'WORMUP001'].includes(rootUser.referralCode || '')
    );

    let currentLevelParentIds = [rootUserId];
    if (isAdminAccount) {
      const adminUsers = await this.userModel.find({
        $or: [
          { referralCode: { $in: ['WOM001', 'WOMUP001', 'WORMUP001', 'WOMADMIN', 'WORMADMIN'] } },
          { role: 'ADMIN' },
          { isCompanyAccount: true },
        ],
      }).select('_id').exec();
      currentLevelParentIds = adminUsers.map((u) => u._id);
    }

    const seenIds = new Set<string>(currentLevelParentIds.map((id) => id.toString()));

    for (let level = 1; level <= maxLevels; level++) {
      if (currentLevelParentIds.length === 0) {
        if (maxLevels <= 7) {
          levels.push([]);
          continue;
        }
        break;
      }

      // Lean projection + in-memory dedupe (avoids giant $nin arrays on 10k+ trees like WMP000101)
      const rawMembers = await this.userModel.find({
        $or: [
          { referredBy: { $in: currentLevelParentIds } },
          { sponsorId: { $in: currentLevelParentIds } },
          { parentId: { $in: currentLevelParentIds } },
        ],
        isDeleted: { $ne: true },
        isActive: { $ne: false },
      })
        .select(
          '_id name fullNameAsPerAadhaar phone email referralCode customerCode sponsorCode sponsorId referredBy parentId city registrationCity pincode createdAt verificationStatus customerKycStatus kycStatus monthlyPurchaseValue shoppingCoins walletBalance isActive isBlocked isDeleted',
        )
        .lean()
        .exec();

      const currentParentIdSet = new Set(currentLevelParentIds.map((id) => id.toString()));
      const downlineMembers: any[] = [];
      for (const m of rawMembers) {
        const idStr = m._id?.toString?.();
        if (!idStr || seenIds.has(idStr)) continue;
        // Prevent Level 3+ members from leaking into Level 2 via stale sponsorId/parentId when referredBy is set
        const primaryParentId = (m.referredBy || m.sponsorId || (m as any).parentId)?.toString?.();
        if (!primaryParentId || !currentParentIdSet.has(primaryParentId)) continue;
        seenIds.add(idStr);
        downlineMembers.push(m);
      }

      levels.push(downlineMembers);
      currentLevelParentIds = downlineMembers.map((m) => m._id);
    }

    return levels;
  }

  // ── Helper: Resolve Sponsor Codes for Downline Levels ──
  private async resolveSponsorCodeMap(
    rootUser: any,
    downlineLevels: Array<UserDocument[]>,
  ): Promise<Map<string, { code: string; name?: string }>> {
    const parentCodeMap = new Map<string, { code: string; name?: string }>();

    const cleanRootCode = (rootUser.referralCode || (rootUser as any).customerCode || 'WOMADMIN')
      .replace(/^WORMUP/i, 'WOMUP')
      .replace(/^WORM/i, 'WOM');
    parentCodeMap.set(rootUser._id.toString(), {
      code: cleanRootCode,
      name: rootUser.name || (rootUser as any).fullName,
    });

    for (const lvl of downlineLevels) {
      for (const m of lvl) {
        const mCode = (m.referralCode || (m as any).customerCode || '')
          .replace(/^WORMUP/i, 'WOMUP')
          .replace(/^WORM/i, 'WOM');
        if (mCode) {
          parentCodeMap.set(m._id.toString(), {
            code: mCode,
            name: m.name || (m as any).fullName,
          });
        }
      }
    }

    const missingParentIds = new Set<string>();
    for (const lvl of downlineLevels) {
      for (const m of lvl) {
        if (!m.sponsorCode) {
          const pId = m.referredBy || m.sponsorId || (m as any).parentId;
          if (pId) {
            const pIdStr = pId.toString();
            if (!parentCodeMap.has(pIdStr) && Types.ObjectId.isValid(pIdStr)) {
              missingParentIds.add(pIdStr);
            }
          }
        }
      }
    }

    if (missingParentIds.size > 0) {
      try {
        const parents = await this.userModel.find({
          _id: { $in: Array.from(missingParentIds).map((id) => new Types.ObjectId(id)) },
        }).select('_id referralCode customerCode name fullName').lean().exec();

        parents.forEach((p: any) => {
          const pCode = (p.referralCode || p.customerCode || '')
            .replace(/^WORMUP/i, 'WOMUP')
            .replace(/^WORM/i, 'WOM');
          if (pCode) {
            parentCodeMap.set(p._id.toString(), {
              code: pCode,
              name: p.name || p.fullName,
            });
          }
        });
      } catch (err) {
        // Safe fallback
      }
    }

    return parentCodeMap;
  }

  // ── Team Performance & 7-Level Income Dashboard ──
  async getTeamDashboard(userId: string) {
    await this.settleUserPendingIncome(userId);
    let user: any = null;
    if (Types.ObjectId.isValid(userId)) {
      user = await this.userModel.findById(userId);
    }
    if (!user) {
      user = await this.userModel.findOne({
        $or: [{ phone: userId }, { referralCode: userId }],
      });
    }
    if (!user) throw new NotFoundException('User not found');

    const platformSettings = await getPlatformSettings(this.userModel.db);
    const blueTickPoints = platformSettings.blueTickEligiblePoints;
    const blueTickCount = platformSettings.blueTickEligibleCustomerCount;
    const teamRates = getTeamIncomeRates(platformSettings);

    const downlineLevels = await this.get7LevelDownline(user._id);
    const parentCodeMap = await this.resolveSponsorCodeMap(user, downlineLevels);
    const cleanUserCode = (user.referralCode || (user as any).customerCode || 'WOMADMIN')
      .replace(/^WORMUP/i, 'WOMUP')
      .replace(/^WORM/i, 'WOM');

    let totalTeamSize = 0;
    let totalVegetableGMV = 0;
    let totalOtherGMV = 0;

    const levelBreakdown = downlineLevels.map((members, index) => {
      const levelNum = index + 1;
      const memberCount = members.length;
      // All members count towards 7-level GMV regardless of pincode
      const eligibleMembers = members;
      const activeMemberCount = eligibleMembers.filter((m) => (m.monthlyPurchaseValue || 0) >= blueTickPoints).length;
      const vegetableGMV = Number(eligibleMembers.reduce((sum, m) => sum + (m.monthlyVegetablePurchase || 0), 0).toFixed(2));
      const otherGMV = Number(eligibleMembers.reduce((sum, m) => sum + (m.monthlyOtherPurchase || 0), 0).toFixed(2));
      const incomeEarned = Number(((vegetableGMV * teamRates.vegRate) + (otherGMV * teamRates.otherRate)).toFixed(2));

      totalTeamSize += memberCount;
      totalVegetableGMV += vegetableGMV;
      totalOtherGMV += otherGMV;

      const detailedMembers = members.map((m) => {
        const isEligibleForIncome = true;
        const veg = Number((m.monthlyVegetablePurchase || 0).toFixed(2));
        const other = Number((m.monthlyOtherPurchase || 0).toFixed(2));
        const mIncome = Number(((veg * teamRates.vegRate) + (other * teamRates.otherRate)).toFixed(2));
        const isActive = (m.monthlyPurchaseValue || 0) >= blueTickPoints;
        const memberCode = m.referralCode || m.sponsorCode || (m.phone ? `WOM${m.phone.slice(-5)}` : `WOM${m._id.toString().slice(-5).toUpperCase()}`);

        const pId = m.referredBy || m.sponsorId || (m as any).parentId;
        const pIdStr = pId ? pId.toString() : '';

        let cleanSponsorCode = (m.sponsorCode || '').trim();
        let cleanSponsorName = (m.sponsorName || '').trim();

        if (!cleanSponsorCode && pIdStr && parentCodeMap.has(pIdStr)) {
          const pInfo = parentCodeMap.get(pIdStr)!;
          cleanSponsorCode = pInfo.code;
          if (!cleanSponsorName && pInfo.name) cleanSponsorName = pInfo.name;
        }

        if (!cleanSponsorCode && index === 0) {
          cleanSponsorCode = cleanUserCode;
          cleanSponsorName = user.name;
        }

        cleanSponsorCode = cleanSponsorCode.replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM');

        return {
          id: m._id.toString(),
          name: m.fullNameAsPerAadhaar || m.name || 'WormUp Member',
          phone: m.phone ? `${m.phone.slice(0, 3)}****${m.phone.slice(-3)}` : undefined,
          memberCode,
          referralCode: memberCode,
          sponsorCode: cleanSponsorCode || 'N/A',
          sponsorName: cleanSponsorName || '',
          sponsorId: pIdStr,
          isActive,
          isIncomeEligible: isEligibleForIncome,
          registrationPincode: m.registrationPincode,
          monthlyPurchaseValue: Number((m.monthlyPurchaseValue || 0).toFixed(2)),
          vegetableGMV: veg,
          otherGMV: other,
          incomeEarned: mIncome,
        };
      });

      return {
        level: levelNum,
        memberCount,
        activeMemberCount,
        vegetableGMV,
        otherGMV,
        incomeEarned,
        members: detailedMembers,
      };
    });

    const vegetableIncome = Number((totalVegetableGMV * teamRates.vegRate).toFixed(2));
    const otherIncome = Number((totalOtherGMV * teamRates.otherRate).toFixed(2));
    const totalPotentialIncome = Number((vegetableIncome + otherIncome).toFixed(2));

    const personalPurchase = Number((user.monthlyPurchaseValue || 0).toFixed(2));
    const isPersonalActive = personalPurchase >= blueTickPoints;
    const isPersonalKyc = user.verificationStatus === 'VERIFIED' || user.customerKycStatus === 2 || user.aadhaarVerified;
    const direct5ActiveCount = levelBreakdown[0]?.activeMemberCount || 0;
    // Rule: Monthly Shopping Coin Level -> KYC: Yes | Active: Yes (Both required)
    const isEligible = isPersonalActive && isPersonalKyc;

    // Cache updated team size on user doc
    if (user.teamSize !== totalTeamSize || user.direct5ActiveCount !== direct5ActiveCount) {
      user.teamSize = totalTeamSize;
      user.direct5ActiveCount = direct5ActiveCount;
      await user.save();
    }

    const recentStatements = await this.teamIncomeModel
      .find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(6)
      .exec();

    const earnedIncome = isEligible ? totalPotentialIncome : 0;
    const lockedIncome = isEligible ? 0 : totalPotentialIncome;

    const totalsObj = {
      isEligible,
      teamLevelIncomeEnabled: teamRates.enabled,
      earnedIncome,
      lockedIncome,
      totalTeamSize,
      totalVegetableGMV: Number(totalVegetableGMV.toFixed(2)),
      totalOtherGMV: Number(totalOtherGMV.toFixed(2)),
      vegetableIncomeRate: `${teamRates.vegPercent}%`,
      vegetableIncome,
      otherIncomeRate: `${teamRates.otherPercent}%`,
      otherIncome,
      totalPotentialIncome,
    };

    return {
      personalStatus: {
        referralCode: cleanUserCode,
        sponsorCode: user.sponsorCode || 'WORMUP001',
        sponsorName: user.sponsorName || '',
        monthlyPurchaseValue: personalPurchase,
        personalPurchase,
        requiredPurchase: blueTickPoints,
        isPersonalActive,
        isPersonalKyc,
        kycVerified: isPersonalKyc,
        direct5ActiveCount,
        requiredDirectActive: blueTickCount,
        isEligible,
        isEligibleForTeamIncome: isEligible,
        totalTeamSize,
      },
      teamSummary: totalsObj,
      totals: totalsObj,
      levelBreakdown,
      recentStatements,
    };
  }

  // ── My Team / My Network (Level 1 to 7 Directory with Filter, Search, Sort & Breakdown) ──
  async getMyTeam(
    userId: string,
    options: {
      level?: string;
      search?: string;
      sortBy?: string;
      targetUserId?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    let rootUserId: Types.ObjectId;
    if (options.targetUserId && Types.ObjectId.isValid(options.targetUserId)) {
      rootUserId = new Types.ObjectId(options.targetUserId);
    } else if (Types.ObjectId.isValid(userId)) {
      rootUserId = new Types.ObjectId(userId);
    } else {
      const u = await this.userModel.findOne({
        $or: [{ phone: userId }, { referralCode: userId }],
      });
      if (!u) throw new NotFoundException('User not found');
      rootUserId = u._id;
    }

    const targetUser = await this.userModel
      .findById(rootUserId)
      .select('_id name fullNameAsPerAadhaar referralCode customerCode sponsorCode')
      .lean();
    if (!targetUser) throw new NotFoundException('User not found');

    // 60s in-memory TTL cache so level switches, searches, sorts & pagination respond in ~20ms
    const cacheKey = rootUserId.toString();
    const cached = this.myTeamCache.get(cacheKey);
    let downlineLevels: Array<UserDocument[]>;
    if (cached && cached.expiresAt > Date.now()) {
      downlineLevels = cached.levels;
    } else {
      // Display ALL downline levels in My Team / My Network (income/commission logic stays 7 levels)
      downlineLevels = await this.get7LevelDownline(rootUserId, 50);
      if (this.myTeamCache.size >= 50) {
        const firstKey = this.myTeamCache.keys().next().value;
        if (firstKey) this.myTeamCache.delete(firstKey);
      }
      this.myTeamCache.set(cacheKey, { levels: downlineLevels, expiresAt: Date.now() + 60_000 });
    }

    // Trim trailing empty levels beyond level 7
    const nonEmptyCount = downlineLevels.reduce((maxIdx, lvl, idx) => (lvl.length > 0 ? idx + 1 : maxIdx), 0);
    const totalLevelsToInclude = Math.max(7, nonEmptyCount);
    const visibleLevels = downlineLevels.slice(0, totalLevelsToInclude);

    // Calculate dynamic level counts for summary (l1, l2, ..., lN):
    const levelCounts: Record<string, number> = {
      all: visibleLevels.reduce((sum, lvl) => sum + lvl.length, 0),
    };
    visibleLevels.forEach((lvl, idx) => {
      levelCounts[`l${idx + 1}`] = lvl.length;
    });

    // Filter by selected level:
    let selectedMembers: Array<{ member: any; level: number }> = [];
    const levelFilter = options.level ? options.level.toLowerCase().trim() : 'all';

    if (levelFilter === 'all' || !levelFilter) {
      visibleLevels.forEach((lvl, idx) => {
        lvl.forEach((m) => selectedMembers.push({ member: m, level: idx + 1 }));
      });
    } else {
      const targetLvlNum = parseInt(levelFilter.replace('level', '').replace('l', '').trim(), 10);
      if (!isNaN(targetLvlNum) && targetLvlNum >= 1 && targetLvlNum <= visibleLevels.length) {
        (visibleLevels[targetLvlNum - 1] || []).forEach((m) => {
          selectedMembers.push({ member: m, level: targetLvlNum });
        });
      } else {
        visibleLevels.forEach((lvl, idx) => {
          lvl.forEach((m) => selectedMembers.push({ member: m, level: idx + 1 }));
        });
      }
    }

    // Filter by search query if present:
    if (options.search && options.search.trim().length > 0) {
      const q = options.search.trim().toLowerCase();
      selectedMembers = selectedMembers.filter(({ member }) => {
        const name = (member.fullNameAsPerAadhaar || member.fullName || member.name || '').toLowerCase();
        const code = (member.referralCode || (member as any).customerCode || '').toLowerCase();
        const phone = (member.phone || member.phoneNumber || '').toLowerCase();
        return name.includes(q) || code.includes(q) || phone.includes(q);
      });
    }

    // Sort: when viewing "all", group by level ascending first (L1 -> L2 -> L3...), then by selected sort
    const sortBy = options.sortBy || 'newest';
    const isAllTab = levelFilter === 'all' || !levelFilter;
    if (sortBy === 'highest_shopping') {
      selectedMembers.sort((a, b) => {
        if (isAllTab && a.level !== b.level) return a.level - b.level;
        return (b.member.monthlyPurchaseValue || 0) - (a.member.monthlyPurchaseValue || 0);
      });
    } else if (sortBy === 'oldest') {
      selectedMembers.sort((a, b) => {
        if (isAllTab && a.level !== b.level) return a.level - b.level;
        return new Date(a.member.createdAt || 0).getTime() - new Date(b.member.createdAt || 0).getTime();
      });
    } else {
      // newest
      selectedMembers.sort((a, b) => {
        if (isAllTab && a.level !== b.level) return a.level - b.level;
        return new Date(b.member.createdAt || 0).getTime() - new Date(a.member.createdAt || 0).getTime();
      });
    }

    const totalFiltered = selectedMembers.length;
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(options.limit) || 20));
    const startIndex = (page - 1) * limit;
    const paginated = selectedMembers.slice(startIndex, startIndex + limit);

    // Collect parent IDs to lookup sponsor referral codes if missing
    const parentIdsToLookup = new Set<string>();
    paginated.forEach(({ member }) => {
      const sId = (member.referredBy || member.sponsorId)?.toString();
      if (sId && !member.sponsorCode) {
        parentIdsToLookup.add(sId);
      }
    });

    const parentCodeMap = new Map<string, string>();
    if (parentIdsToLookup.size > 0) {
      try {
        const parents = await this.userModel.find({
          _id: { $in: Array.from(parentIdsToLookup).map((id) => new Types.ObjectId(id)) }
        }).select('_id referralCode customerCode').lean().exec();
        parents.forEach((p: any) => {
          const pCode = (p.referralCode || p.customerCode || '').replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM');
          if (pCode) parentCodeMap.set(p._id.toString(), pCode);
        });
      } catch (err) {
        // Safe fallback
      }
    }

    const platformSettings = await getPlatformSettings(this.userModel.db);
    const blueTickPoints = platformSettings.blueTickEligiblePoints;

    // Map output records:
    const users = paginated.map(({ member, level }) => {
      const cleanCode = (member.referralCode || (member as any).customerCode || `WOM${member._id.toString().slice(-6).toUpperCase()}`)
        .replace(/^WORMUP/i, 'WOMUP')
        .replace(/^WORM/i, 'WOM');

      const name = member.fullNameAsPerAadhaar || member.fullName || member.name || 'Womup Member';
      const isVerified = member.verificationStatus === 'VERIFIED' || member.customerKycStatus === 2 || !!member.aadhaarVerified;
      const totalShopping = Number((member.monthlyPurchaseValue || 0).toFixed(2));
      const isActive = totalShopping >= blueTickPoints || member.isActive === true;

      const sIdStr = (member.referredBy || member.sponsorId)?.toString();
      let cleanSponsorCode = (member.sponsorCode || '').trim();
      if (!cleanSponsorCode && sIdStr && parentCodeMap.has(sIdStr)) {
        cleanSponsorCode = parentCodeMap.get(sIdStr)!;
      }
      if (!cleanSponsorCode && level === 1 && targetUser.referralCode) {
        cleanSponsorCode = (targetUser.referralCode || '').replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM');
      }
      cleanSponsorCode = cleanSponsorCode.replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM');

      return {
        id: member._id.toString(),
        name,
        userCode: cleanCode,
        referralCode: cleanCode,
        sponsorCode: cleanSponsorCode,
        sponsorId: member.sponsorId ? member.sponsorId.toString() : '',
        phone: member.phone || member.phoneNumber || '',
        level,
        levelLabel: `Level ${level}`,
        totalShopping,
        monthlyVegetablePurchase: Number((member.monthlyVegetablePurchase || 0).toFixed(2)),
        monthlyOtherPurchase: Number((member.monthlyOtherPurchase || 0).toFixed(2)),
        status: isActive ? 'Active' : 'Inactive',
        isActive,
        isVerified,
        joinedAt: member.createdAt || new Date(),
        avatarInitial: (name.trim().charAt(0) || 'U').toUpperCase(),
      };
    });

    return {
      success: true,
      data: {
        targetUser: {
          id: targetUser._id.toString(),
          name: targetUser.fullNameAsPerAadhaar || (targetUser as any).fullName || targetUser.name || 'Womup Member',
          userCode: (targetUser.referralCode || (targetUser as any).customerCode || '').replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM'),
          sponsorCode: (targetUser.sponsorCode || '').replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM'),
        },
        users,
        totalUsers: totalFiltered,
        levelCounts,
        page,
        limit,
        totalPages: Math.ceil(totalFiltered / limit),
      },
    };
  }

  // ── Team Member Transactions & Order History ──
  async getTeamMemberTransactions(loggedInUserId: string, targetUserId: string) {
    if (!Types.ObjectId.isValid(targetUserId)) {
      throw new BadRequestException('Invalid user ID');
    }
    const member = await this.userModel.findById(targetUserId);
    if (!member) {
      throw new NotFoundException('Member not found');
    }

    const cleanCode = (member.referralCode || (member as any).customerCode || `WOM${member._id.toString().slice(-6).toUpperCase()}`)
      .replace(/^WORMUP/i, 'WOMUP')
      .replace(/^WORM/i, 'WOM');

    // 1. Income generated for logged in user by this member
    let userObjId: Types.ObjectId | null = null;
    if (Types.ObjectId.isValid(loggedInUserId)) {
      userObjId = new Types.ObjectId(loggedInUserId);
    } else {
      const u = await this.userModel.findOne({
        $or: [{ phone: loggedInUserId }, { referralCode: loggedInUserId }],
      });
      if (u) userObjId = u._id;
    }

    const incomeTxs = userObjId
      ? await this.incomeTxModel.find({
          userId: userObjId,
          sourceUserId: member._id,
        }).sort({ createdAt: -1 }).limit(30).lean()
      : [];

    // 2. Member's detailed orders: BOTH Home Delivery & Offline Store orders
    const homeOrders = await this.userModel.db.collection('orders').find({
      userId: member._id,
      status: { $nin: ['CANCELLED'] },
    }).sort({ createdAt: -1 }).limit(30).toArray();

    const offlineTxs = await this.userModel.db.collection('vendor_transactions').find({
      $or: [
        { customerId: member._id },
        ...((member.phone || (member as any).phoneNumber) ? [{ customerPhone: member.phone || (member as any).phoneNumber }] : []),
      ],
      status: { $in: ['SUCCESS', 'VERIFIED'] },
    }).sort({ createdAt: -1 }).limit(30).toArray();

    const shoppingOrders = [
      ...homeOrders.map((o: any) => ({
        id: o._id.toString(),
        orderType: 'HOME_DELIVERY',
        orderTypeLabel: 'Home Delivery 🚚',
        orderNumber: o.orderNumber || `#WUP-${o._id.toString().slice(-6)}`,
        storeName: 'WOMART Express (Home Delivery)',
        amount: Number((o.totalAmount || 0).toFixed(2)),
        pointsUsed: Number(o.coinsUsed ?? o.coinsDiscount ?? 0),
        status: o.status || 'DELIVERED',
        date: o.createdAt || new Date(),
      })),
      ...offlineTxs.map((v: any) => ({
        id: v._id.toString(),
        orderType: 'OFFLINE_STORE',
        orderTypeLabel: 'Offline Store 🏬',
        orderNumber: v.orderNumber || `#VTX-${v._id.toString().slice(-6)}`,
        storeName: v.vendorName || 'Offline Partner Store',
        amount: Number((v.billAmount || 0).toFixed(2)),
        pointsUsed: Number(v.coinsUsed || 0),
        status: v.status || 'SUCCESS',
        date: v.createdAt || new Date(),
      })),
    ];

    // Sort by date descending (newest first)
    shoppingOrders.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const totalShoppingFromOrders = shoppingOrders.reduce((sum, o) => sum + o.amount, 0);
    const totalPointsUsedByMember = shoppingOrders.reduce((sum, o) => sum + o.pointsUsed, 0);
    const totalIncomeFromMember = incomeTxs.reduce((sum, tx) => sum + (tx.amount || 0), 0);

    return {
      success: true,
      data: {
        member: {
          id: member._id.toString(),
          name: member.fullNameAsPerAadhaar || (member as any).fullName || member.name || 'Womup Member',
          userCode: cleanCode,
          phone: member.phone || (member as any).phoneNumber || '',
          totalShopping: Number((member.monthlyPurchaseValue || totalShoppingFromOrders || 0).toFixed(2)),
          totalPointsUsed: totalPointsUsedByMember,
          homeOrdersCount: homeOrders.length,
          offlineOrdersCount: offlineTxs.length,
          totalIncomeGenerated: Number(totalIncomeFromMember.toFixed(2)),
          isVerified: member.verificationStatus === 'VERIFIED' || member.customerKycStatus === 2 || !!member.aadhaarVerified,
          joinedAt: (member as any).createdAt || new Date(),
        },
        incomeTransactions: incomeTxs.map((t: any) => ({
          id: t._id.toString(),
          type: t.type,
          amount: t.amount,
          status: t.status,
          date: t.earnedAt || t.createdAt,
          description: t.description || `Income earned from ${member.name}`,
        })),
        shoppingOrders,
      },
    };
  }

  // ── Month-End Team Purchase Income Calculation Engine (Cron / Admin) ──
  async calculateMonthlyTeamPurchaseIncome(targetMonth?: string) {
    const now = new Date();
    const month = targetMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const platformSettings = await getPlatformSettings(this.userModel.db, true);
    const teamRates = getTeamIncomeRates(platformSettings);

    if (!teamRates.enabled) {
      console.log(`[TeamIncome] Skipping monthly 7-Level Team Income for ${month}: disabled in Admin Platform Settings.`);
      return {
        success: true,
        skipped: true,
        reason: '7-Level Team Income is disabled by Admin Platform Settings',
        month,
        processedUsersCount: 0,
        eligibleUsersCount: 0,
        totalIncomeDistributed: 0,
        results: [],
      };
    }

    const nextMidnight = this.getNextMidnight();

    // Query all users with at least 1 direct referral
    const candidates = await this.userModel.find({
      $or: [
        { directReferrals: { $exists: true, $not: { $size: 0 } } },
        { referredUsersCount: { $gt: 0 } },
      ],
      isActive: true,
    }).exec();

    const results: any[] = [];

    for (const user of candidates) {
      const dashboard = await this.getTeamDashboard(user._id.toString());
      const { personalStatus, teamSummary, levelBreakdown } = dashboard;

      const isEligible = personalStatus.isEligibleForTeamIncome && teamSummary.totalPotentialIncome > 0;
      const totalIncome = isEligible ? teamSummary.totalPotentialIncome : 0;

      // Upsert TeamPurchaseIncome record
      const record = await this.teamIncomeModel.findOneAndUpdate(
        { userId: user._id, month },
        {
          userId: user._id,
          month,
          teamSize: teamSummary.totalTeamSize,
          personalPurchaseValue: personalStatus.monthlyPurchaseValue,
          direct5ActiveCount: personalStatus.direct5ActiveCount,
          isEligible,
          vegetablePurchaseValue: teamSummary.totalVegetableGMV,
          otherPurchaseValue: teamSummary.totalOtherGMV,
          vegetableIncome: isEligible ? teamSummary.vegetableIncome : 0,
          otherIncome: isEligible ? teamSummary.otherIncome : 0,
          totalIncome,
          levelBreakdown,
          status: isEligible ? 'PENDING' : 'LAPSED',
          calculatedAt: new Date(),
          availableFrom: nextMidnight,
        },
        { upsert: true, new: true },
      );

      // If eligible and has income, credit to pendingIncome with 24-hr lock (idempotent per month)
      if (isEligible && totalIncome > 0) {
        const existingTx = await this.incomeTxModel.findOne({
          userId: user._id,
          type: 'TEAM_PURCHASE',
          description: { $regex: `for ${month}` },
        });

        if (existingTx) {
          console.log(`[TeamIncome] Skipping user ${user._id} (${user.name}): Already settled for ${month}.`);
        } else {
          user.pendingIncome = Number(((user.pendingIncome || 0) + totalIncome).toFixed(2));
          user.lastIncomeCreditedAt = new Date();
          await user.save();

          await this.incomeTxModel.create({
            userId: user._id,
            type: 'TEAM_PURCHASE',
            amount: totalIncome,
            earnedAt: new Date(),
            availableFrom: nextMidnight,
            isUsable: false,
            status: 'PENDING',
            description: `Team Purchase Income for ${month} (Veg ${teamRates.vegPercent}%: ₹${teamSummary.vegetableIncome}, Other ${teamRates.otherPercent}%: ₹${teamSummary.otherIncome})`,
          });

          this.trackingGateway.emitWalletUpdated(user._id.toString(), {
            pendingIncome: user.pendingIncome,
            availableIncome: user.availableIncome,
            walletBalance: user.walletBalance,
          });
        }
      }

      results.push({
        userId: user._id.toString(),
        name: user.name,
        isEligible,
        totalIncome,
      });
    }

    return {
      success: true,
      month,
      processedUsersCount: results.length,
      eligibleUsersCount: results.filter((r) => r.isEligible).length,
      totalIncomeDistributed: Number(results.reduce((s, r) => s + r.totalIncome, 0).toFixed(2)),
      results,
    };
  }

  // ── Admin Customer & KYC Management Methods ──
  async adminGetCustomers(query?: { search?: string; kycStatus?: number; isBlocked?: number; startDate?: string; endDate?: string; page?: number; limit?: number }) {
    const filter: any = {
      isDeleted: { $ne: true },
      role: { $nin: ['DELIVERY_PARTNER', 'delivery_partner', 'ADMIN', 'admin'] },
    };
    if (query?.startDate || query?.endDate) {
      filter.createdAt = {};
      if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }
    if (query?.search) {
      const regex = new RegExp(query.search, 'i');
      filter.$or = [
        { name: regex },
        { phone: regex },
        { email: regex },
        { referralCode: regex },
        { customerCode: regex },
        { customerCodeNumber: regex },
        { aadhaarNumber: regex },
      ];
    }
    if (query?.kycStatus !== undefined && !isNaN(query.kycStatus)) {
      filter.customerKycStatus = Number(query.kycStatus);
    }
    if (query?.isBlocked !== undefined && !isNaN(query.isBlocked)) {
      filter.isBlocked = Number(query.isBlocked);
    }

    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query?.limit || 20)));
    const skip = (page - 1) * limit;

    const [customers, total] = await Promise.all([
      this.userModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    return {
      success: true,
      data: customers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async adminGetCustomerById(id: string): Promise<any> {
    const customer: any = await this.userModel.findById(id).lean().exec();
    if (!customer) throw new NotFoundException('Customer not found');

    // Get sponsor info
    let sponsor = null;
    if (customer.sponsorId) {
      sponsor = await this.userModel.findById(customer.sponsorId).select('name phone referralCode customerCode').lean().exec();
    }

    // Get downline counts
    const platformSettings = await getPlatformSettings(this.userModel.db);
    const blueTickPoints = platformSettings.blueTickEligiblePoints;
    const downlineLevels = await this.get7LevelDownline(customer._id);
    const teamSize = downlineLevels.reduce((acc, lvl) => acc + lvl.length, 0);

    // Compute strict level-wise App Download Direct Income (Level 1 / Level 2 / Level 3)
    const appDownloadTxs = await this.incomeTxModel
      .find({ userId: customer._id, type: 'APP_DOWNLOAD' })
      .select('amount description level')
      .lean()
      .exec();

    let level1DirectIncome = 0;
    let level2DirectIncome = 0;
    let level3DirectIncome = 0;
    for (const tx of appDownloadTxs as any[]) {
      const amt = Number(tx.amount) || 0;
      const desc = String(tx.description || '');
      const lvl = Number(tx.level) || (desc.includes('Level 1') ? 1 : desc.includes('Level 2') ? 2 : desc.includes('Level 3') ? 3 : 0);
      if (lvl === 1) level1DirectIncome += amt;
      else if (lvl === 2) level2DirectIncome += amt;
      else if (lvl === 3) level3DirectIncome += amt;
    }

    return {
      success: true,
      data: {
        ...customer,
        sponsor,
        levelWiseDirectIncome: {
          level1: Number(level1DirectIncome.toFixed(2)),
          level2: Number(level2DirectIncome.toFixed(2)),
          level3: Number(level3DirectIncome.toFixed(2)),
          total: Number((level1DirectIncome + level2DirectIncome + level3DirectIncome).toFixed(2)),
        },
        downlineSummary: {
          totalTeamSize: teamSize,
          level1Count: downlineLevels[0]?.length || 0,
          level2Count: downlineLevels[1]?.length || 0,
          level3Count: downlineLevels[2]?.length || 0,
          level4Count: downlineLevels[3]?.length || 0,
          level5Count: downlineLevels[4]?.length || 0,
          level6Count: downlineLevels[5]?.length || 0,
          level7Count: downlineLevels[6]?.length || 0,
        },
      },
    };
  }

  async distributeKycRewards(user: any) {
    const platformSettings = await getPlatformSettings(this.userModel.db);
    const inrMap = new Map(extractSortedLevels(platformSettings.inrLevelIncome).map((t) => [t.level, t.value]));
    const regMap = new Map(extractSortedLevels(platformSettings.registrationLevels).map((t) => [t.level, t.value]));
    const maxLevel = Math.max(0, ...inrMap.keys(), ...regMap.keys());
    const TIERS = Array.from({ length: maxLevel }, (_, idx) => {
      const level = idx + 1;
      return {
        level,
        appIncome: inrMap.get(level) ?? 0,
        coinIncome: regMap.get(level) ?? 0,
      };
    });

    let currentSponsorId: Types.ObjectId | undefined = user.referredBy || (user.isCompanySponsored ? undefined : user.sponsorId);

    for (const tier of TIERS) {
      if (!currentSponsorId) break;

      const sponsor = await this.userModel.findById(currentSponsorId);
      if (!sponsor || sponsor.isCompanyAccount) break;

      // Business Rule: ONLY VERIFIED members receive App Download Income & Coin Income
      // Rule: App Download ₹20 -> KYC: Yes | Active: No (Sponsor must have KYC approved, Active not required)
      const isVerifiedSponsor = sponsor.verificationStatus === 'VERIFIED' || sponsor.customerKycStatus === 2 || sponsor.aadhaarVerified;

      if (isVerifiedSponsor) {
        // 1. App Download Cash Income (₹20, ₹10, ₹5)
        // Rule: ONLY new registrations in eligible pincodes generate INR referral income (skip existing/migrated registrations)
        const isExistingMigratedRegistration = Boolean(
          user.isMigrated || user.legacyCustomerId || user.legacyPasswordHash
        );
        if (platformSettings.inrLevelIncomeEnabled && tier.appIncome > 0 && user.isIncomeEligible && !isExistingMigratedRegistration) {
          // Idempotency: avoid duplicate rewards for the same user & sponsor
          const existingTx = await this.incomeTxModel.findOne({
            userId: sponsor._id,
            type: 'APP_DOWNLOAD',
            sourceUserId: user._id,
          });

          if (!existingTx) {
            // Queued for Daily 12:00 AM IST Midnight distribution
            await this.incomeTxModel.create({
              userId: sponsor._id,
              type: 'APP_DOWNLOAD',
              amount: tier.appIncome,
              coinsReward: 0,
              sourceUserId: user._id,
              sourceVerificationStatus: 'VERIFIED',
              earnedAt: new Date(),
              availableFrom: new Date(),
              status: 'PENDING',
              isUsable: false,
              description: `Level ${tier.level} App Download (₹${tier.appIncome}) from verified referral: ${user.fullNameAsPerAadhaar || user.name}`,
            });

            sponsor.pendingIncome = Number(((sponsor.pendingIncome || 0) + tier.appIncome).toFixed(2));
            sponsor.appDownloadIncome = Number(((sponsor.appDownloadIncome || 0) + tier.appIncome).toFixed(2));
            if (tier.level === 1) {
              sponsor.verifiedReferralsCount = (sponsor.verifiedReferralsCount || 0) + 1;
            }
          } else {
            this.logger.log(`[MLM KYC] App Download reward already credited to sponsor ${sponsor._id} for referral ${user._id}`);
          }
        } else {
          this.logger.log(`[MLM KYC] User ${user.name} (${user._id}) is in non-eligible pincode (${user.registrationPincode}). Skipping App Download Rs reward.`);
        }

        // 2. Shopping Coins Income (Instant Reward)
        // Rule: Shopping Coins do NOT require pincode eligibility.
        // Check if already credited at registration time:
        const existingCoinTx = await this.coinTxModel.findOne({
          userId: sponsor._id,
          referenceId: user._id.toString(),
          referenceType: { $in: ['REFERRAL', 'REFERRAL_REWARD'] },
        });

        if (!existingCoinTx && platformSettings.registrationCoinsEnabled && tier.coinIncome > 0) {
          const coinBefore = sponsor.shoppingCoins || 0;
          sponsor.shoppingCoins = coinBefore + tier.coinIncome;

          await this.coinTxModel.create({
            userId: sponsor._id,
            type: 'EARN',
            coins: tier.coinIncome,
            balanceBefore: coinBefore,
            balanceAfter: sponsor.shoppingCoins,
            referenceType: 'REFERRAL_REWARD',
            referenceId: user._id.toString(),
            status: 'COMPLETED',
            description: `Level ${tier.level} Referral Shopping Coins (${tier.coinIncome} SC) from referral: ${user.fullNameAsPerAadhaar || user.name}`,
          });
        }

        await sponsor.save();

        this.trackingGateway.emitWalletUpdated(sponsor._id.toString(), {
          pendingIncome: sponsor.pendingIncome,
          availableIncome: sponsor.availableIncome,
          appDownloadIncome: sponsor.appDownloadIncome,
          shoppingCoins: sponsor.shoppingCoins,
          verifiedReferralsCount: sponsor.verifiedReferralsCount,
        });
      }

      currentSponsorId = sponsor.referredBy || (sponsor.isCompanySponsored ? undefined : sponsor.sponsorId);
    }
  }

  async adminGetPendingCustomerKyc(filter?: { page?: number; limit?: number; search?: string }): Promise<any> {
    const query: any = {
      $or: [
        { customerKycStatus: 1 },
        { customerIsVerify: 2 },
        { verificationStatus: 'NON_VERIFIED' },
      ],
    };

    if (filter?.search) {
      query.$and = [
        {
          $or: [
            { name: { $regex: filter.search, $options: 'i' } },
            { customer_first_name: { $regex: filter.search, $options: 'i' } },
            { customer_surname: { $regex: filter.search, $options: 'i' } },
            { phone: { $regex: filter.search, $options: 'i' } },
            { referralCode: { $regex: filter.search, $options: 'i' } },
            { customer_code: { $regex: filter.search, $options: 'i' } },
          ],
        },
      ];
    }

    const page = filter?.page || 1;
    const limit = filter?.limit || 20;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.userModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      this.userModel.countDocuments(query),
    ]);

    return {
      success: true,
      data: items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async adminGetCustomerKycReview(id: string): Promise<any> {
    const customer = (await this.userModel.findById(id).lean()) as any;
    if (!customer) throw new NotFoundException('Customer not found');

    let sponsor: any = null;
    const sponsorRef = customer.referredBy || customer.sponsorId;
    if (sponsorRef) {
      sponsor = await this.userModel.findById(sponsorRef, 'name customer_first_name customer_surname phone referralCode sponsorCode customer_code').lean();
    }

    const rawAadhaar = customer.aadhaarNumber || customer.customer_aadhar_no || '';
    const maskedAadhaar = rawAadhaar.length >= 4 
      ? `XXXX XXXX ${rawAadhaar.slice(-4)}` 
      : (rawAadhaar ? 'XXXX XXXX XXXX' : 'Not Provided');

    const rawPan = (customer.panNumber || customer.customer_pan_no || '').trim().toUpperCase();
    const maskedPan = rawPan.length >= 4
      ? `${rawPan.slice(0, 2)}XXXXX${rawPan.slice(-3)}`
      : (rawPan ? 'XXXXXXXXXX' : 'Not Provided');

    const rawBankAcc = customer.accountNumber || customer.bankAccountNo || customer.account_number || '';
    const maskedAccount = rawBankAcc.length >= 4
      ? `XXXX XXXX ${rawBankAcc.slice(-4)}`
      : (rawBankAcc ? 'XXXX XXXX' : 'Not Provided');

    // sanitizePublicDocUrl used from file scope

    return {
      success: true,
      data: {
        ...customer,
        rawAadhaarNumber: rawAadhaar,
        rawPanNumber: rawPan,
        maskedPan,
        rawAccountNumber: rawBankAcc,
        maskedAadhaar,
        maskedAccount,
        sponsor,
        hasTransactionPin: Boolean(customer.transactionPinHash),
        transactionPin: this.decryptTransactionPin(customer.transactionPinEncrypted),
        pinUpdatedAt: customer.pinUpdatedAt || null,
        documents: {
          frontImage: sanitizePublicDocUrl(customer.customer_image_aadhar_front || customer.aadharFrontImage || ''),
          backImage: sanitizePublicDocUrl(customer.customer_image_aadhar_back || customer.aadharBackImage || ''),
          panImage: sanitizePublicDocUrl(customer.customer_image_pan || customer.panCardImage || ''),
        },
      },
    };
  }

  async adminAuditRevealSensitive(
    customerId: string,
    payload: { field: string; adminId?: string; adminEmail?: string; purpose?: string },
    user?: any,
  ): Promise<any> {
    const adminIdentifier = payload.adminEmail || payload.adminId || user?.email || user?.id || 'admin';
    const field = payload.field || 'unknown_field';
    const purpose = payload.purpose || 'KYC Verification Review';
    const timestamp = new Date().toISOString();

    this.logger.log(
      `🔒 [KYC AUDIT] Admin '${adminIdentifier}' revealed sensitive '${field}' for Customer '${customerId}' at ${timestamp}. Purpose: ${purpose}`,
    );

    return {
      success: true,
      message: `Reveal of ${field} logged successfully for audit`,
      timestamp,
    };
  }

  async adminApproveCustomerKyc(id: string) {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    const wasAlreadyVerified = customer.customerKycStatus === 2 && customer.aadhaarVerified;
    const hasExistingReward = await this.incomeTxModel.exists({
      sourceUserId: customer._id,
      type: 'APP_DOWNLOAD',
    });

    customer.customerKycStatus = 2; // Confirmed
    customer.customerIsVerify = 1; // Yes
    customer.aadhaarVerified = true;
    customer.verificationStatus = 'VERIFIED';
    customer.kycStatus = 'Verified';
    customer.kycRejectReason = '';
    customer.verifiedAt = new Date();
    await customer.save();

    if (!wasAlreadyVerified || !hasExistingReward) {
      await this.distributeKycRewards(customer);
    }

    this.trackingGateway.emitWalletUpdated(customer._id.toString(), {
      verificationStatus: 'VERIFIED',
      aadhaarVerified: true,
      customerKycStatus: 2,
      customerIsVerify: 1,
    });

    this.trackingGateway.emitCustomerKycApproved(customer._id.toString(), {
      message: 'KYC approved! Income features unlocked.',
      customerKycStatus: 2,
      customerIsVerify: 1,
      verifiedAt: customer.verifiedAt,
    });

    return {
      success: true,
      message: 'Customer KYC approved successfully, verification unlocked, and sponsor rewards credited',
      data: customer,
    };
  }

  async adminRejectCustomerKyc(id: string, reason?: string) {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    customer.customerKycStatus = 3; // Rejected
    customer.customerIsVerify = 2; // No
    customer.aadhaarVerified = false;
    customer.verificationStatus = 'NON_VERIFIED';
    customer.kycStatus = 'Rejected';
    customer.kycRejectReason = reason || 'Aadhaar image not clear';
    await customer.save();

    this.trackingGateway.emitWalletUpdated(customer._id.toString(), {
      verificationStatus: 'NON_VERIFIED',
      aadhaarVerified: false,
      customerKycStatus: 3,
      customerIsVerify: 2,
    });

    this.trackingGateway.emitKycRejected('user', customer._id.toString(), {
      reason: customer.kycRejectReason,
      customerKycStatus: 3,
      message: `KYC rejected: ${customer.kycRejectReason}`,
    });

    return {
      success: true,
      message: `Customer KYC rejected: ${customer.kycRejectReason}`,
      data: customer,
    };
  }

  async adminBlockCustomer(id: string, isBlocked: number, reason?: string) {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    customer.isBlocked = Number(isBlocked);
    if (reason) customer.blockReason = reason;
    await customer.save();

    return {
      success: true,
      message: `Customer ${isBlocked ? 'Blocked' : 'Unblocked'} successfully`,
      isBlocked: customer.isBlocked,
    };
  }

  async adminSuspendCustomer(id: string, isSuspended: number) {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    customer.isSuspended = Number(isSuspended);
    await customer.save();

    return {
      success: true,
      message: `Customer ${isSuspended ? 'Suspended' : 'Unsuspended'} successfully`,
      isSuspended: customer.isSuspended,
    };
  }

  async adminUpdateCustomerPaymentStatus(id: string, status: number) {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    customer.customerPaymentStatus = Number(status);
    await customer.save();

    return {
      success: true,
      message: `Customer payment status set to ${status === 1 ? 'Enabled' : 'Disabled'}`,
      customerPaymentStatus: customer.customerPaymentStatus,
    };
  }

  async adminCreditCustomerCoins(id: string, coins?: number) {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    const settings = await getPlatformSettings(this.userModel.db);
    const creditAmount = coins !== undefined ? coins : settings.monthlyCustomerPoints;

    customer.shoppingCoins = (customer.shoppingCoins || 0) + creditAmount;
    customer.lastMonthlyCoinCredit = new Date();
    customer.monthlyCreditStatus = 1;
    await customer.save();

    return {
      success: true,
      message: `Credited ${creditAmount} Shopping Coins to ${customer.name}`,
      shoppingCoins: customer.shoppingCoins,
    };
  }

  async adminGetSponsorTree(id: string) {
    const customer = await this.userModel.findById(id).lean().exec();
    if (!customer) throw new NotFoundException('Customer not found');

    const platformSettings = await getPlatformSettings(this.userModel.db);
    const blueTickPoints = platformSettings.blueTickEligiblePoints;
    const downlineLevels = await this.get7LevelDownline(customer._id);
    const parentCodeMap = await this.resolveSponsorCodeMap(customer, downlineLevels);
    const cleanCustomerCode = (customer.referralCode || (customer as any).customerCode || 'WOMADMIN')
      .replace(/^WORMUP/i, 'WOMUP')
      .replace(/^WORM/i, 'WOM');

    return {
      success: true,
      customer: {
        id: customer._id,
        name: customer.name,
        referralCode: cleanCustomerCode,
        sponsorCode: customer.sponsorCode,
        sponsorName: customer.sponsorName,
      },
      levels: downlineLevels.map((lvl, idx) => ({
        level: idx + 1,
        count: lvl.length,
        members: lvl.map((m) => {
          let cleanSponsorCode = (m.sponsorCode || '').trim();
          let cleanSponsorName = (m.sponsorName || '').trim();

          const pId = m.referredBy || m.sponsorId || (m as any).parentId;
          const pIdStr = pId ? pId.toString() : '';

          if (!cleanSponsorCode && pIdStr && parentCodeMap.has(pIdStr)) {
            const pInfo = parentCodeMap.get(pIdStr)!;
            cleanSponsorCode = pInfo.code;
            if (!cleanSponsorName && pInfo.name) {
              cleanSponsorName = pInfo.name;
            }
          }

          if (!cleanSponsorCode && idx === 0) {
            cleanSponsorCode = cleanCustomerCode;
            cleanSponsorName = customer.name;
          }

          cleanSponsorCode = cleanSponsorCode.replace(/^WORMUP/i, 'WOMUP').replace(/^WORM/i, 'WOM');

          const cleanMemberCode = (m.referralCode || (m as any).customerCode || `WOM${m._id.toString().slice(-6).toUpperCase()}`)
            .replace(/^WORMUP/i, 'WOMUP')
            .replace(/^WORM/i, 'WOM');

          return {
            id: m._id,
            name: m.name,
            phone: m.phone,
            referralCode: cleanMemberCode,
            memberCode: cleanMemberCode,
            sponsorCode: cleanSponsorCode || 'N/A',
            sponsorName: cleanSponsorName || '',
            sponsorId: pIdStr,
            monthlyPurchaseValue: m.monthlyPurchaseValue || 0,
            isActiveMember: (m.monthlyPurchaseValue || 0) >= blueTickPoints,
            verificationStatus: m.verificationStatus,
          };
        }),
      })),
    };
  }

  async adminGetCustomerKyc(id: string): Promise<any> {
    const customer = (await this.userModel.findById(id).lean()) as any;
    if (!customer) throw new NotFoundException('Customer not found');

    const rawAadhaar = customer.aadhaarNumber || customer.customer_aadhar_no || '';
    const maskedAadhaar = rawAadhaar.length >= 4
      ? `XXXX XXXX ${rawAadhaar.slice(-4)}`
      : (rawAadhaar ? 'XXXX XXXX XXXX' : 'XXXX XXXX 1234');

    const rawBankAcc = customer.accountNumber || customer.bankAccountNo || '';
    const maskedAccount = rawBankAcc.length >= 4
      ? `XXXX ${rawBankAcc.slice(-4)}`
      : (rawBankAcc ? 'XXXX XXXX' : 'XXXX 9182');

    const kycStatusNum = customer.customerKycStatus ?? (
      customer.verificationStatus === 'VERIFIED' ? 2 : customer.verificationStatus === 'PENDING' ? 1 : customer.verificationStatus === 'REJECTED' ? 3 : 0
    );
    const statusLabel = kycStatusNum === 2 ? 'Verified' : kycStatusNum === 3 ? 'Rejected' : kycStatusNum === 1 ? 'Under Review' : 'Pending KYC';

    const aadhaarFrontUrl = sanitizePublicDocUrl(customer.customer_image_aadhar_front || customer.aadharFrontImage || '');
    const aadhaarBackUrl = sanitizePublicDocUrl(customer.customer_image_aadhar_back || customer.aadharBackImage || '');

    return {
      success: true,
      data: {
        kycStatus: kycStatusNum,
        statusLabel,
        submittedAt: customer.updatedAt || customer.createdAt || new Date().toISOString(),
        aadhaarNumber: maskedAadhaar,
        rawAadhaarNumber: rawAadhaar,
        aadhaarFrontUrl,
        aadhaarBackUrl,
        bankDetails: {
          bankName: customer.bankName || '',
          branchName: customer.branchName || '',
          accountHolderName: customer.accountHolderName || customer.name || '',
          accountNumber: maskedAccount,
          rawAccountNumber: rawBankAcc,
          ifscCode: customer.ifscCode || '',
          upiId: customer.upiId || '',
        },
        personalInfo: {
          firstName: customer.firstName || (customer.name ? customer.name.split(' ')[0] : ''),
          surname: customer.surname || (customer.name ? customer.name.split(' ').slice(1).join(' ') : ''),
          fatherHusbandName: customer.fatherHusbandName || '',
          gender: customer.gender || 'Not Specified',
          birthdate: customer.birthDate || customer.birthday || '',
        },
        address: customer.address || '',
        landmark: customer.landmark || '',
        village: customer.village || '',
        pincode: customer.customerPincode || customer.registrationPincode || '',
        adminNotes: customer.adminNotes || '',
        kycRejectReason: customer.kycRejectReason || '',
      },
    };
  }

  async adminUpdateCustomer(id: string, updateDto: any): Promise<any> {
    const customer = await this.userModel.findById(id);
    if (!customer) throw new NotFoundException('Customer not found');

    if (updateDto.firstName !== undefined) customer.firstName = updateDto.firstName;
    if (updateDto.surname !== undefined) customer.surname = updateDto.surname;
    if (updateDto.fatherHusbandName !== undefined) customer.fatherHusbandName = updateDto.fatherHusbandName;
    if (updateDto.gender !== undefined) customer.gender = updateDto.gender;
    if (updateDto.birthdate !== undefined || updateDto.birthDate !== undefined) {
      customer.birthDate = updateDto.birthdate || updateDto.birthDate;
    }

    if (customer.firstName || customer.surname) {
      customer.name = `${customer.firstName || ''} ${customer.surname || ''}`.trim() || customer.name;
    } else if (updateDto.name) {
      customer.name = updateDto.name;
    }

    if (updateDto.mobile !== undefined || updateDto.phone !== undefined) {
      customer.phone = updateDto.mobile || updateDto.phone;
    }
    if (updateDto.email !== undefined) customer.email = updateDto.email;

    if (updateDto.address !== undefined) customer.address = updateDto.address;
    if (updateDto.landmark !== undefined) customer.landmark = updateDto.landmark;
    if (updateDto.village !== undefined) customer.village = updateDto.village;
    if (updateDto.areaZone !== undefined || updateDto.zoneName !== undefined) {
      customer.preferredCityName = updateDto.areaZone || updateDto.zoneName;
    }
    if (updateDto.pincode !== undefined || updateDto.customerPincode !== undefined) {
      const newPin = String(updateDto.pincode || updateDto.customerPincode || '').trim();
      customer.customerPincode = newPin;
      customer.registrationPincode = newPin;
      customer.isIncomeEligible = await this.evaluatePincodeEligibility(newPin);
    }

    // Bank Details
    if (updateDto.bankName !== undefined) customer.bankName = updateDto.bankName;
    if (updateDto.branchName !== undefined) customer.branchName = updateDto.branchName;
    if (updateDto.accountHolderName !== undefined) customer.accountHolderName = updateDto.accountHolderName;
    if (updateDto.accountNumber !== undefined) customer.accountNumber = updateDto.accountNumber;
    if (updateDto.ifscCode !== undefined) customer.ifscCode = updateDto.ifscCode;
    if (updateDto.upiId !== undefined) customer.upiId = updateDto.upiId;

    // Status Controls
    if (updateDto.kycStatus !== undefined) {
      const statusNum = Number(updateDto.kycStatus);
      customer.customerKycStatus = statusNum;
      if (statusNum === 2) {
        customer.customerIsVerify = 1;
        customer.aadhaarVerified = true;
        customer.verificationStatus = 'VERIFIED';
      } else if (statusNum === 3) {
        customer.customerIsVerify = 2;
        customer.aadhaarVerified = false;
        customer.verificationStatus = 'NON_VERIFIED';
      } else {
        customer.customerIsVerify = 2;
        customer.verificationStatus = 'NON_VERIFIED';
      }
    }

    if (updateDto.paymentStatus !== undefined) {
      customer.customerPaymentStatus = Number(updateDto.paymentStatus);
    }
    if (updateDto.isBlocked !== undefined) {
      customer.isBlocked = Number(updateDto.isBlocked);
      customer.isActive = customer.isBlocked === 0;
    }
    if (updateDto.isSuspended !== undefined) {
      customer.isSuspended = Number(updateDto.isSuspended);
    }
    if (updateDto.adminNotes !== undefined) {
      customer.adminNotes = updateDto.adminNotes;
    }

    // Admin Sponsor ID Reassignment (updates sponsorId, referredBy, sponsorCode, sponsorName in sync)
    const rawNewSponsor = String(updateDto.sponsorCode || updateDto.newSponsorCode || '').trim().toUpperCase();
    const currentSponsorCode = String(customer.sponsorCode || '').trim().toUpperCase();
    if (rawNewSponsor && rawNewSponsor !== currentSponsorCode) {
      if (
        rawNewSponsor === String(customer.referralCode || '').trim().toUpperCase() ||
        rawNewSponsor === String((customer as any).customerCode || '').trim().toUpperCase()
      ) {
        throw new BadRequestException('A user cannot be their own sponsor');
      }

      const newSponsor = await this.userModel
        .findOne({
          $or: [
            { referralCode: rawNewSponsor },
            { customerCode: rawNewSponsor },
          ],
        })
        .select('_id name firstName referralCode customerCode')
        .lean() as any;

      if (!newSponsor) {
        throw new BadRequestException(`Sponsor ID "${rawNewSponsor}" not found in database`);
      }

      if (String(newSponsor._id) === String(customer._id)) {
        throw new BadRequestException('A user cannot be their own sponsor');
      }

      customer.sponsorId = newSponsor._id;
      customer.referredBy = newSponsor._id;
      customer.sponsorCode = newSponsor.referralCode || newSponsor.customerCode || rawNewSponsor;
      customer.sponsorName = newSponsor.name || newSponsor.firstName || '';

      // Clear team cache so old & new sponsor trees update immediately
      if ((this as any).myTeamCache?.clear) {
        (this as any).myTeamCache.clear();
      }
      this.logger.log(
        `[ADMIN SPONSOR CHANGE] User ${customer.referralCode} moved from sponsor "${currentSponsorCode || 'NONE'}" -> "${customer.sponsorCode}" (${customer.sponsorName})`,
      );
    }

    await customer.save();

    this.trackingGateway.emitWalletUpdated(customer._id.toString(), {
      verificationStatus: customer.verificationStatus,
      customerKycStatus: customer.customerKycStatus,
      customerPaymentStatus: customer.customerPaymentStatus,
      isBlocked: customer.isBlocked,
      isSuspended: customer.isSuspended,
    });

    return {
      success: true,
      message: 'Customer profile updated successfully',
      data: customer,
    };
  }

  /**
   * Admin: Delete customer permanently
   */
  async adminDeleteCustomer(id: string, phone?: string, adminName?: string): Promise<any> {
    let userObjId: Types.ObjectId | null = null;
    if (Types.ObjectId.isValid(id) && /^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        userObjId = new Types.ObjectId(id);
      } catch (_) {}
    }

    const filterOr: any[] = [];
    if (userObjId) {
      filterOr.push({ _id: userObjId });
    }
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

    const user = await this.userModel.findOne({ $or: filterOr });
    const resolvedId = user?._id || userObjId;
    const resolvedStr = user?._id ? user._id.toString() : id;

    let clawbackSummary = null;
    if (user) {
      clawbackSummary = await reverseReferralBonusesForDeletedUser(
        this.userModel.db,
        user,
        this.trackingGateway,
        adminName,
      );
    }

    await this.userModel.deleteMany({ $or: filterOr });
    this.myTeamCache.clear();

    try {
      this.trackingGateway?.server?.emit('customer_deleted', { id, userId: resolvedStr });
    } catch (_) {}

    return {
      success: true,
      message: 'Customer deleted successfully',
      clawback: clawbackSummary,
    };
  }

  /**
   * Submit Customer KYC (Aadhaar & Bank Details)
   */
  async submitCustomerKyc(userId: string, payload: any) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const aadharNum =
      payload.aadhaarNumber ||
      payload.aadharNumber ||
      payload.customer_aadhar_no ||
      user.aadhaarNumber ||
      (user as any).aadharNumber;
    if (aadharNum) {
      const cleanAadhaar = String(aadharNum).replace(/\D/g, '');
      if (cleanAadhaar.length === 12) {
        await assertCrossRoleIdentityUniqueness({
          targetRole: 'Customer',
          aadhaarNumber: cleanAadhaar,
          excludeUserId: user._id,
          userModel: this.userModel,
          partnerModel: this.partnerModel,
          vendorModel: this.vendorModel,
        });
      }
      user.aadhaarNumber = aadharNum;
      (user as any).aadharNumber = aadharNum;
      (user as any).customer_aadhar_no = aadharNum;
    }

    const frontImg =
      payload.aadharFront ||
      payload.aadhaarFront ||
      payload.aadhaarFrontUrl ||
      payload.aadharFrontUrl ||
      payload.aadhaarFrontImage ||
      payload.aadharFrontImage ||
      payload.customer_image_aadhar_front ||
      user.aadharFrontImage ||
      user.customer_image_aadhar_front;
    if (frontImg) {
      const cleanFront = sanitizePublicDocUrl(frontImg);
      user.aadharFrontImage = cleanFront;
      user.customer_image_aadhar_front = cleanFront;
    }

    const backImg =
      payload.aadharBack ||
      payload.aadhaarBack ||
      payload.aadhaarBackUrl ||
      payload.aadharBackUrl ||
      payload.aadhaarBackImage ||
      payload.aadharBackImage ||
      payload.customer_image_aadhar_back ||
      user.aadharBackImage ||
      user.customer_image_aadhar_back;
    if (backImg) {
      const cleanBack = sanitizePublicDocUrl(backImg);
      user.aadharBackImage = cleanBack;
      user.customer_image_aadhar_back = cleanBack;
    }

    const panNum = (
      payload.panNumber ||
      payload.panCardNumber ||
      payload.customer_pan_no ||
      user.panNumber ||
      ''
    )
      .toString()
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '');
    if (panNum) {
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNum)) {
        throw new BadRequestException('Please provide a valid 10-character PAN number (e.g. ABCDE1234F)');
      }
      user.panNumber = panNum;
      (user as any).customer_pan_no = panNum;
    }

    const panImg =
      payload.panCardImage ||
      payload.panImage ||
      payload.panCardUrl ||
      payload.customer_image_pan ||
      user.panCardImage ||
      user.customer_image_pan;
    if (panImg) {
      const cleanPan = sanitizePublicDocUrl(panImg);
      user.panCardImage = cleanPan;
      user.customer_image_pan = cleanPan;
    }

    if (payload.fullNameAsPerAadhaar) {
      user.fullNameAsPerAadhaar = payload.fullNameAsPerAadhaar.trim();
    }

    if (payload.bankName) user.bankName = payload.bankName;
    if (payload.branchName) user.branchName = payload.branchName;
    if (payload.accountHolderName) user.accountHolderName = payload.accountHolderName;
    if (payload.accountNumber) {
      user.accountNumber = payload.accountNumber;
      (user as any).bankAccountNo = payload.accountNumber;
    }
    if (payload.ifscCode) user.ifscCode = payload.ifscCode;
    if (payload.upiId) user.upiId = payload.upiId;

    const bankProof =
      payload.bankProof ||
      payload.bankProofUrl ||
      payload.bankProofImage ||
      payload.passbookImage ||
      payload.cancelledChequeImage ||
      payload.customer_image_bank ||
      user.passbookImage ||
      user.bankProofImage ||
      user.cancelledChequeImage;
    if (bankProof) {
      user.passbookImage = bankProof;
      user.bankProofImage = bankProof;
      user.cancelledChequeImage = bankProof;
      (user as any).customer_image_bank = bankProof;
    }

    user.customerKycStatus = 1; // Pending
    user.kycStatus = 'Pending';
    user.kycSubmittedAt = new Date();
    user.customerIsVerify = 2; // Pending / Non-verified

    await user.save();

    // Notify admin via WebSocket
    this.trackingGateway.server?.emit('new_customer_kyc', {
      userId: user._id.toString(),
      name: user.name,
      mobile: user.phone,
      submittedAt: user.kycSubmittedAt,
    });

    return {
      success: true,
      message: 'KYC submitted successfully and is pending admin verification',
      data: {
        kycStatus: 1,
        statusLabel: 'Pending',
        submittedAt: user.kycSubmittedAt,
      },
    };
  }

  /**
   * Get Current Customer KYC Status
   */
  async getCustomerKycStatus(userId: string) {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const kycStatusNum =
      user.customerKycStatus !== undefined && user.customerKycStatus !== null
        ? user.customerKycStatus
        : (user.kycStatus === 'Verified' ? 2 : user.kycStatus === 'Rejected' ? 3 : user.kycStatus === 'Pending' ? 1 : 0);
    const statusLabel =
      kycStatusNum === 2 ? 'Verified' : kycStatusNum === 3 ? 'Rejected' : kycStatusNum === 1 ? 'Pending' : 'Not Submitted';

    const bankProofUrl =
      user.passbookImage ||
      user.bankProofImage ||
      user.cancelledChequeImage ||
      (user as any).customer_image_bank ||
      '';

    return {
      success: true,
      data: {
        kycStatus: kycStatusNum,
        statusLabel,
        isVerified: kycStatusNum === 2,
        submittedAt: user.kycSubmittedAt,
        rejectionReason: user.kycRejectReason || '',
        fullNameAsPerAadhaar: user.fullNameAsPerAadhaar || user.name || '',
        birthDate: user.birthDate || user.birthday || '',
        gender: user.gender || (user as any).customer_gender || '',
        aadhaarNumber: user.aadhaarNumber
          ? `XXXX XXXX ${user.aadhaarNumber.slice(-4)}`
          : '',
        rawAadhaarNumber: user.aadhaarNumber || '',
        aadhaarFrontUrl: sanitizePublicDocUrl(user.customer_image_aadhar_front || user.aadharFrontImage || ''),
        aadhaarBackUrl: sanitizePublicDocUrl(user.customer_image_aadhar_back || user.aadharBackImage || ''),
        panNumber: user.panNumber
          ? `${user.panNumber.slice(0, 2)}XXXXX${user.panNumber.slice(-3)}`
          : '',
        rawPanNumber: user.panNumber || (user as any).customer_pan_no || '',
        panCardUrl: sanitizePublicDocUrl(user.customer_image_pan || user.panCardImage || ''),
        bankProofUrl: sanitizePublicDocUrl(bankProofUrl),
        bankDetails: {
          bankName: user.bankName || '',
          branchName: user.branchName || '',
          accountHolderName: user.accountHolderName || user.fullNameAsPerAadhaar || user.name || '',
          accountNumber: user.accountNumber ? `XXXX ${user.accountNumber.slice(-4)}` : '',
          rawAccountNumber: user.accountNumber || (user as any).bankAccountNo || '',
          ifscCode: user.ifscCode || '',
          upiId: user.upiId || '',
          bankProofUrl,
        },
      },
    };
  }

  // ── PINCODE CHANGE REQUEST WORKFLOW ──

  async createPincodeChangeRequest(
    userId: string,
    dto: { requestedPincode: string; reason?: string; note?: string; proofDocumentUrl?: string },
  ) {
    const cleanPin = String(dto.requestedPincode || '').trim();
    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      throw new BadRequestException('Please provide a valid 6-digit PIN code.');
    }

    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    const currentPincode = user.registrationPincode || user.customerPincode || '';
    if (currentPincode === cleanPin) {
      throw new BadRequestException(`Your registered pincode is already ${cleanPin}.`);
    }

    const isEligible = await this.evaluatePincodeEligibility(cleanPin);
    const proofUrl = sanitizePublicDocUrl(dto.proofDocumentUrl || '');

    const request = await this.pincodeRequestModel.create({
      userId: user._id,
      userName: user.fullNameAsPerAadhaar || user.name || 'Customer',
      userPhone: user.phoneNumber || user.phone || '',
      userEmail: user.email || '',
      currentPincode,
      requestedPincode: cleanPin,
      reason: dto.note || dto.reason || 'Address location updated',
      proofDocumentUrl: proofUrl,
      status: 'PENDING',
      isEligiblePincode: isEligible,
    });

    this.logger.log(`[Pincode Request] User ${user.name} (${user._id}) requested pincode change from ${currentPincode} to ${cleanPin}. Eligible: ${isEligible}`);

    return {
      success: true,
      message: 'Pincode change request submitted successfully. It will be reviewed by admin.',
      data: request,
    };
  }

  async getMyPincodeChangeRequests(userId: string) {
    const list = await this.pincodeRequestModel.find({ userId: new Types.ObjectId(userId) }).sort({ createdAt: -1 });
    return { success: true, data: list };
  }

  async getAllPincodeChangeRequests(query: any = {}) {
    const filter: any = {};
    if (query.status) {
      filter.status = query.status.toUpperCase();
    }
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.pincodeRequestModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      this.pincodeRequestModel.countDocuments(filter),
    ]);

    return { items, total };
  }

  async approvePincodeChangeRequest(requestId: string, adminId = 'SUPER_ADMIN', adminNotes?: string) {
    const req = await this.pincodeRequestModel.findById(requestId);
    if (!req) {
      throw new NotFoundException(`Pincode change request #${requestId} not found`);
    }

    if (req.status === 'APPROVED') {
      return { success: true, message: 'Request was already approved', data: req };
    }

    const user = await this.userModel.findById(req.userId);
    if (!user) {
      throw new NotFoundException(`User #${req.userId} not found`);
    }

    const newPin = (req.requestedPincode || '').trim();
    user.registrationPincode = newPin;
    user.customerPincode = newPin;
    user.customerPin = newPin;
    (user as any).pincode = newPin;

    const isEligible = await this.evaluatePincodeEligibility(newPin);
    user.isIncomeEligible = isEligible;
    await user.save();

    // Directly update user's address documents in MongoDB so all subsequent orders and dispatches use the new approved pincode directly
    try {
      await this.userModel.db.collection('addresses').updateMany(
        { userId: user._id },
        { $set: { pincode: newPin, updatedAt: new Date() } }
      );
    } catch (addrErr: any) {
      this.logger.warn(`Failed updating addresses for user ${user._id}: ${addrErr?.message}`);
    }

    req.status = 'APPROVED';
    req.adminNotes = adminNotes || req.adminNotes || 'Approved by Admin';
    req.reviewedBy = adminId;
    req.reviewedAt = new Date();
    req.isEligiblePincode = isEligible;
    await req.save();

    this.logger.log(`[Pincode Change Approved] User ${user.name} (${user._id}) pincode updated to ${newPin}. isIncomeEligible: ${isEligible}`);

    // If user is eligible and KYC verified, distribute App Download Rs income (₹20, ₹10, ₹5) to upline sponsors
    const isUserVerified = user.verificationStatus === 'VERIFIED' || user.customerKycStatus === 2 || user.aadhaarVerified;
    if (isEligible && isUserVerified) {
      this.logger.log(`[Pincode Change] User ${user.name} is now income eligible & KYC verified. Triggering MLM App Download rewards.`);
      await this.distributeKycRewards(user);
    }

    this.trackingGateway.emitWalletUpdated(user._id.toString(), {
      isIncomeEligible: user.isIncomeEligible,
      registrationPincode: user.registrationPincode,
    });

    if (this.notificationService) {
      this.notificationService.create({
        recipientType: 'CUSTOMER',
        recipientId: user._id.toString(),
        role: 'CUSTOMER',
        customerId: user._id.toString(),
        type: 'SYSTEM',
        title: '📍 Pincode Change Approved',
        message: `Your registration pincode has been updated to ${newPin}.${isEligible ? ' You are now in an eligible service zone!' : ''}`,
        entityType: 'USER',
        entityId: user._id.toString(),
        actionType: 'ACCOUNT_STATUS',
        dedupeKey: `PINCODE_APPROVED:${req._id.toString()}`,
      }).catch(err => this.logger.warn(`Failed sending notification: ${err.message}`));
    }

    return {
      success: true,
      message: `Pincode change approved. User pincode updated to ${newPin}. Income eligibility: ${isEligible ? 'ELIGIBLE' : 'INELIGIBLE'}`,
      data: req,
    };
  }

  async rejectPincodeChangeRequest(requestId: string, reason?: string, adminId = 'SUPER_ADMIN') {
    const req = await this.pincodeRequestModel.findById(requestId);
    if (!req) {
      throw new NotFoundException(`Pincode change request #${requestId} not found`);
    }

    req.status = 'REJECTED';
    req.adminNotes = reason || 'Address proof verification failed';
    req.reviewedBy = adminId;
    req.reviewedAt = new Date();
    await req.save();

    if (this.notificationService) {
      this.notificationService.create({
        recipientType: 'CUSTOMER',
        recipientId: req.userId.toString(),
        role: 'CUSTOMER',
        customerId: req.userId.toString(),
        type: 'SYSTEM',
        title: '📍 Pincode Change Rejected',
        message: `Your pincode change request was rejected: ${req.adminNotes}`,
        entityType: 'USER',
        entityId: req.userId.toString(),
        actionType: 'ACCOUNT_STATUS',
        dedupeKey: `PINCODE_REJECTED:${req._id.toString()}`,
      }).catch(err => this.logger.warn(`Failed sending notification: ${err.message}`));
    }

    return {
      success: true,
      message: `Pincode change request rejected: ${req.adminNotes}`,
      data: req,
    };
  }

  /**
   * Customer Support Ticket Workflows (Item 5)
   */
  async createSupportTicket(data: {
    userId?: string;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    category?: string;
    subject: string;
    message: string;
    orderNumber?: string;
    proofUrl?: string;
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    role?: string;
    entityId?: string;
    entityCode?: string;
    storeName?: string;
  }) {
    if (!this.supportTicketModel) {
      throw new BadRequestException('Support service unavailable');
    }
    if (!data.subject || !data.message) {
      throw new BadRequestException('Subject and message are required');
    }

    let user: any = null;
    if (data.userId) {
      try {
        user = await this.userModel.findById(data.userId).lean();
      } catch (e) {}
    }
    if (!user && data.customerPhone) {
      user = await this.userModel.findOne({ phone: data.customerPhone }).lean();
    }

    const ticketNumber = `TIC-${Math.floor(100000 + Math.random() * 900000)}`;
    const ticket = new this.supportTicketModel({
      userId: user?._id || (data.userId ? new Types.ObjectId(data.userId) : undefined),
      ticketNumber,
      customerName: data.customerName || user?.name || 'Customer',
      customerPhone: data.customerPhone || user?.phone || '',
      customerEmail: data.customerEmail || user?.email || '',
      role: data.role || (String(data.category || '').toLowerCase().startsWith('vendor') ? 'VENDOR' : String(data.category || '').toLowerCase().startsWith('dark store') ? 'DARK_STORE' : String(data.category || '').toLowerCase().startsWith('rider') ? 'RIDER' : 'CUSTOMER'),
      entityId: data.entityId || '',
      entityCode: data.entityCode || '',
      storeName: data.storeName || '',
      category: data.category || 'General Query',
      subject: data.subject,
      message: data.message,
      orderNumber: data.orderNumber || '',
      proofUrl: data.proofUrl || '',
      status: 'OPEN',
      priority: data.priority || 'MEDIUM',
    });

    await ticket.save();
    return {
      success: true,
      ticketNumber,
      message: 'Support ticket raised successfully',
      ticket,
    };
  }

  async getVendorSupportTickets(vendorCode?: string, phone?: string) {
    if (!this.supportTicketModel) {
      return { success: true, tickets: [] };
    }
    const or: any[] = [];
    if (vendorCode) or.push({ orderNumber: vendorCode });
    if (phone) or.push({ customerPhone: phone });
    if (or.length === 0) return { success: true, tickets: [] };

    const tickets = await this.supportTicketModel
      .find({ $or: or })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();

    return { success: true, tickets };
  }

  async getAdminSupportTickets(query: {
    status?: string;
    category?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) {
    if (!this.supportTicketModel) {
      return { success: true, counts: { total: 0, open: 0, inProgress: 0, resolved: 0 }, tickets: [], pagination: { total: 0, page: 1, limit: 50, totalPages: 1 } };
    }

    const filter: any = {};
    if (query.status && query.status !== 'ALL') {
      filter.status = query.status.toUpperCase();
    }
    if (query.category && query.category !== 'ALL') {
      filter.category = query.category;
    }
    if (query.search) {
      filter.$or = [
        { ticketNumber: { $regex: query.search, $options: 'i' } },
        { customerName: { $regex: query.search, $options: 'i' } },
        { customerPhone: { $regex: query.search, $options: 'i' } },
        { subject: { $regex: query.search, $options: 'i' } },
        { orderNumber: { $regex: query.search, $options: 'i' } },
      ];
    }
    if (query.startDate || query.endDate) {
      filter.createdAt = {};
      if (query.startDate) filter.createdAt.$gte = new Date(query.startDate);
      if (query.endDate) {
        const end = new Date(query.endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
    const skip = (page - 1) * limit;

    const [tickets, total] = await Promise.all([
      this.supportTicketModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean().exec(),
      this.supportTicketModel.countDocuments(filter).exec(),
    ]);

    const statusCounts = await this.supportTicketModel.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const counts: Record<string, number> = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 };
    statusCounts.forEach((s) => {
      if (s._id) counts[s._id] = s.count;
    });

    return {
      success: true,
      counts: {
        total,
        open: counts.OPEN || 0,
        inProgress: counts.IN_PROGRESS || 0,
        resolved: (counts.RESOLVED || 0) + (counts.CLOSED || 0),
      },
      tickets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateSupportTicketStatus(
    id: string,
    update: { status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'; adminResponse?: string; resolvedBy?: string },
  ) {
    if (!this.supportTicketModel) {
      throw new BadRequestException('Support service unavailable');
    }

    const updateDoc: any = {};
    if (update.status) updateDoc.status = update.status;
    if (update.adminResponse) updateDoc.adminResponse = update.adminResponse;
    if (update.resolvedBy) updateDoc.resolvedBy = update.resolvedBy;
    if (update.status === 'RESOLVED' || update.status === 'CLOSED') {
      updateDoc.resolvedAt = new Date();
    }

    const ticket = await this.supportTicketModel.findByIdAndUpdate(id, { $set: updateDoc }, { new: true }).exec();
    if (!ticket) throw new NotFoundException('Support ticket not found');

    return {
      success: true,
      message: `Ticket #${ticket.ticketNumber} updated to ${ticket.status}`,
      ticket,
    };
  }

  private getPinEncryptionKey(): Buffer {
    const raw = process.env.PIN_ENCRYPTION_SECRET || process.env.JWT_SECRET || 'womup_pin_secret_2026_key';
    return crypto.createHash('sha256').update(raw).digest();
  }

  private hashTransactionPin(pin: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
    return `${salt}:${derived}`;
  }

  private compareTransactionPin(pin: string, storedHash?: string): boolean {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [salt, expectedHex] = storedHash.split(':');
    const derived = crypto.scryptSync(pin, salt, 32);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  private encryptTransactionPin(pin: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.getPinEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(pin, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  private decryptTransactionPin(payload?: string): string {
    if (!payload || !payload.includes(':')) return '';
    try {
      const [ivHex, tagHex, encHex] = payload.split(':');
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        this.getPinEncryptionKey(),
        Buffer.from(ivHex, 'hex'),
      );
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encHex, 'hex')),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      return '';
    }
  }

  async getTransactionPinStatus(userId: string) {
    const user = await this.userModel.findById(userId).select('transactionPinHash pinUpdatedAt pinFailedAttempts pinLockedUntil').lean().exec();
    if (!user) throw new NotFoundException('User not found');
    const now = new Date();
    const isLocked = Boolean(user.pinLockedUntil && new Date(user.pinLockedUntil) > now);
    return {
      success: true,
      hasPin: Boolean(user.transactionPinHash),
      isLocked,
      lockedUntil: isLocked ? user.pinLockedUntil : null,
      pinUpdatedAt: user.pinUpdatedAt || null,
    };
  }

  async setOrUpdateTransactionPin(userId: string, pin: string) {
    const clean = String(pin || '').trim();
    if (!/^\d{4}$/.test(clean)) {
      throw new BadRequestException('Transaction PIN must be exactly 4 digits.');
    }
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    user.transactionPinHash = this.hashTransactionPin(clean);
    user.transactionPinEncrypted = this.encryptTransactionPin(clean);
    user.pinUpdatedAt = new Date();
    user.pinFailedAttempts = 0;
    user.pinLockedUntil = undefined;
    await user.save();

    return {
      success: true,
      hasPin: true,
      message: '4-digit Transaction PIN saved successfully.',
    };
  }

  async verifyTransactionPin(userId: string, pin: string) {
    const clean = String(pin || '').trim();
    if (!/^\d{4}$/.test(clean)) {
      throw new BadRequestException('Please enter a valid 4-digit PIN.');
    }
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');

    if (!user.transactionPinHash) {
      throw new BadRequestException('Transaction PIN is not set yet. Please set a 4-digit PIN.');
    }

    const now = new Date();
    if (user.pinLockedUntil && user.pinLockedUntil > now) {
      const minsLeft = Math.max(1, Math.ceil((user.pinLockedUntil.getTime() - now.getTime()) / 60000));
      throw new BadRequestException(`Too many wrong PIN attempts. Try again in ${minsLeft} min.`);
    }

    const isMatch = this.compareTransactionPin(clean, user.transactionPinHash);
    if (!isMatch) {
      const nextAttempts = (user.pinFailedAttempts || 0) + 1;
      user.pinFailedAttempts = nextAttempts;
      if (nextAttempts >= 5) {
        user.pinLockedUntil = new Date(now.getTime() + 15 * 60 * 1000);
        await user.save();
        this.logger.warn(`🔒 [PIN AUDIT] Customer ${userId} locked for 15m after 5 failed PIN attempts.`);
        throw new BadRequestException('Too many wrong PIN attempts. Locked for 15 minutes.');
      }
      await user.save();
      const left = 5 - nextAttempts;
      this.logger.warn(`⚠️ [PIN AUDIT] Failed PIN attempt for customer ${userId} (${left} left).`);
      throw new BadRequestException(`Incorrect PIN. Please try again. (${left} attempts left)`);
    }

    user.pinFailedAttempts = 0;
    user.pinLockedUntil = undefined;
    await user.save();
    this.logger.log(`✅ [PIN AUDIT] Customer ${userId} verified Transaction PIN successfully.`);

    return {
      success: true,
      verified: true,
    };
  }

  async adminResetCustomerPin(id: string, customPin?: string) {
    const user = await this.userModel.findById(id);
    if (!user) throw new NotFoundException('Customer not found');

    const finalPin =
      customPin && /^\d{4}$/.test(customPin.trim())
        ? customPin.trim()
        : String(Math.floor(1000 + Math.random() * 9000));

    user.transactionPinHash = this.hashTransactionPin(finalPin);
    user.transactionPinEncrypted = this.encryptTransactionPin(finalPin);
    user.pinUpdatedAt = new Date();
    user.pinFailedAttempts = 0;
    user.pinLockedUntil = undefined;
    await user.save();

    this.logger.log(`🔑 [PIN AUDIT] Admin reset Transaction PIN for customer ${id}.`);

    return {
      success: true,
      pin: finalPin,
      message: `Customer Transaction PIN reset to ${finalPin}`,
    };
  }

  async deleteAccount(userId: string, reason?: string) {
    return performCustomerAccountDeletion(this.userModel, userId, reason);
  }
}


