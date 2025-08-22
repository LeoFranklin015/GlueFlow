import mongoose, { Schema, Document } from "mongoose";

export interface ITWAPOrder extends Document {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerChunk: string;
  chunksLeft: number;
  totalChunks: number;
  timeWindow: number;
  startTime: Date;
  endTime: Date;
  nextExecutionTime: Date;
  outputReceiver: string;
  status: "active" | "completed" | "cancelled" | "failed";
  chunks: {
    chunkNumber: number;
    scheduledTime: Date;
    status: "pending" | "executing" | "completed" | "failed";
    transactionHash?: string;
    executedAt?: Date;
    completedAt?: Date;
    gasUsed?: string;
    errorMessage?: string;
    inputAmount?: string;
    outputAmount?: string;
  }[];
  completedChunks: number;
  createdAt: Date;
  updatedAt: Date;
  transactionHash?: string; // For the original order creation transaction
  blockNumber?: number;
}

const TWAPOrderSchema: Schema = new Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userAddress: {
      type: String,
      required: true,
      index: true,
    },
    inputToken: {
      type: String,
      required: true,
    },
    outputToken: {
      type: String,
      required: true,
    },
    totalAmount: {
      type: String,
      required: true,
    },
    amountPerChunk: {
      type: String,
      required: true,
    },
    chunksLeft: {
      type: Number,
      required: true,
    },
    totalChunks: {
      type: Number,
      required: true,
    },
    timeWindow: {
      type: Number,
      required: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
    },
    nextExecutionTime: {
      type: Date,
      required: true,
      index: true,
    },
    outputReceiver: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "completed", "cancelled", "failed"],
      default: "active",
      index: true,
    },
    chunks: [
      {
        chunkNumber: {
          type: Number,
          required: true,
        },
        scheduledTime: {
          type: Date,
          required: true,
        },
        status: {
          type: String,
          enum: ["pending", "executing", "completed", "failed"],
          default: "pending",
        },
        transactionHash: {
          type: String,
          sparse: true,
        },
        executedAt: {
          type: Date,
          sparse: true,
        },
        completedAt: {
          type: Date,
          sparse: true,
        },
        gasUsed: {
          type: String,
          sparse: true,
        },
        errorMessage: {
          type: String,
          sparse: true,
        },
        inputAmount: {
          type: String,
          sparse: true,
        },
        outputAmount: {
          type: String,
          sparse: true,
        },
      },
    ],
    completedChunks: {
      type: Number,
      default: 0,
    },
    transactionHash: {
      type: String,
      sparse: true,
    },
    blockNumber: {
      type: Number,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient queries
TWAPOrderSchema.index({ userAddress: 1, status: 1 });
TWAPOrderSchema.index({ status: 1, nextExecutionTime: 1 });
TWAPOrderSchema.index({ status: 1, chunksLeft: 1 });

export default mongoose.model<ITWAPOrder>("TWAPOrder", TWAPOrderSchema);
