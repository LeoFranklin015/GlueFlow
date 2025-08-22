import mongoose, { Document, Schema } from "mongoose";

export interface ITWAPExecution extends Document {
  orderId: string;
  jobId: string;
  userAddress: string;
  chunkNumber: number;
  totalChunks: number;
  amountPerChunk: string;
  inputToken: string;
  outputToken: string;
  scheduledTime: Date;
  status: "pending" | "executing" | "completed" | "failed";
  executedAt?: Date;
  completedAt?: Date;
  transactionHash?: string;
  gasUsed?: string;
  errorMessage?: string;
  retryCount: number;
  createdAt: Date;
}

const TWAPExecutionSchema = new Schema<ITWAPExecution>({
  orderId: {
    type: String,
    required: true,
    index: true,
  },
  jobId: {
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
  chunkNumber: {
    type: Number,
    required: true,
  },
  totalChunks: {
    type: Number,
    required: true,
  },
  amountPerChunk: {
    type: String,
    required: true,
  },
  inputToken: {
    type: String,
    required: true,
  },
  outputToken: {
    type: String,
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
  executedAt: {
    type: Date,
  },
  completedAt: {
    type: Date,
  },
  transactionHash: {
    type: String,
  },
  gasUsed: {
    type: String,
  },
  errorMessage: {
    type: String,
  },
  retryCount: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Create indexes for better query performance
TWAPExecutionSchema.index({ orderId: 1, chunkNumber: 1 });
TWAPExecutionSchema.index({ userAddress: 1, status: 1 });
TWAPExecutionSchema.index({ status: 1, scheduledTime: 1 });

const TWAPExecution = mongoose.model<ITWAPExecution>(
  "TWAPExecution",
  TWAPExecutionSchema
);

export default TWAPExecution;
