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
   * Check if the DCA order is ready for execution by querying the contract
   */
  private async isOrderReadyForExecution(orderId: string): Promise<boolean> {
    try {
      // Read the order's nextExecutionTime from the contract
      const order = await this.client.readContract({
        address: process.env.DCA_CONTRACT_ADDRESS as `0x`,
        abi: DCA_ABI,
        functionName: "orders",
        args: [orderId],
      });

      const currentTime = Math.floor(Date.now() / 1000);
      console.log("order", order);
      const nextExecutionTime = order[7];

      console.log(
        `⏰ Contract nextExecutionTime: ${nextExecutionTime}, Current time: ${currentTime}`
      );

      return currentTime >= nextExecutionTime;
    } catch (error) {
      console.error(`❌ Failed to check order readiness: ${error}`);
      return false;
    }
  }

  /**
   * Wait until the order is ready for execution
   */
  private async waitForExecutionTime(
    orderId: string,
    maxWaitTime: number = 30000
  ): Promise<boolean> {
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      if (await this.isOrderReadyForExecution(orderId)) {
        return true;
      }

      // Wait 1 second before checking again
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    return false;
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
      const nextExecutionTime = Number(order.nextExecutionTime);
      const timeUntilExecution = nextExecutionTime - currentTime;

      return {
        orderId,
        user: order.user,
        inputToken: order.inputToken,
        outputToken: order.outputToken,
        totalAmount: order.totalAmount.toString(),
        amountPerInstallment: order.amountPerInstallment.toString(),
        installmentsLeft: Number(order.installmentsLeft),
        intervalSeconds: Number(order.intervalSeconds),
        nextExecutionTime: new Date(nextExecutionTime * 1000).toISOString(),
        minOutputPerSwap: order.minOutputPerSwap.toString(),
        outputReceiver: order.outputReceiver,
        currentTime: new Date(currentTime * 1000).toISOString(),
        timeUntilExecution:
          timeUntilExecution > 0
            ? `${timeUntilExecution} seconds`
            : "Ready for execution",
        isReady: timeUntilExecution <= 0,
      };
    } catch (error) {
      console.error(`❌ Failed to get order details: ${error}`);
      return null;
    }
  }

  /**
   * Execute a scheduled DCA order
   * This is a placeholder implementation that logs execution details
   * Future tasks will implement actual blockchain transaction execution
   */
  async executeDCAOrder(job: ScheduledDCAJob): Promise<void> {
    try {
      console.log(`🚀 Executing DCA Order: ${job.orderId}`);

      // Update execution status to executing
      await this.dbService.updateExecutionStart(job.jobId);

      // Check if the order is ready for execution
      if (!(await this.isOrderReadyForExecution(job.orderId))) {
        console.log(
          `⏳ Order ${job.orderId} not ready yet, waiting for execution time...`
        );

        // Wait for the order to be ready (max 30 seconds)
        if (!(await this.waitForExecutionTime(job.orderId, 30000))) {
          throw new Error(
            `Order ${job.orderId} not ready for execution after waiting`
          );
        }

        console.log(`✅ Order ${job.orderId} is now ready for execution`);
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

      // Execute the DCA order on-chain
      const txhash = await keeperWallet.writeContract({
        address: process.env.DCA_CONTRACT_ADDRESS as `0x`,
        abi: DCA_ABI,
        args: [
          job.orderId,
          routerData.data.result.router,
          routerData.data.result.calldata,
        ],
        functionName: "executeDCA",
      });

      console.log(`📝 Transaction submitted: ${txhash}`);

      // Wait for transaction confirmation
      const receipt = await this.client.waitForTransactionReceipt({
        hash: txhash,
      });

      if (receipt.status === "success") {
        // Update execution status to completed
        await this.dbService.updateExecutionSuccess(
          job.jobId,
          txhash,
          receipt.gasUsed?.toString() || "0"
        );
        console.log(`✅ Completed DCA Order: ${job.orderId}`);
      } else {
        throw new Error(`Transaction failed with status: ${receipt.status}`);
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error(`❌ Failed DCA Order: ${job.orderId} - ${errorMessage}`);

      // Update execution status to failed
      await this.dbService.updateExecutionFailure(job.jobId, errorMessage);

      throw error;
    }
  }

  /**
   * Get execution service status
   */
  getStatus(): {
    initialized: boolean;
    ready: boolean;
  } {
    return {
      initialized: this.isInitialized,
      ready: this.isInitialized,
    };
  }

  /**
   * Cleanup resources (for graceful shutdown)
   */
  cleanup(): void {
    console.log("🧹 ExecutionService cleanup completed");
    this.isInitialized = false;
  }
}
