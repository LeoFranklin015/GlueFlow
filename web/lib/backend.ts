export const backendURL = "http://localhost:3001";

export interface DCAOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerInstallment: string;
  installmentsLeft: number;
  totalInstallments: number;
  intervalSeconds: number;
  nextExecutionTime: string;
  status: "active" | "completed" | "cancelled" | "failed";
  installments: {
    installmentNumber: number;
    scheduledTime: string;
    status: "pending" | "executing" | "completed" | "failed";
    transactionHash?: string;
    executedAt?: string;
    completedAt?: string;
    gasUsed?: string;
    errorMessage?: string;
  }[];
  completedInstallments: number;
  createdAt: string;
  updatedAt: string;
  transactionHash?: string;
  blockNumber?: number;
}

export interface TWAPOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerChunk: string;
  chunksLeft: number;
  totalChunks: number;
  timeWindow: number;
  startTime: string;
  endTime: string;
  nextExecutionTime: string;
  outputReceiver: string;
  status: "active" | "completed" | "cancelled" | "failed";
  chunks: {
    chunkNumber: number;
    scheduledTime: string;
    status: "pending" | "executing" | "completed" | "failed";
    transactionHash?: string;
    executedAt?: string;
    completedAt?: string;
    gasUsed?: string;
    errorMessage?: string;
    inputAmount?: string;
    outputAmount?: string;
  }[];
  completedChunks: number;
  createdAt: string;
  updatedAt: string;
  transactionHash?: string;
  blockNumber?: number;
}

export interface LimitOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  inputAmount: string;
  limitPrice: string;
  isBuy: boolean;
  expiryBlock: number;
  executed: boolean;
  status: "active" | "executed" | "cancelled" | "expired";
  createdAt: string;
  updatedAt: string;
  transactionHash?: string;
  blockNumber?: number;
}

export const fetchUserDCAOrders = async (
  userAddress: string,
  status?: string
): Promise<DCAOrder[]> => {
  try {
    const url = status
      ? `${backendURL}/api/orders/${userAddress}?status=${status}`
      : `${backendURL}/api/orders/${userAddress}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const orders = await response.json();
    return orders;
  } catch (error) {
    console.error("Failed to fetch DCA orders:", error);
    return [];
  }
};

export const fetchUserTWAPOrders = async (
  userAddress: string,
  status?: string
): Promise<TWAPOrder[]> => {
  try {
    const url = status
      ? `${backendURL}/api/twap-orders/${userAddress}?status=${status}`
      : `${backendURL}/api/twap-orders/${userAddress}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const orders = await response.json();
    return orders;
  } catch (error) {
    console.error("Failed to fetch TWAP orders:", error);
    return [];
  }
};

export const fetchUserLimitOrders = async (
  userAddress: string,
  status?: string
): Promise<LimitOrder[]> => {
  try {
    const url = status
      ? `${backendURL}/api/limit-orders/${userAddress}?status=${status}`
      : `${backendURL}/api/limit-orders/${userAddress}`;

    const response = await fetch(url);

    if (!response.ok) {
      // If the endpoint doesn't exist (404) or other errors, return empty array
      if (response.status === 404) {
        console.warn("Limit orders endpoint not found, returning empty array");
        return [];
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const orders = await response.json();
    // Ensure we return an array
    return Array.isArray(orders) ? orders : [];
  } catch (error) {
    console.error("Failed to fetch limit orders:", error);
    return [];
  }
};
