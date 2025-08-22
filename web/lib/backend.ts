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
