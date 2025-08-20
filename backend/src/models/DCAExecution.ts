import mongoose, { Schema, Document } from 'mongoose';

export interface IDCAExecution extends Document {
  orderId: string;
  jobId: string;
  userAddress: string;
  installmentNumber: number;
  totalInstallments: number;
  amountPerInstallment: string;
  inputToken: string;
  outputToken: string;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  scheduledTime: Date;
  executedAt?: Date;
  completedAt?: Date;
  transactionHash?: string;
  gasUsed?: string;
  gasPrice?: string;
  errorMessage?: string;
  retryCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const DCAExecutionSchema: Schema = new Schema({
  orderId: {
    type: String,
    required: true,
    index: true
  },
  jobId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userAddress: {
    type: String,
    required: true,
    index: true
  },
  installmentNumber: {
    type: Number,
    required: true
  },
  totalInstallments: {
    type: Number,
    required: true
  },
  amountPerInstallment: {
    type: String,
    required: true
  },
  inputToken: {
    type: String,
    required: true
  },
  outputToken: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'executing', 'completed', 'failed'],
    default: 'pending',
    index: true
  },
  scheduledTime: {
    type: Date,
    required: true,
    index: true
  },
  executedAt: {
    type: Date,
    sparse: true
  },
  completedAt: {
    type: Date,
    sparse: true
  },
  transactionHash: {
    type: String,
    sparse: true
  },
  gasUsed: {
    type: String,
    sparse: true
  },
  gasPrice: {
    type: String,
    sparse: true
  },
  errorMessage: {
    type: String,
    sparse: true
  },
  retryCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Compound indexes for efficient queries
DCAExecutionSchema.index({ orderId: 1, installmentNumber: 1 });
DCAExecutionSchema.index({ userAddress: 1, status: 1 });
DCAExecutionSchema.index({ status: 1, scheduledTime: 1 });

export default mongoose.model<IDCAExecution>('DCAExecution', DCAExecutionSchema);