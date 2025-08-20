import mongoose, { Schema, Document } from 'mongoose';

export interface IDCAOrder extends Document {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerInstallment: string;
  installmentsLeft: number;
  totalInstallments: number;
  intervalSeconds: number;
  nextExecutionTime: Date;
  status: 'active' | 'completed' | 'cancelled' | 'failed';
  installments: {
    installmentNumber: number;
    scheduledTime: Date;
    status: 'pending' | 'executing' | 'completed' | 'failed';
    transactionHash?: string;
    executedAt?: Date;
    completedAt?: Date;
    gasUsed?: string;
    errorMessage?: string;
  }[];
  completedInstallments: number;
  createdAt: Date;
  updatedAt: Date;
  transactionHash?: string; // For the original order creation transaction
  blockNumber?: number;
}

const DCAOrderSchema: Schema = new Schema({
  orderId: {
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
  inputToken: {
    type: String,
    required: true
  },
  outputToken: {
    type: String,
    required: true
  },
  totalAmount: {
    type: String,
    required: true
  },
  amountPerInstallment: {
    type: String,
    required: true
  },
  installmentsLeft: {
    type: Number,
    required: true
  },
  totalInstallments: {
    type: Number,
    required: true
  },
  intervalSeconds: {
    type: Number,
    required: true
  },
  nextExecutionTime: {
    type: Date,
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'cancelled', 'failed'],
    default: 'active',
    index: true
  },
  installments: [{
    installmentNumber: {
      type: Number,
      required: true
    },
    scheduledTime: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'executing', 'completed', 'failed'],
      default: 'pending'
    },
    transactionHash: {
      type: String,
      sparse: true
    },
    executedAt: {
      type: Date,
      sparse: true
    },
    completedAt: {
      type: Date,
      sparse: true
    },
    gasUsed: {
      type: String,
      sparse: true
    },
    errorMessage: {
      type: String,
      sparse: true
    }
  }],
  completedInstallments: {
    type: Number,
    default: 0
  },
  transactionHash: {
    type: String,
    sparse: true
  },
  blockNumber: {
    type: Number,
    sparse: true
  }
}, {
  timestamps: true
});

// Compound indexes for efficient queries
DCAOrderSchema.index({ userAddress: 1, status: 1 });
DCAOrderSchema.index({ status: 1, nextExecutionTime: 1 });

export default mongoose.model<IDCAOrder>('DCAOrder', DCAOrderSchema);