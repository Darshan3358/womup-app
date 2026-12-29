import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CoinTransactionDocument = CoinTransaction & Document;

@Schema({ collection: 'coin_transactions', timestamps: true })
export class CoinTransaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({
    required: true,
    enum: ['EARN', 'SPEND', 'DEBIT', 'REFUND', 'BONUS'],
  })
  type: 'EARN' | 'SPEND' | 'DEBIT' | 'REFUND' | 'BONUS';

  @Prop({ required: true })
  coins: number; // Positive integer

  @Prop({ required: true })
  balanceBefore: number;

  @Prop({ required: true })
  balanceAfter: number;

  @Prop({
    enum: [
      'ORDER',
      'REFERRAL',
      'REFERRAL_REWARD',
      'APP_DOWNLOAD',
      'PROMOTION',
      'ADMIN_ADJUSTMENT',
      'SIGNUP_BONUS',
      'TIER_COIN_INCOME',
      'VENDOR_REDEEM',
      'LOCAL_STORE',
      'PURCHASE',
    ],
    default: 'ORDER',
  })
  referenceType: string;

  @Prop()
  referenceId?: string;

  @Prop({ required: true })
  description: string;

  @Prop({ default: 0 })
  amountPaid?: number;

  @Prop({ default: 'UPI' })
  paymentMethod?: string;

  @Prop({ enum: ['PENDING', 'COMPLETED', 'REVERSED'], default: 'COMPLETED' })
  status?: string;

  @Prop()
  reversedAt?: Date;

  @Prop({ type: Types.ObjectId })
  originalTransactionId?: Types.ObjectId;

  @Prop()
  level?: number;

  @Prop()
  deletedByAdminName?: string;

  @Prop()
  deletedUserName?: string;

  @Prop()
  deletedUserCode?: string;

  @Prop()
  remarks?: string;
}

export const CoinTransactionSchema = SchemaFactory.createForClass(CoinTransaction);
