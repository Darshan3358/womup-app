import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { StoresService } from './stores.service';

@ApiTags('Stores & Serviceability')
@Controller(['api/v1', 'api', ''])
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get('stores')
  @ApiOperation({ summary: 'Get list of all active dark stores' })
  async getStores() {
    return this.storesService.findAll();
  }

  @Get('stores/local')
  @ApiOperation({ summary: 'Get nearby local dark stores within 5km radius' })
  async getNearbyLocalStores(
    @Query('lat') lat?: number,
    @Query('lng') lng?: number,
    @Query('radius') radius?: number,
  ) {
    return this.storesService.getNearbyLocalStores(
      lat ? Number(lat) : undefined,
      lng ? Number(lng) : undefined,
      radius ? Number(radius) : 5,
    );
  }

  @Get('stores/:id')
  @ApiOperation({ summary: 'Get dark store by ID' })
  async getStoreById(@Param('id') id: string) {
    return this.storesService.findById(id);
  }

  @Post('serviceability/check')
  @ApiOperation({ summary: 'Check hyper-local 9-minute serviceability for customer coordinates' })
  @ApiResponse({ status: 200, description: 'Serviceability status, assigned store, and delivery ETA' })
  async checkServiceability(
    @Body() body: { latitude: number; longitude: number; pincode?: string },
  ) {
    return this.storesService.checkServiceability(body.latitude, body.longitude);
  }

  @Post('location/resolve')
  @ApiOperation({ summary: 'Resolve customer GPS to serviceable area and dark store' })
  @ApiResponse({ status: 200, description: 'Resolved area and dark store details' })
  async resolveLocation(
    @Body() body: { latitude: number; longitude: number; pincode?: string },
  ) {
    const lat = typeof body?.latitude === 'number' ? body.latitude : Number(body?.latitude);
    const lng = typeof body?.longitude === 'number' ? body.longitude : Number(body?.longitude);
    const res = await this.storesService.checkServiceability(lat, lng);
    return {
      success: true,
      serviceable: Boolean(res.serviceable),
      areaId: res.serviceable ? res.areaId : null,
      areaName: res.serviceable ? res.areaName : null,
      pincode: res.serviceable ? ((res as any).pincode || '') : '',
      pincodes: res.serviceable ? ((res as any).pincodes || []) : [],
      storeId: res.serviceable ? res.storeId : null,
      storeName: res.serviceable ? res.storeName : null,
      storeCode: res.serviceable ? res.storeCode : null,
      city: res.serviceable ? (res.areaName || '') : '',
      deliveryMinutes: res.serviceable ? (res.estimatedDeliveryMinutes || 0) : 0,
      distanceKm: (res as any).distanceKm || 0,
      message: res.message,
    };
  }

  @Post(['rider/nearest-hub', 'delivery/nearest-hub', 'stores/nearest-hub'])
  @ApiOperation({ summary: 'Find nearest active dark store hub for rider GPS within 10km radius' })
  async getNearestHubPost(
    @Body() body: { latitude?: number; longitude?: number; lat?: number; lng?: number },
  ) {
    const lat = Number(body?.latitude ?? body?.lat);
    const lng = Number(body?.longitude ?? body?.lng);
    return this.storesService.getNearestHubForRider(lat, lng, 10);
  }

  @Get(['rider/nearest-hub', 'delivery/nearest-hub', 'stores/nearest-hub'])
  @ApiOperation({ summary: 'Find nearest active dark store hub for rider GPS via GET' })
  async getNearestHubGet(
    @Query('lat') latQ?: string,
    @Query('lng') lngQ?: string,
    @Query('latitude') latQ2?: string,
    @Query('longitude') lngQ2?: string,
  ) {
    const lat = Number(latQ ?? latQ2);
    const lng = Number(lngQ ?? lngQ2);
    return this.storesService.getNearestHubForRider(lat, lng, 10);
  }

  // ── Admin Store Approval Endpoints ──
  @Get('admin/stores')
  @ApiOperation({ summary: 'List all dark stores with status and search filters' })
  async adminGetStores(
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const data = await this.storesService.adminGetStores({ status, search });
    return { success: true, data };
  }

  @Get('admin/stores/pending')
  @ApiOperation({ summary: 'List all dark stores pending admin approval' })
  async adminGetPendingStores() {
    const data = await this.storesService.adminGetPendingStores();
    return { success: true, data };
  }

  @Post('admin/stores/:id/approve')
  @ApiOperation({ summary: 'Approve and activate dark store' })
  async adminApproveStore(
    @Param('id') id: string,
    @Body('adminId') adminId?: string,
  ) {
    return this.storesService.adminApproveStore(id, adminId);
  }

  @Post('admin/stores/:id/reject')
  @ApiOperation({ summary: 'Reject dark store registration' })
  async adminRejectStore(
    @Param('id') id: string,
    @Body('reason') reason?: string,
    @Body('adminId') adminId?: string,
  ) {
    return this.storesService.adminRejectStore(id, reason, adminId);
  }
}
