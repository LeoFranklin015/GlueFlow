import { z } from "zod";

// Token validation schema
export const tokenSchema = z.object({
  address: z.string().min(1, "Token address is required"),
  symbol: z.string().min(1, "Token symbol is required"),
  name: z.string().min(1, "Token name is required"),
  decimals: z.number().min(0).max(18),
  logoURI: z.string().url().optional(),
});

// DCA Strategy validation schema
export const dcaStrategySchema = z.object({
  fromToken: z.string().min(1, "From token is required"),
  toToken: z.string().min(1, "To token is required"),
  totalAmount: z.string().min(1, "Total amount is required"),
  installments: z.number().min(1, "At least 1 installment required"),
  intervalSeconds: z.number().min(60, "Minimum interval is 1 minute"),
  minOutput: z.string().min(1, "Minimum output is required"),
});

// Limit Order validation schema
export const limitOrderSchema = z.object({
  type: z.enum(["buy", "sell"]),
  fromToken: z.string().min(1, "From token is required"),
  toToken: z.string().min(1, "To token is required"),
  amount: z.string().min(1, "Amount is required"),
  limitPrice: z.string().min(1, "Limit price is required"),
  expiryTime: z.number().min(Date.now(), "Expiry time must be in the future"),
  minOutput: z.string().min(1, "Minimum output is required"),
});

// Portfolio validation schema
export const portfolioAssetSchema = z.object({
  token: z.string().min(1, "Token is required"),
  targetPercentage: z.number().min(0).max(100, "Percentage must be between 0-100"),
  minSwapAmount: z.string().min(1, "Minimum swap amount is required"),
});

export const portfolioSchema = z.object({
  name: z.string().min(1, "Portfolio name is required"),
  assets: z.array(portfolioAssetSchema).min(2, "At least 2 assets required"),
  rebalanceThreshold: z.number().min(1).max(50, "Threshold must be between 1-50%"),
}).refine(
  (data) => {
    const totalPercentage = data.assets.reduce((sum, asset) => sum + asset.targetPercentage, 0);
    return Math.abs(totalPercentage - 100) < 0.01; // Allow for small floating point errors
  },
  {
    message: "Asset percentages must sum to 100%",
    path: ["assets"],
  }
);