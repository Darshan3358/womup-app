import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateUserDto } from './dto/update-user.dto';

@ApiTags('Users & Profile')
@Controller('api/v1/users')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get currently authenticated user profile' })
  @ApiResponse({ status: 200, description: 'User profile with coin balance & wallet balance' })
  async getMyProfile(@CurrentUser() user: any) {
    return this.usersService.getProfile(user.id);
  }

  @Get('dashboard-banner')
  @ApiOperation({ summary: 'Get live Dashboard KYC Status banner payload based on user verification state' })
  async getDashboardBanner(@CurrentUser() user: any) {
    const banner = await this.usersService.getDashboardBanner(user.id);
    return { success: true, data: banner };
  }

  @Get('wallet-summary')
  @ApiOperation({ summary: 'Get 4 wallet balances: Shopping Coins, Today Income, Available Income, and Verification Status' })
  async getWalletSummary(@CurrentUser() user: any) {
    const summary = await this.usersService.getWalletSummary(user.id);
    return { success: true, data: summary };
  }

  @Get('income-history')
  @ApiOperation({ summary: 'Get detailed income ledger history and available balance breakdown' })
  async getIncomeHistory(
    @CurrentUser() user: any,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const history = await this.usersService.getIncomeHistory(user.id, page ? Number(page) : 1, limit ? Number(limit) : 50);
    return { success: true, data: history };
  }

  @Post('verify-aadhaar')
  @ApiOperation({ summary: 'Verify user Aadhaar number & full name, unlocking income and crediting referrer' })
  async verifyAadhaar(
    @CurrentUser() user: any,
    @Body() body: any,
  ) {
    return this.usersService.verifyAadhaar(user.id, body);
  }

  @Post('kyc/submit')
  @ApiOperation({ summary: 'Submit Customer KYC documents (Aadhaar & Bank) for admin approval' })
  async submitKyc(
    @CurrentUser() user: any,
    @Body() body: any,
  ) {
    return this.usersService.submitCustomerKyc(user.id, body);
  }

  @Get('kyc/status')
  @ApiOperation({ summary: 'Get current customer KYC verification status and review feedback' })
  async getKycStatus(@CurrentUser() user: any) {
    return this.usersService.getCustomerKycStatus(user.id);
  }

  @Post('income/withdraw')
  @ApiOperation({ summary: 'Withdraw income wallet balance (Min ₹800, 20% TDS, 80% net)' })
  async withdrawIncome(
    @CurrentUser() user: any,
    @Body() body: { amount: number; bankDetails?: any },
  ) {
    return this.usersService.withdrawIncome(user.id, body.amount, body.bankDetails);
  }

  @Get('team-dashboard')
  @ApiOperation({ summary: 'Get 7-level team purchase income dashboard and qualification status' })
  async getTeamDashboard(@CurrentUser() user: any) {
    const dashboard = await this.usersService.getTeamDashboard(user.id);
    return { success: true, data: dashboard };
  }

  @Get('my-team')
  @ApiOperation({ summary: 'Get 7-level team directory with filtering by level, search, and sort' })
  async getMyTeam(
    @CurrentUser() user: any,
    @Query('level') level?: string,
    @Query('search') search?: string,
    @Query('sortBy') sortBy?: string,
    @Query('targetUserId') targetUserId?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.usersService.getMyTeam(user.id, {
      level,
      search,
      sortBy,
      targetUserId,
      page,
      limit,
    });
  }

  @Get('team-member-transactions/:targetUserId')
  @ApiOperation({ summary: 'Get transactions and purchase ledger for a downline team member' })
  async getTeamMemberTransactions(
    @CurrentUser() user: any,
    @Param('targetUserId') targetUserId: string,
    @Query('targetUserId') targetUserIdQuery?: string,
  ) {
    const resolvedId = targetUserId || targetUserIdQuery || user.id;
    return this.usersService.getTeamMemberTransactions(user.id, resolvedId);
  }

  @Post('calculate-team-income')
  @ApiOperation({ summary: 'Trigger month-end 7-level team purchase income calculation engine' })
  async calculateTeamIncome(@Body('month') month?: string) {
    const result = await this.usersService.calculateMonthlyTeamPurchaseIncome(month);
    return result;
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update customer profile information or privacy toggles' })
  async updateMyProfile(
    @CurrentUser() user: any,
    @Body() body: UpdateUserDto,
  ) {
    return this.usersService.updateProfile(user.id, body);
  }

  @Get('wishlist')
  @ApiOperation({ summary: 'Get current user wishlist items' })
  async getWishlist(@CurrentUser() user: any) {
    const items = await this.usersService.getWishlist(user.id);
    return { success: true, data: items };
  }

  @Post('wishlist/toggle')
  @ApiOperation({ summary: 'Toggle product in current user wishlist' })
  async toggleWishlist(
    @CurrentUser() user: any,
    @Body('productId') productId: string,
  ) {
    const result = await this.usersService.toggleWishlist(user.id, productId);
    return { success: true, data: result };
  }

  @Delete('wishlist')
  @ApiOperation({ summary: 'Clear current user wishlist' })
  async clearWishlist(@CurrentUser() user: any) {
    const result = await this.usersService.clearWishlist(user.id);
    return { success: true, data: result };
  }

  @Post('push-token')
  @ApiOperation({ summary: 'Register FCM device token for push notifications' })
  async registerPushToken(
    @CurrentUser() user: any,
    @Body() body: { token: string; platform?: 'android' | 'ios' | 'web'; appVersion?: string },
  ) {
    return this.usersService.registerPushToken(
      user.id,
      body.token,
      body.platform || 'android',
      body.appVersion,
    );
  }

  @Post('pincode-change-request')
  @ApiOperation({ summary: 'Request registration pincode change with reason and proof document' })
  async requestPincodeChange(
    @CurrentUser() user: any,
    @Body() body: { requestedPincode: string; reason?: string; note?: string; proofDocumentUrl?: string },
  ) {
    return this.usersService.createPincodeChangeRequest(user.id, body);
  }

  @Get('pincode-change-request')
  @ApiOperation({ summary: 'Get current user pincode change requests history' })
  async getMyPincodeRequests(@CurrentUser() user: any) {
    return this.usersService.getMyPincodeChangeRequests(user.id);
  }

  @Get('transaction-pin/status')
  @ApiOperation({ summary: 'Check if customer has a 4-digit Transaction PIN configured' })
  async getTransactionPinStatus(@CurrentUser() user: any) {
    return this.usersService.getTransactionPinStatus(user.id);
  }

  @Post('transaction-pin/set')
  @ApiOperation({ summary: 'Set or update customer 4-digit Transaction PIN' })
  async setTransactionPin(
    @CurrentUser() user: any,
    @Body('pin') pin: string,
  ) {
    return this.usersService.setOrUpdateTransactionPin(user.id, pin);
  }

  @Post('transaction-pin/verify')
  @ApiOperation({ summary: 'Verify customer 4-digit Transaction PIN before payment' })
  async verifyTransactionPin(
    @CurrentUser() user: any,
    @Body('pin') pin: string,
  ) {
    return this.usersService.verifyTransactionPin(user.id, pin);
  }

  @Delete('account')
  @ApiOperation({ summary: 'Permanently delete and anonymize currently authenticated customer account' })
  async deleteMyAccount(
    @CurrentUser() user: any,
    @Body() body?: { reason?: string },
  ) {
    return this.usersService.deleteAccount(user.id, body?.reason);
  }
}
