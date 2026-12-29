import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type WithdrawalRequestDocument = WithdrawalRequest & Document;

@Schema({ collection: 'withdrawal_requests', timestamps: true })
export class WithdrawalRequest {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  userName: string;

  @Prop({ trim: true })
  userPhone?: string;

  @Prop({ required: true, min: 1 })
  amount: number; // Gross requested amount

  @Prop({ default: 0 })
  withdrawalFee?: number; // Dynamic withdrawal fee deducted

  @Prop({ default: 'PERCENTAGE' })
  feeType?: string; // 'PERCENTAGE' | 'FLAT'

  @Prop({ default: 0 })
  feeValueSnapshot?: number;

  @Prop({ required: true, default: 0 })
  tdsAmount: number; // Dynamic TDS deduction

  @Prop({ default: 20 })
  tdsPercentSnapshot?: number;

  @Prop({ required: true })
  netAmount: number; // Net payable to bank/UPI

  @Prop({ type: Object })
  bankDetails?: {
    accountHolderName?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    upiId?: string;
    destination?: string;
  };

  @Prop({
    default: 'PENDING',
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    index: true,
  })
  status: 'PENDING' | 'APPROVED' | 'REJECTED';

  @Prop({ trim: true })
  adminRemarks?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId;

  @Prop()
  reviewedAt?: Date;

  @Prop()
  settledAt?: Date;

  @Prop({ trim: true })
  transactionReference?: string;
}

export const WithdrawalRequestSchema = SchemaFactory.createForClass(WithdrawalRequest);
