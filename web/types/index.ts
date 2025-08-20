// Core types for the DCA-LO application

export interface Token {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  logoURI?: string;
}

export interface DCAStrategy {
  id: string;
  fromToken: Token;
  toToken: Token;
  totalAmount: string;
  amountPerInstallment: string;
  installmentsTotal: number;
  installmentsRemaining: number;
  intervalSeconds: number;
  nextExecutionTime: Date;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  userAddress: string;
}

export interface LimitOrder {
  id: string;
  type: 'buy' | 'sell';
  fromToken: Token;
  toToken: Token;
  amount: string;
  limitPrice: string;
  currentPrice: string;
  expiryTime: Date;
  minOutput: string;
  status: 'active' | 'filled' | 'expired' | 'cancelled';
  userAddress: string;
}

export interface PortfolioAsset {
  token: Token;
  targetPercentage: number;
  currentAmount: string;
  currentPercentage: number;
  minSwapAmount: string;
}

export interface Portfolio {
  id: string;
  name: string;
  assets: PortfolioAsset[];
  rebalanceThreshold: number;
  totalValue: string;
  drift: number;
  lastRebalance: Date;
  status: 'active' | 'paused';
  userAddress: string;
}

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}