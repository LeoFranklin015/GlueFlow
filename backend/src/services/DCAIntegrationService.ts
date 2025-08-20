import { EventListener, ParsedDCAOrder } from "./EventListener";
import { Scheduler } from "./Scheduler";
import { DatabaseService } from "./DatabaseService";

/**
 * Integration service that connects EventListener and Scheduler
 * Handles the complete workflow from event detection to job scheduling
 */
export class DCAIntegrationService {
  private eventListener: EventListener;
  private scheduler: Scheduler;
  private dbService: DatabaseService;
  private processingOrders: Set<string> = new Set(); // Track orders being processed
  private orderProcessingLocks: Map<string, Promise<void>> = new Map(); // Per-order processing locks

  constructor(eventListener: EventListener, scheduler: Scheduler) {
    this.eventListener = eventListener;
    this.scheduler = scheduler;
    this.dbService = DatabaseService.getInstance();

    // Set up the callback to handle new DCA orders
    this.eventListener.setDCAOrderCallback(this.handleNewDCAOrder.bind(this));

    console.log("🔗 DCA Integration Service initialized");
  }

  /**
   * Handle a new DCA order by scheduling all its installments
   * Now supports true concurrent processing of multiple orders
   */
  private async handleNewDCAOrder(parsedOrder: ParsedDCAOrder): Promise<void> {
    try {
      // Check if we're already processing this specific order
      if (this.processingOrders.has(parsedOrder.orderId)) {
        console.log(
          `⏳ Order ${parsedOrder.orderId} already being processed, skipping...`
        );
        return;
      }

      // Check if there's an existing processing lock for this order
      const existingLock = this.orderProcessingLocks.get(parsedOrder.orderId);
      if (existingLock) {
        console.log(
          `⏳ Order ${parsedOrder.orderId} has existing processing lock, waiting...`
        );
        await existingLock;
        return;
      }

      // Create a processing promise for this order
      const processingPromise = this.processOrder(parsedOrder);
      this.orderProcessingLocks.set(parsedOrder.orderId, processingPromise);

      // Wait for processing to complete
      await processingPromise;
    } catch (error) {
      console.error(
        `❌ Failed to process DCA order ${parsedOrder.orderId}:`,
        error
      );
      throw error;
    } finally {
      // Clean up processing state
      this.processingOrders.delete(parsedOrder.orderId);
      this.orderProcessingLocks.delete(parsedOrder.orderId);
    }
  }

  /**
   * Process a single DCA order (called by handleNewDCAOrder)
   * Optimized for non-blocking concurrent processing
   */
  private async processOrder(parsedOrder: ParsedDCAOrder): Promise<void> {
    // Mark this order as being processed
    this.processingOrders.add(parsedOrder.orderId);

    console.log(`🔄 Processing DCA Order: ${parsedOrder.orderId}`);

    try {
      // Save the DCA order to database (non-blocking)
      const savePromise = this.dbService.saveDCAOrder(parsedOrder);

      // Schedule all installments immediately (non-blocking)
      const jobIds = this.scheduler.scheduleMultipleDCAInstallments(
        parsedOrder.orderId,
        parsedOrder.userAddress,
        parsedOrder.inputToken,
        parsedOrder.outputToken,
        parsedOrder.amountPerInstallment,
        parsedOrder.installmentsLeft,
        parsedOrder.intervalSeconds,
        parsedOrder.nextExecutionTime
      );

      // Wait for database save to complete
      await savePromise;

      // Get the scheduled jobs to create execution records
      const scheduledJobs = jobIds
        .map((jobId) => {
          const jobs = this.scheduler.getActiveJobs();
          return jobs.find((job) => job.jobId === jobId);
        })
        .filter((job) => job !== undefined);

      // Create execution records in database (non-blocking)
      await this.dbService.createExecutionRecords(
        parsedOrder.orderId,
        scheduledJobs
      );

      console.log(
        `✅ Processed DCA Order: ${parsedOrder.orderId} (${jobIds.length} installments)`
      );
    } catch (error) {
      console.error(
        `❌ Error processing DCA order ${parsedOrder.orderId}:`,
        error
      );
      throw error;
    }
  }

  /**
   * Log a detailed summary of the scheduling operation
   */
  private logSchedulingSummary(
    parsedOrder: ParsedDCAOrder,
    jobIds: string[],
    firstExecutionTime: Date
  ): void {
    console.log("\n📊 === DCA Order Scheduling Summary ===");
    console.log(`🆔 Order ID: ${parsedOrder.orderId}`);
    console.log(`👤 User Address: ${parsedOrder.userAddress}`);
    console.log(
      `🔄 Token Pair: ${parsedOrder.inputToken} → ${parsedOrder.outputToken}`
    );
    console.log(`💰 Total Amount: ${parsedOrder.totalAmount}`);
    console.log(`💵 Per Installment: ${parsedOrder.amountPerInstallment}`);
    console.log(`🔢 Installments: ${parsedOrder.installmentsLeft}`);
    console.log(`⏰ Interval: ${parsedOrder.intervalSeconds} seconds`);
    console.log(`📅 First Execution: ${firstExecutionTime.toISOString()}`);
    console.log(`📋 Scheduled Jobs: ${jobIds.length}`);

    // Calculate and display all execution times
    console.log("\n⏰ Execution Schedule:");
    for (let i = 0; i < jobIds.length; i++) {
      const executionTime = new Date(
        firstExecutionTime.getTime() + i * parsedOrder.intervalSeconds * 1000
      );
      console.log(`  ${i + 1}. ${jobIds[i]} → ${executionTime.toISOString()}`);
    }
    console.log("=====================================\n");
  }

  /**
   * Get integration statistics including concurrent processing info
   */
  getIntegrationStats(): {
    eventListener: {
      isWatching: boolean;
      contractAddress: string;
    };
    scheduler: {
      totalJobs: number;
      activeJobs: number;
      inactiveJobs: number;
      uniqueOrders: number;
    };
    concurrentProcessing: {
      currentlyProcessing: number;
      processingQueue: number;
      maxConcurrent: number;
    };
  } {
    return {
      eventListener: {
        isWatching: this.eventListener.isCurrentlyWatching(),
        contractAddress: this.eventListener.getContractAddress(),
      },
      scheduler: this.scheduler.getStats(),
      concurrentProcessing: {
        currentlyProcessing: this.processingOrders.size,
        processingQueue: this.orderProcessingLocks.size,
        maxConcurrent: 10, // Theoretical max concurrent orders
      },
    };
  }

  /**
   * Handle multiple DCA orders efficiently (for testing concurrent processing)
   */
  async handleMultipleOrders(orders: ParsedDCAOrder[]): Promise<void> {
    console.log(`🚀 Processing ${orders.length} DCA orders concurrently...`);

    // Process all orders concurrently
    const processingPromises = orders.map((order) =>
      this.handleNewDCAOrder(order).catch((error) => {
        console.error(`❌ Failed to process order ${order.orderId}:`, error);
        return null; // Don't fail other orders
      })
    );

    // Wait for all orders to complete processing
    const results = await Promise.allSettled(processingPromises);

    const successful = results.filter(
      (r) => r.status === "fulfilled" && r.value !== null
    ).length;
    const failed = results.filter(
      (r) => r.status === "rejected" || r.value === null
    ).length;

    console.log(
      `✅ Concurrent processing complete: ${successful} successful, ${failed} failed`
    );
  }

  /**
   * Start the complete DCA automation system
   */
  async startAutomation(): Promise<void> {
    try {
      console.log("🚀 Starting DCA automation system...");

      if (!this.eventListener.isCurrentlyWatching()) {
        await this.eventListener.startWatching();
        console.log("✅ EventListener started");
      } else {
        console.log("ℹ️  EventListener already running");
      }

      console.log("✅ DCA automation system is now active");
      console.log("👀 Watching for new DCA orders...");
      console.log(
        "📅 Will automatically schedule installments when orders are detected"
      );
    } catch (error) {
      console.error("❌ Failed to start DCA automation system:", error);
      throw error;
    }
  }

  /**
   * Stop the complete DCA automation system
   */
  stopAutomation(): void {
    try {
      console.log("🛑 Stopping DCA automation system...");

      this.eventListener.stopWatching();
      console.log("✅ EventListener stopped");

      this.scheduler.stopAll();
      console.log("✅ All scheduled jobs stopped");

      console.log("✅ DCA automation system stopped");
    } catch (error) {
      console.error("❌ Error stopping DCA automation system:", error);
      throw error;
    }
  }

  /**
   * Cancel all jobs for a specific DCA order
   */
  cancelDCAOrder(orderId: string): number {
    try {
      console.log(`🛑 Cancelling DCA order: ${orderId}`);
      const cancelledCount = this.scheduler.cancelOrderJobs(orderId);
      console.log(`✅ Cancelled ${cancelledCount} jobs for order ${orderId}`);
      return cancelledCount;
    } catch (error) {
      console.error(`❌ Failed to cancel DCA order ${orderId}:`, error);
      throw error;
    }
  }

  /**
   * Get all active jobs for monitoring
   */
  getActiveJobs() {
    return this.scheduler.getActiveJobs();
  }

  /**
   * Get jobs for a specific order
   */
  getOrderJobs(orderId: string) {
    return this.scheduler.getOrderJobs(orderId);
  }
}
