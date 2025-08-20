import { ScheduledDCAJob } from "./Scheduler";
import { DatabaseService } from "./DatabaseService";
import { keeperWallet } from "../config/blockchain";
import { getQuote } from "./GlueXservice";
import { parseAbi } from "viem";
import { DCA_ABI } from "../abis/DCA";
import { createPublicClient, http } from "viem";
import { arbitrumSepolia } from "viem/chains";

/**
 * DCA Execution Service
 * Handles the execution of scheduled DCA orders
 * This is a placeholder implementation that will be expanded in future tasks
 */
export class ExecutionService {
  private isInitialized: boolean = false;
  private dbService: DatabaseService;
  private client: any;
  private transactionQueue: Array<{
    job: any;
    resolve: Function;
    reject: Function;
  }> = [];
  private isProcessingQueue: boolean = false;

  constructor() {
    this.isInitialized = true;
    this.dbService = DatabaseService.getInstance();

    // Initialize blockchain client for reading contract state
    this.client = createPublicClient({
      chain: arbitrumSepolia,
      transport: http(
        process.env.RPC_URL || "https://sepolia-rollup.arbitrum.io/rpc"
      ),
    });

    console.log("⚡ ExecutionService initialized");
  }

  /**
   * Queue a transaction for execution to prevent conflicts
   */
  private async queueTransaction(job: any): Promise<any> {
    return new Promise((resolve, reject) => {
      this.transactionQueue.push({ job, resolve, reject });
      this.processQueue();
    });
  }

  /**
   * Process the transaction queue sequentially
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessingQueue || this.transactionQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.transactionQueue.length > 0) {
      const { job, resolve, reject } = this.transactionQueue.shift()!;

      try {
        const result = await this.executeDCAOrderInternal(job);
        resolve(result);
      } catch (error) {
        reject(error);
      }

      // Small delay between transactions to ensure stability
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    this.isProcessingQueue = false;
  }

  /**
   * Execute a DCA order (public interface)
   */
  async executeDCAOrder(job: any): Promise<any> {
    return this.queueTransaction(job);
  }

  /**
   * Internal execution method - let wallet handle nonces automatically
   */
  private async executeDCAOrderInternal(job: any): Promise<any> {
    console.log(`🚀 Executing DCA Order: ${job.orderId}`);

    try {
      // Update execution status to started
      await this.dbService.updateExecutionStart(job.jobId);

      // Check if order is ready for execution
      const isReady = await this.isOrderReadyForExecution(job.orderId);
      if (!isReady) {
        throw new Error("Order not ready for execution");
      }

      // Get quote from GlueX
      const routerData = await getQuote({
        chainID: "arbitrum",
        inputToken: "0xaf88d065e77c8cc2239327c5edb3a432268e5831",
        outputToken: "0x912ce59144191c1204e64559fe8253a0e49e6548",
        userAddress: "0x5A4830885f12438E00D8f4d98e9Fe083e707698C",
        outputReceiver: "0x5A4830885f12438E00D8f4d98e9Fe083e707698C",
        inputAmount: "1000",
      });

      if (!routerData?.data?.result) {
        throw new Error("Failed to get quote from GlueX");
      }

      console.log(`🔢 Order ${job.orderId}: Using automatic nonce from wallet`);

      // Execute the DCA order on-chain - let wallet handle nonce automatically
      const txhash = await keeperWallet.writeContract({
        address: process.env.DCA_CONTRACT_ADDRESS as `0x`,
        abi: DCA_ABI,
        args: [
          job.orderId,
          routerData.data.result.router,
          routerData.data.result.calldata,
        ],
        functionName: "executeDCA",
        // No nonce specified - let wallet handle it automatically
      });

      console.log(`📝 Transaction submitted: ${txhash}`);

      // Wait for transaction confirmation
      const receipt = await this.client.waitForTransactionReceipt({
        hash: txhash,
      });

      if (receipt.status === "success") {
        // Update execution status to completed
        await this.dbService.updateExecutionSuccess(job.jobId, txhash);
        console.log(`✅ Completed DCA Order: ${job.orderId}`);
        return { success: true, txhash };
      } else {
        throw new Error("Transaction failed");
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(`❌ Failed DCA Order: ${job.orderId} - ${errorMessage}`);

      // Update execution status to failed
      await this.dbService.updateExecutionFailure(job.jobId, errorMessage);

      // Re-throw the error for the scheduler to handle
      throw error;
    }
  }

  /**
   * Check if an order is ready for execution
   */
  private async isOrderReadyForExecution(orderId: string): Promise<boolean> {
    try {
      const order = await this.client.readContract({
        address: process.env.DCA_CONTRACT_ADDRESS as `0x`,
        abi: DCA_ABI,
        functionName: "orders",
        args: [orderId],
      });

      const currentTime = Math.floor(Date.now() / 1000);

      // The contract returns an array, not an object
      // Based on the logs, nextExecutionTime is at index 7
      const nextExecutionTime = Number(order[7]);

      console.log(
        `⏰ Contract nextExecutionTime: ${nextExecutionTime}, Current time: ${currentTime}`
      );

      if (currentTime >= nextExecutionTime) {
        console.log(`✅ Order ${orderId} is now ready for execution`);
        return true;
      } else {
        console.log(
          `⏳ Order ${orderId} not ready yet, waiting for execution time...`
        );
        return false;
      }
    } catch (error) {
      console.error(`❌ Error checking order readiness: ${error}`);
      return false;
    }
  }

  /**
   * Get detailed order information from the contract for debugging
   */
  async getOrderDetails(orderId: string): Promise<any> {
    try {
      const order = await this.client.readContract({
        address: process.env.DCA_CONTRACT_ADDRESS as `0x`,
        abi: DCA_ABI,
        functionName: "orders",
        args: [orderId],
      });

      const currentTime = Math.floor(Date.now() / 1000);

      // The contract returns an array, not an object
      // Based on the contract structure: [user, inputToken, outputToken, totalAmount, amountPerInstallment, installmentsLeft, intervalSeconds, nextExecutionTime, minOutputPerSwap, outputReceiver]
      const nextExecutionTime = Number(order[7]);
      const timeUntilExecution = nextExecutionTime - currentTime;

      return {
        orderId,
        user: order[0],
        inputToken: order[1],
        outputToken: order[2],
        totalAmount: order[3].toString(),
        amountPerInstallment: order[4].toString(),
        installmentsLeft: Number(order[5]),
        intervalSeconds: Number(order[6]),
        nextExecutionTime: new Date(nextExecutionTime * 1000).toISOString(),
        minOutputPerSwap: order[8].toString(),
        outputReceiver: order[9],
        currentTime: new Date(currentTime * 1000).toISOString(),
        timeUntilExecution,
        isReady: timeUntilExecution <= 0,
      };
    } catch (error) {
      console.error(`❌ Error getting order details: ${error}`);
      return null;
    }
  }

  /**
   * Get execution service statistics
   */
  getStats(): any {
    return {
      isInitialized: this.isInitialized,
      transactionQueueLength: this.transactionQueue.length,
      isProcessingQueue: this.isProcessingQueue,
    };
  }

  /**
   * Cleanup resources (for graceful shutdown)
   */
  cleanup(): void {
    console.log("🧹 ExecutionService cleanup completed");
    this.isInitialized = false;

    // Clear any pending transactions
    this.transactionQueue = [];
    this.isProcessingQueue = false;
  }
}
