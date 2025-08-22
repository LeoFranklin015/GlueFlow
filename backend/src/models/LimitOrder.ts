import mongoose, { Schema, Document } from "mongoose";

export interface ILimitOrder extends Document {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  inputAmount: string;
  limitPrice: string;
  isBuy: boolean;
  expiryBlock?: number;
  status: "active" | "executed" | "cancelled" | "expired";
  createdAt: Date;
  updatedAt: Date;
  transactionHash?: string; // For the original order creation transaction
  blockNumber?: number;
  executedAt?: Date;
  executionTransactionHash?: string;
  outputAmount?: string;
  executedPrice?: string;
  keeper?: string;
}

const LimitOrderSchema: Schema = new Schema(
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
    inputAmount: {
      type: String,
      required: true,
    },
    limitPrice: {
      type: String,
      required: true,
    },
    isBuy: {
      type: Boolean,
      required: true,
    },
    expiryBlock: {
      type: Number,
      sparse: true,
    },
    status: {
      type: String,
      enum: ["active", "executed", "cancelled", "expired"],
      default: "active",
      index: true,
    },
    transactionHash: {
      type: String,
      sparse: true,
    },
    blockNumber: {
      type: Number,
      sparse: true,
    },
    executedAt: {
      type: Date,
      sparse: true,
    },
    executionTransactionHash: {
      type: String,
      sparse: true,
    },
    outputAmount: {
      type: String,
      sparse: true,
    },
    executedPrice: {
      type: String,
      sparse: true,
    },
    keeper: {
      type: String,
      sparse: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient queries
LimitOrderSchema.index({ userAddress: 1, status: 1 });
LimitOrderSchema.index({ status: 1, createdAt: 1 });
LimitOrderSchema.index({ inputToken: 1, outputToken: 1 });
LimitOrderSchema.index({ isBuy: 1, status: 1 });

export default mongoose.model<ILimitOrder>("LimitOrder", LimitOrderSchema);
