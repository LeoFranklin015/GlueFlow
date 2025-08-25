import { ScheduledDCAJob, ScheduledTWAPJob } from "./Scheduler";
import { DatabaseService } from "./DatabaseService";
import { keeperWallet } from "../config/blockchain";
import { getQuote } from "./GlueXservice";
import { parseAbi } from "viem";
import { DCA_ABI } from "../abis/DCA";
import { TWAP_ABI } from "../abis/Twap";
import { createPublicClient, http } from "viem";
import { hyperevmMainnet } from "../config/chains";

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
      chain: hyperevmMainnet,
      transport: http(
        process.env.RPC_URL ||
          process.env.HYPEREVM_RPC_URL ||
          "https://rpc.hyperevm.com"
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
        let result;
        if ("installmentNumber" in job) {
          // This is a DCA job
          result = await this.executeDCAOrderInternal(job as ScheduledDCAJob);
        } else if ("chunkNumber" in job) {
          // This is a TWAP job
          result = await this.executeTWAPOrderInternal(job as ScheduledTWAPJob);
        } else {
          throw new Error("Unknown job type");
        }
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
  async executeDCAOrder(job: ScheduledDCAJob): Promise<any> {
    return this.queueTransaction(job);
  }

  /**
   * Execute a TWAP order (public interface)
   */
  async executeTWAPOrder(job: ScheduledTWAPJob): Promise<any> {
    return this.queueTransaction(job);
  }

  /**
   * Internal execution method - let wallet handle nonces automatically
   */
  private async executeDCAOrderInternal(job: ScheduledDCAJob): Promise<any> {
    console.log(`🚀 Executing DCA Order: ${job.orderId}`);

    console.log(job);

    try {
      // Update execution status to started
      await this.dbService.updateExecutionStart(job.jobId);

      // Check if order is ready for execution
      const isReady = await this.isDCAOrderReadyForExecution(job.orderId);
      if (!isReady) {
        throw new Error("DCA order not ready for execution");
      }

      // Get quote from GlueX
      const routerData = await getQuote({
        chainID: "hyperevm",
        inputToken: job.inputToken,
        outputToken: job.outputToken,
        userAddress: process.env.DCA_CONTRACT_ADDRESS as `0x`,
        outputReceiver: job.userAddress,
        inputAmount: job.amountPerInstallment,
      });

      if (!routerData?.data?.result) {
        throw new Error("Failed to get quote from GlueX");
      }

      console.log(
        `🔢 DCA Order ${job.orderId}: Using automatic nonce from wallet`
      );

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
        account: keeperWallet.account,
        chain: hyperevmMainnet,
      });

      console.log(`📝 Transaction submitted: ${txhash}`);

      // Wait for transaction confirmation
      const receipt = await this.client.waitForTransactionReceipt({
        hash: txhash,
      });

      if (receipt.status === "success") {
        // Extract gas usage from receipt
        const gasUsed = receipt.gasUsed
          ? receipt.gasUsed.toString()
          : undefined;

        // Update execution status to completed
        await this.dbService.updateExecutionSuccess(job.jobId, txhash, gasUsed);
        console.log(
          `✅ Completed DCA Order: ${job.orderId} - Gas used: ${gasUsed}`
        );
        return { success: true, txhash, gasUsed };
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
   * Internal execution method for TWAP orders
   */
  private async executeTWAPOrderInternal(job: ScheduledTWAPJob): Promise<any> {
    console.log(`🚀 Executing TWAP Order: ${job.orderId}`);

    console.log(job);

    try {
      // Update execution status to started
      await this.dbService.updateTWAPExecutionStart(job.jobId);

      // Check if order is ready for execution
      const isReady = await this.isTWAPOrderReadyForExecution(job.orderId);
      if (!isReady) {
        throw new Error("TWAP order not ready for execution");
      }

      // Get quote from GlueX
      const routerData = await getQuote({
        chainID: "hyperevm",
        inputToken: job.inputToken,
        outputToken: job.outputToken,
        userAddress: process.env.TWAP_CONTRACT_ADDRESS as `0x`,
        outputReceiver: job.userAddress,
        inputAmount: job.amountPerChunk,
      });

      if (!routerData?.data?.result) {
        throw new Error("Failed to get quote from GlueX");
      }

      console.log(
        `🔢 TWAP Order ${job.orderId}: Using automatic nonce from wallet`
      );

      // Execute the TWAP order on-chain - let wallet handle nonce automatically
      const txhash = await keeperWallet.writeContract({
        address: process.env.TWAP_CONTRACT_ADDRESS as `0x`,
        abi: TWAP_ABI,
        args: [
          job.orderId,
          routerData.data.result.router,
          routerData.data.result.calldata,
        ],
        functionName: "executeTWAP",
        account: keeperWallet.account,
        chain: hyperevmMainnet,
        // No nonce specified - let wallet handle it automatically
      });

      console.log(`📝 Transaction submitted: ${txhash}`);

      // Wait for transaction confirmation
      const receipt = await this.client.waitForTransactionReceipt({
        hash: txhash,
      });

      if (receipt.status === "success") {
        // Extract gas usage from receipt
        const gasUsed = receipt.gasUsed
          ? receipt.gasUsed.toString()
          : undefined;

        // Update execution status to completed
        await this.dbService.updateTWAPExecutionSuccess(
          job.jobId,
          txhash,
          gasUsed
        );
        console.log(
          `✅ Completed TWAP Order: ${job.orderId} - Gas used: ${gasUsed}`
        );
        return { success: true, txhash, gasUsed };
      } else {
        throw new Error("Transaction failed");
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(`❌ Failed TWAP Order: ${job.orderId} - ${errorMessage}`);

      // Update execution status to failed
      await this.dbService.updateTWAPExecutionFailure(job.jobId, errorMessage);

      // Re-throw the error for the scheduler to handle
      throw error;
    }
  }

  /**
   * Check if a DCA order is ready for execution
   */
  private async isDCAOrderReadyForExecution(orderId: string): Promise<boolean> {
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
        `⏰ DCA Contract nextExecutionTime: ${nextExecutionTime}, Current time: ${currentTime}`
      );

      if (currentTime >= nextExecutionTime) {
        console.log(`✅ DCA Order ${orderId} is now ready for execution`);
        return true;
      } else {
        console.log(
          `⏳ DCA Order ${orderId} not ready yet, waiting for execution time...`
        );
        return false;
      }
    } catch (error) {
      console.error(`❌ Error checking DCA order readiness: ${error}`);
      return false;
    }
  }

  /**
   * Check if a TWAP order is ready for execution
   */
  private async isTWAPOrderReadyForExecution(
    orderId: string
  ): Promise<boolean> {
    try {
      const order = await this.client.readContract({
        address: process.env.TWAP_CONTRACT_ADDRESS as `0x`,
        abi: TWAP_ABI,
        functionName: "getOrderInfo",
        args: [orderId],
      });

      const currentTime = Math.floor(Date.now() / 1000);

      // The contract returns: [user, inputToken, outputToken, totalAmount, amountPerChunk, chunksLeft, totalChunks, timeWindow, startTime, endTime, nextExecutionTime, outputReceiver, isActive]
      const nextExecutionTime = Number(order[10]); // nextExecutionTime is at index 10
      const chunksLeft = Number(order[5]); // chunksLeft is at index 5
      const isActive = order[12]; // isActive is at index 12

      console.log(
        `⏰ TWAP Contract nextExecutionTime: ${nextExecutionTime}, Current time: ${currentTime}, Chunks left: ${chunksLeft}, Is active: ${isActive}`
      );

      if (currentTime >= nextExecutionTime && chunksLeft > 0 && isActive) {
        console.log(`✅ TWAP Order ${orderId} is now ready for execution`);
        return true;
      } else {
        console.log(
          `⏳ TWAP Order ${orderId} not ready yet, waiting for execution time...`
        );
        return false;
      }
    } catch (error) {
      console.error(`❌ Error checking TWAP order readiness: ${error}`);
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
