import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { UsersService } from './users.service';

@ApiTags('Admin Customer & KYC Management')
@Controller('api/v1/admin/customers')
export class AdminCustomersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List all customers with filters (search, kycStatus, isBlocked)' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'kycStatus', required: false, type: Number })
  @ApiQuery({ name: 'isBlocked', required: false, type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getCustomers(
    @Query('search') search?: string,
    @Query('kycStatus') kycStatus?: number,
    @Query('isBlocked') isBlocked?: number,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.usersService.adminGetCustomers({
      search,
      kycStatus: kycStatus !== undefined ? Number(kycStatus) : undefined,
      isBlocked: isBlocked !== undefined ? Number(isBlocked) : undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Get('kyc/pending')
  @ApiOperation({ summary: 'List all customers with pending KYC verification' })
  async getPendingKyc(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
  ): Promise<any> {
    return this.usersService.adminGetPendingCustomerKyc({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      search,
    });
  }

  @Get([':id/kyc', ':id/kyc-details'])
  @ApiOperation({ summary: 'Get customer KYC details with document images, personal and bank info' })
  async getCustomerKyc(@Param('id') id: string): Promise<any> {
    return this.usersService.adminGetCustomerKyc(id);
  }

  @Get(':id/kyc-review')
  @ApiOperation({ summary: 'Get customer KYC review details with masked fields and document images' })
  async getCustomerKycReview(@Param('id') id: string): Promise<any> {
    return this.usersService.adminGetCustomerKycReview(id);
  }

  @Post(':id/reveal-sensitive')
  @ApiOperation({ summary: 'Audit log for revealing sensitive KYC details (Aadhaar or Bank Account)' })
  async auditRevealSensitive(
    @Param('id') id: string,
    @Body() body: { field: string; adminId?: string; adminEmail?: string; purpose?: string },
    @Req() req: any,
  ) {
    return this.usersService.adminAuditRevealSensitive(id, body, req?.user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full customer details, KYC images, bank details, and downline summary' })
  async getCustomerById(@Param('id') id: string): Promise<any> {
    return this.usersService.adminGetCustomerById(id);
  }

  @Post(':id/reset-pin')
  @ApiOperation({ summary: 'Admin: Reset customer 4-digit Transaction PIN' })
  async resetCustomerPin(
    @Param('id') id: string,
    @Body('pin') pin?: string,
  ) {
    return this.usersService.adminResetCustomerPin(id, pin);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update customer profile fields from admin modal' })
  async updateCustomerPatch(@Param('id') id: string, @Body() body: any) {
    return this.usersService.adminUpdateCustomer(id, body);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update customer profile fields (PUT alias)' })
  async updateCustomerPut(@Param('id') id: string, @Body() body: any) {
    return this.usersService.adminUpdateCustomer(id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete customer permanently' })
  async deleteCustomer(
    @Param('id') id: string,
    @Query('phone') phone?: string,
    @Query('adminName') adminNameQuery?: string,
    @Body('adminName') adminNameBody?: string,
  ) {
    return this.usersService.adminDeleteCustomer(id, phone, adminNameQuery || adminNameBody);
  }

  @Post([':id/kyc-approve', ':id/approve-kyc', ':id/approve'])
  @ApiOperation({ summary: 'Approve customer Aadhaar / KYC and release sponsor download income' })
  async approveKyc(@Param('id') id: string, @Body() body?: any) {
    if (body?.action === 'REJECT') {
      return this.usersService.adminRejectCustomerKyc(id, body?.rejectionReason || body?.reason);
    }
    return this.usersService.adminApproveCustomerKyc(id);
  }

  @Post([':id/kyc-reject', ':id/reject-kyc', ':id/reject'])
  @ApiOperation({ summary: 'Reject customer KYC with reason' })
  async rejectKyc(@Param('id') id: string, @Body() body?: any) {
    const reason = body?.rejectionReason || body?.reason;
    return this.usersService.adminRejectCustomerKyc(id, reason);
  }

  @Post(':id/block')
  @ApiOperation({ summary: 'Block or unblock customer account' })
  async blockCustomer(
    @Param('id') id: string,
    @Body('isBlocked') isBlocked: number,
    @Body('reason') reason?: string,
  ) {
    return this.usersService.adminBlockCustomer(id, Number(isBlocked), reason);
  }

  @Post(':id/suspend')
  @ApiOperation({ summary: 'Suspend or unsuspend customer account' })
  async suspendCustomer(
    @Param('id') id: string,
    @Body('isSuspended') isSuspended: number,
  ) {
    return this.usersService.adminSuspendCustomer(id, Number(isSuspended));
  }

  @Post(':id/payment-status')
  @ApiOperation({ summary: 'Enable or disable customer checkout/payment capability' })
  async updatePaymentStatus(
    @Param('id') id: string,
    @Body('status') status: number,
  ) {
    return this.usersService.adminUpdateCustomerPaymentStatus(id, Number(status));
  }

  @Post(':id/credit-coins')
  @ApiOperation({ summary: 'Manually credit Shopping Coins to customer' })
  async creditCoins(
    @Param('id') id: string,
    @Body('coins') coins?: number,
  ) {
    return this.usersService.adminCreditCustomerCoins(id, coins ? Number(coins) : 2000);
  }

  @Get(':id/sponsor-tree')
  @ApiOperation({ summary: 'View customer 7-level sponsor and downline tree' })
  async getSponsorTree(@Param('id') id: string) {
    return this.usersService.adminGetSponsorTree(id);
  }

  @Get(':id/team-dashboard')
  @ApiOperation({ summary: 'Get 7-level team breakdown and downline details for a customer' })
  async getCustomerTeamDashboard(@Param('id') id: string) {
    const dashboard = await this.usersService.getTeamDashboard(id);
    return { success: true, data: dashboard };
  }
}
