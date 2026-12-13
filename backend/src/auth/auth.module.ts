import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { EmailService } from './email.service';
import { SmsService } from './sms.service';
import { FirebaseAdminService } from './firebase-admin.service';
import { User, UserSchema } from '../users/schemas/user.schema';
import { OtpVerification, OtpVerificationSchema } from './schemas/otp.schema';
import { RefreshToken, RefreshTokenSchema } from './schemas/refresh-token.schema';
import { CoinTransaction, CoinTransactionSchema } from '../coins/schemas/coin-transaction.schema';
import { DeliveryPartner, DeliveryPartnerSchema } from '../delivery/schemas/delivery-partner.schema';
import { Store, StoreSchema } from '../stores/schemas/store.schema';
import { Vendor, VendorSchema } from '../local-shops/schemas/vendor.schema';
import { City, CitySchema } from '../areas/schemas/city.schema';
import { Area, AreaSchema } from '../areas/schemas/area.schema';
import { ApprovedPincode, ApprovedPincodeSchema } from '../areas/schemas/approved-pincode.schema';
import { IncomeTransaction, IncomeTransactionSchema } from '../users/schemas/income-transaction.schema';
import { TrackingModule } from '../tracking/tracking.module';

@Module({
  imports: [
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}),
    TrackingModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: OtpVerification.name, schema: OtpVerificationSchema },
      { name: RefreshToken.name, schema: RefreshTokenSchema },
      { name: CoinTransaction.name, schema: CoinTransactionSchema },
      { name: DeliveryPartner.name, schema: DeliveryPartnerSchema },
      { name: Store.name, schema: StoreSchema },
      { name: Vendor.name, schema: VendorSchema },
      { name: City.name, schema: CitySchema },
      { name: Area.name, schema: AreaSchema },
      { name: ApprovedPincode.name, schema: ApprovedPincodeSchema },
      { name: IncomeTransaction.name, schema: IncomeTransactionSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, EmailService, SmsService, FirebaseAdminService],
  exports: [AuthService, JwtStrategy, EmailService, SmsService, FirebaseAdminService, PassportModule],
})
export class AuthModule {}
