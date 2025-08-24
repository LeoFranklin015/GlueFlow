import * as cron from "node-cron";

// Interface for scheduled DCA execution jobs
export interface ScheduledDCAJob {
  jobId: string;
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  amountPerInstallment: string;
  installmentNumber: number;
  totalInstallments: number;
  nextExecutionTime: Date;
  cronExpression: string;
  isActive: boolean;
  createdAt: Date;
}

// Interface for scheduled TWAP execution jobs
export interface ScheduledTWAPJob {
  jobId: string;
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  amountPerChunk: string;
  chunkNumber: number;
  totalChunks: number;
  timeWindow: number;
  nextExecutionTime: Date;
  cronExpression: string;
  isActive: boolean;
  createdAt: Date;
}

// Interface for job execution callback - can handle both DCA and TWAP jobs
export type ExecutionCallback = (
  job: ScheduledDCAJob | ScheduledTWAPJob
) => Promise<void>;

// Union type for different task types
type SchedulerTask =
  | cron.ScheduledTask
  | {
      stop: () => void;
      start: () => void;
      destroy: () => void;
    };

export class Scheduler {
  private jobs: Map<string, SchedulerTask> = new Map();
  private scheduledJobs: Map<string, ScheduledDCAJob | ScheduledTWAPJob> =
    new Map();
  private executionCallback?: ExecutionCallback;
  private retryCounts: Map<string, number> = new Map(); // Track retry counts per job

  constructor(executionCallback?: ExecutionCallback) {
    this.executionCallback = executionCallback;
    console.log("📅 Scheduler service initialized");
  }

  /**
   * Get retry count for a job
   */
  private getRetryCount(jobId: string): number {
    return this.retryCounts.get(jobId) || 0;
  }

  /**
   * Increment retry count for a job
   */
  private incrementRetryCount(jobId: string): void {
    const currentCount = this.getRetryCount(jobId);
    this.retryCounts.set(jobId, currentCount + 1);
  }

  /**
   * Clear retry count for a job (when it succeeds)
   */
  private clearRetryCount(jobId: string): void {
    this.retryCounts.delete(jobId);
  }

  /**
   * Set the execution callback function
   */
  setExecutionCallback(callback: ExecutionCallback): void {
    this.executionCallback = callback;
  }

  /**
   * Schedule multiple DCA installments for a single order
   * Optimized for concurrent processing without artificial delays
   */
  scheduleMultipleDCAInstallments(
    orderId: string,
    userAddress: string,
    inputToken: string,
    outputToken: string,
    amountPerInstallment: string,
    totalInstallments: number,
    intervalSeconds: number,
    firstExecutionTime: Date
  ): string[] {
    const jobIds: string[] = [];

    // Schedule all installments efficiently without blocking
    for (let i = 1; i <= totalInstallments; i++) {
      // Calculate execution time relative to the first execution
      const executionTime = new Date(
        firstExecutionTime.getTime() + (i - 1) * intervalSeconds * 1000
      );

      const jobId = this.scheduleDCAExecution(
        orderId,
        userAddress,
        inputToken,
        outputToken,
        amountPerInstallment,
        i,
        totalInstallments,
        executionTime
      );

      jobIds.push(jobId);
    }

    console.log(
      `📋 Scheduled ${totalInstallments} installments for Order ${orderId}`
    );
    console.log(`⏰ First execution: ${firstExecutionTime.toISOString()}`);
    console.log(
      `⏰ Last execution: ${new Date(
        firstExecutionTime.getTime() +
          (totalInstallments - 1) * intervalSeconds * 1000
      ).toISOString()}`
    );

    return jobIds;
  }

  /**
   * Schedule multiple TWAP chunks for a single order
   * Optimized for concurrent processing without artificial delays
   */
  scheduleMultipleTWAPChunks(
    orderId: string,
    userAddress: string,
    inputToken: string,
    outputToken: string,
    amountPerChunk: string,
    totalChunks: number,
    timeWindow: number,
    firstExecutionTime: Date
  ): string[] {
    const jobIds: string[] = [];

    // Calculate chunk interval
    const chunkInterval = timeWindow / totalChunks;

    // Schedule all chunks efficiently without blocking
    for (let i = 1; i <= totalChunks; i++) {
      // Calculate execution time relative to the first execution
      const executionTime = new Date(
        firstExecutionTime.getTime() + (i - 1) * chunkInterval * 1000
      );

      const jobId = this.scheduleTWAPExecution(
        orderId,
        userAddress,
        inputToken,
        outputToken,
        amountPerChunk,
        i,
        totalChunks,
        timeWindow,
        executionTime
      );

      jobIds.push(jobId);
    }

    console.log(`📋 Scheduled ${totalChunks} chunks for TWAP Order ${orderId}`);
    console.log(`⏰ First execution: ${firstExecutionTime.toISOString()}`);
    console.log(
      `⏰ Last execution: ${new Date(
        firstExecutionTime.getTime() + (totalChunks - 1) * chunkInterval * 1000
      ).toISOString()}`
    );

    return jobIds;
  }

  /**
   * Schedule a DCA execution job with optimized non-blocking approach
   */
  scheduleDCAExecution(
    orderId: string,
    userAddress: string,
    inputToken: string,
    outputToken: string,
    amountPerInstallment: string,
    installmentNumber: number,
    totalInstallments: number,
    executionTime: Date
  ): string {
    const jobId = `dca_${orderId}_${installmentNumber}`;

    const scheduledJob: ScheduledDCAJob = {
      jobId,
      orderId,
      userAddress,
      inputToken,
      outputToken,
      amountPerInstallment,
      installmentNumber,
      totalInstallments,
      nextExecutionTime: executionTime,
      cronExpression: "",
      isActive: true,
      createdAt: new Date(),
    };

    try {
      // Calculate delay until execution time
      const now = new Date();
      const delay = executionTime.getTime() - now.getTime();

      if (delay <= 0) {
        // Execute immediately if time has passed - use setImmediate for non-blocking
        setImmediate(async () => {
          await this.executeJob(scheduledJob);
        });
        scheduledJob.cronExpression = "immediate";
      } else if (delay < 60000) {
        // Use setTimeout for delays less than 1 minute (more precise and non-blocking)
        const timeoutId = setTimeout(async () => {
          await this.executeJob(scheduledJob);
        }, delay);

        // Store timeout ID in a way that can be cancelled
        this.jobs.set(jobId, {
          stop: () => clearTimeout(timeoutId),
          start: () => {}, // No-op for setTimeout
          destroy: () => clearTimeout(timeoutId),
        });
        scheduledJob.cronExpression = `setTimeout:${delay}ms`;
      } else {
        // Use cron for longer delays (more than 1 minute) - non-blocking
        const cronExpression = this.dateToCronExpression(executionTime);

        // Create cron job asynchronously to avoid blocking
        setImmediate(() => {
          const task = cron.schedule(
            cronExpression,
            async () => {
              await this.executeJob(scheduledJob);
            },
            {
              scheduled: false,
              timezone: "UTC",
            }
          );

          this.jobs.set(jobId, task);
          task.start();
        });

        scheduledJob.cronExpression = cronExpression;
      }

      // Store the scheduled job
      this.scheduledJobs.set(jobId, scheduledJob);

      console.log(
        `✅ Scheduled Order ${orderId} (${installmentNumber}/${totalInstallments})`
      );

      return jobId;
    } catch (error) {
      console.error(`❌ Failed to schedule DCA job ${jobId}:`, error);
      throw error;
    }
  }

  /**
   * Schedule a TWAP execution job with optimized non-blocking approach
   */
  scheduleTWAPExecution(
    orderId: string,
    userAddress: string,
    inputToken: string,
    outputToken: string,
    amountPerChunk: string,
    chunkNumber: number,
    totalChunks: number,
    timeWindow: number,
    executionTime: Date
  ): string {
    const jobId = `twap_${orderId}_${chunkNumber}`;

    const scheduledJob: ScheduledTWAPJob = {
      jobId,
      orderId,
      userAddress,
      inputToken,
      outputToken,
      amountPerChunk,
      chunkNumber,
      totalChunks,
      timeWindow,
      nextExecutionTime: executionTime,
      cronExpression: "",
      isActive: true,
      createdAt: new Date(),
    };

    try {
      // Calculate delay until execution time
      const now = new Date();
      const delay = executionTime.getTime() - now.getTime();

      if (delay <= 0) {
        // Execute immediately if time has passed - use setImmediate for non-blocking
        setImmediate(async () => {
          await this.executeJob(scheduledJob);
        });
        scheduledJob.cronExpression = "immediate";
      } else if (delay < 60000) {
        // Use setTimeout for delays less than 1 minute (more precise and non-blocking)
        const timeoutId = setTimeout(async () => {
          await this.executeJob(scheduledJob);
        }, delay);

        // Store timeout ID in a way that can be cancelled
        this.jobs.set(jobId, {
          stop: () => clearTimeout(timeoutId),
          start: () => {}, // No-op for setTimeout
          destroy: () => clearTimeout(timeoutId),
        });
        scheduledJob.cronExpression = `setTimeout:${delay}ms`;
      } else {
        // Use cron for longer delays (more than 1 minute) - non-blocking
        const cronExpression = this.dateToCronExpression(executionTime);

        // Create cron job asynchronously to avoid blocking
        setImmediate(() => {
          const task = cron.schedule(
            cronExpression,
            async () => {
              await this.executeJob(scheduledJob);
            },
            {
              scheduled: false,
              timezone: "UTC",
            }
          );

          this.jobs.set(jobId, task);
          task.start();
        });

        scheduledJob.cronExpression = cronExpression;
      }

      // Store the scheduled job
      this.scheduledJobs.set(jobId, scheduledJob);

      console.log(
        `✅ Scheduled TWAP Order ${orderId} (${chunkNumber}/${totalChunks})`
      );

      return jobId;
    } catch (error) {
      console.error(`❌ Failed to schedule TWAP job ${jobId}:`, error);
      throw error;
    }
  }

  /**
   * Cancel a scheduled job
   */
  cancelJob(jobId: string): boolean {
    try {
      const task = this.jobs.get(jobId);
      const scheduledJob = this.scheduledJobs.get(jobId);

      if (task && scheduledJob) {
        // Handle both cron jobs and setTimeout-based jobs
        if ("stop" in task && typeof task.stop === "function") {
          task.stop();
        }
        if ("destroy" in task && typeof task.destroy === "function") {
          task.destroy();
        }

        // Mark as inactive
        scheduledJob.isActive = false;

        this.jobs.delete(jobId);
        console.log(`🛑 Cancelled scheduled job: ${jobId}`);
        return true;
      } else {
        console.log(`⚠️  Job not found: ${jobId}`);
        return false;
      }
    } catch (error) {
      console.error(`❌ Failed to cancel job ${jobId}:`, error);
      return false;
    }
  }

  /**
   * Cancel all jobs for a specific DCA order
   */
  cancelOrderJobs(orderId: string): number {
    let cancelledCount = 0;

    for (const [jobId, scheduledJob] of this.scheduledJobs.entries()) {
      if (scheduledJob.orderId === orderId && scheduledJob.isActive) {
        if (this.cancelJob(jobId)) {
          cancelledCount++;
        }
      }
    }

    console.log(`🛑 Cancelled ${cancelledCount} jobs for DCA Order ${orderId}`);
    return cancelledCount;
  }

  /**
   * Update a scheduled job's execution time (handles both DCA and TWAP jobs)
   */
  updateJobSchedule(jobId: string, newExecutionTime: Date): boolean {
    try {
      const scheduledJob = this.scheduledJobs.get(jobId);

      if (!scheduledJob || !scheduledJob.isActive) {
        console.log(`⚠️  Job not found or inactive: ${jobId}`);
        return false;
      }

      // Cancel the existing job
      this.cancelJob(jobId);

      // Create a new job with updated time based on job type
      if ("installmentNumber" in scheduledJob) {
        // This is a DCA job
        this.scheduleDCAExecution(
          scheduledJob.orderId,
          scheduledJob.userAddress,
          scheduledJob.inputToken,
          scheduledJob.outputToken,
          scheduledJob.amountPerInstallment,
          scheduledJob.installmentNumber,
          scheduledJob.totalInstallments,
          newExecutionTime
        );
      } else if ("chunkNumber" in scheduledJob) {
        // This is a TWAP job
        this.scheduleTWAPExecution(
          scheduledJob.orderId,
          scheduledJob.userAddress,
          scheduledJob.inputToken,
          scheduledJob.outputToken,
          scheduledJob.amountPerChunk,
          scheduledJob.chunkNumber,
          scheduledJob.totalChunks,
          scheduledJob.timeWindow,
          newExecutionTime
        );
      } else {
        throw new Error(`Unknown job type for job ${jobId}`);
      }

      console.log(
        `🔄 Updated schedule for job ${jobId} to ${newExecutionTime.toISOString()}`
      );
      return true;
    } catch (error) {
      console.error(`❌ Failed to update job schedule ${jobId}:`, error);
      return false;
    }
  }

  /**
   * Get all active scheduled jobs
   */
  getActiveJobs(): (ScheduledDCAJob | ScheduledTWAPJob)[] {
    return Array.from(this.scheduledJobs.values()).filter(
      (job) => job.isActive
    );
  }

  /**
   * Get jobs for a specific order (both DCA and TWAP)
   */
  getOrderJobs(orderId: string): (ScheduledDCAJob | ScheduledTWAPJob)[] {
    return Array.from(this.scheduledJobs.values()).filter(
      (job) => job.orderId === orderId && job.isActive
    );
  }

  /**
   * Get scheduler statistics
   */
  getStats(): {
    totalJobs: number;
    activeJobs: number;
    inactiveJobs: number;
    uniqueOrders: number;
  } {
    const allJobs = Array.from(this.scheduledJobs.values());
    const activeJobs = allJobs.filter((job) => job.isActive);
    const uniqueOrders = new Set(allJobs.map((job) => job.orderId)).size;

    return {
      totalJobs: allJobs.length,
      activeJobs: activeJobs.length,
      inactiveJobs: allJobs.length - activeJobs.length,
      uniqueOrders,
    };
  }

  /**
   * Stop all scheduled jobs (for graceful shutdown)
   */
  stopAll(): void {
    console.log("🛑 Stopping all scheduled jobs...");

    for (const [jobId, task] of this.jobs.entries()) {
      try {
        // Handle both cron jobs and setTimeout-based jobs
        if ("stop" in task && typeof task.stop === "function") {
          task.stop();
        }
        if ("destroy" in task && typeof task.destroy === "function") {
          task.destroy();
        }
        console.log(`✅ Stopped job: ${jobId}`);
      } catch (error) {
        console.error(`❌ Error stopping job ${jobId}:`, error);
      }
    }

    // Mark all jobs as inactive
    for (const scheduledJob of this.scheduledJobs.values()) {
      scheduledJob.isActive = false;
    }

    this.jobs.clear();
    console.log("✅ All scheduled jobs stopped");
  }

  /**
   * Reschedule a failed job with proper timing (handles both DCA and TWAP jobs)
   */
  rescheduleJob(jobId: string, newExecutionTime: Date): boolean {
    try {
      const scheduledJob = this.scheduledJobs.get(jobId);
      if (!scheduledJob) {
        console.error(`❌ Job ${jobId} not found for rescheduling`);
        return false;
      }

      // Cancel the existing job
      this.cancelJob(jobId);

      let newJobId: string;

      // Check job type and reschedule accordingly
      if ("installmentNumber" in scheduledJob) {
        // This is a DCA job
        newJobId = this.scheduleDCAExecution(
          scheduledJob.orderId,
          scheduledJob.userAddress,
          scheduledJob.inputToken,
          scheduledJob.outputToken,
          scheduledJob.amountPerInstallment,
          scheduledJob.installmentNumber,
          scheduledJob.totalInstallments,
          newExecutionTime
        );
      } else if ("chunkNumber" in scheduledJob) {
        // This is a TWAP job
        newJobId = this.scheduleTWAPExecution(
          scheduledJob.orderId,
          scheduledJob.userAddress,
          scheduledJob.inputToken,
          scheduledJob.outputToken,
          scheduledJob.amountPerChunk,
          scheduledJob.chunkNumber,
          scheduledJob.totalChunks,
          scheduledJob.timeWindow,
          newExecutionTime
        );
      } else {
        throw new Error(`Unknown job type for job ${jobId}`);
      }

      console.log(
        `🔄 Rescheduled job ${jobId} -> ${newJobId} for ${newExecutionTime.toISOString()}`
      );
      return true;
    } catch (error) {
      console.error(`❌ Failed to reschedule job ${jobId}:`, error);
      return false;
    }
  }

  /**
   * Execute a scheduled job (handles both DCA and TWAP jobs)
   */
  async executeJob(
    scheduledJob: ScheduledDCAJob | ScheduledTWAPJob
  ): Promise<void> {
    try {
      console.log(`🚀 Executing scheduled job: ${scheduledJob.jobId}`);

      if (this.executionCallback) {
        await this.executionCallback(scheduledJob);
      } else {
        console.warn(
          `⚠️ No execution callback set for job ${scheduledJob.jobId}`
        );
      }

      // Mark job as completed
      scheduledJob.isActive = false;
      this.scheduledJobs.set(scheduledJob.jobId, scheduledJob);
      this.clearRetryCount(scheduledJob.jobId); // Clear retry count on success

      console.log(`✅ Job ${scheduledJob.jobId} executed successfully`);
    } catch (error) {
      console.error(`❌ Error executing job ${scheduledJob.jobId}:`, error);

      // Check if it's a timing error and reschedule if possible
      if (error instanceof Error && error.message.includes("Too early")) {
        console.log(
          `⏰ Timing error detected, attempting to reschedule job ${scheduledJob.jobId}`
        );

        // Calculate new execution time (add 5 seconds buffer)
        const newExecutionTime = new Date(Date.now() + 5000);

        if (this.rescheduleJob(scheduledJob.jobId, newExecutionTime)) {
          console.log(
            `✅ Job ${
              scheduledJob.jobId
            } rescheduled for ${newExecutionTime.toISOString()}`
          );
          return;
        }
      }

      // Handle contract timing errors more gracefully
      if (
        error instanceof Error &&
        error.message.includes("not ready for execution")
      ) {
        console.log(
          `⏰ Contract timing error detected, rescheduling job ${scheduledJob.jobId} with longer delay`
        );

        // Calculate new execution time (add 30 seconds buffer for contract sync)
        const newExecutionTime = new Date(Date.now() + 30000);

        if (this.rescheduleJob(scheduledJob.jobId, newExecutionTime)) {
          console.log(
            `✅ Job ${
              scheduledJob.jobId
            } rescheduled for ${newExecutionTime.toISOString()} due to contract timing`
          );
          return;
        }
      }

      // Handle other errors with exponential backoff
      if (
        error instanceof Error &&
        !error.message.includes("Too early") &&
        !error.message.includes("not ready for execution")
      ) {
        const retryCount = this.getRetryCount(scheduledJob.jobId);
        const maxRetries = 3;

        if (retryCount < maxRetries) {
          console.log(
            `🔄 Other error detected, rescheduling job ${scheduledJob.jobId} with backoff`
          );

          // Calculate backoff delay: 5s, 10s, 20s
          const backoffDelay = Math.min(5000 * Math.pow(2, retryCount), 20000);
          const newExecutionTime = new Date(Date.now() + backoffDelay);

          if (this.rescheduleJob(scheduledJob.jobId, newExecutionTime)) {
            this.incrementRetryCount(scheduledJob.jobId);
            console.log(
              `✅ Job ${
                scheduledJob.jobId
              } rescheduled for ${newExecutionTime.toISOString()}`
            );
            return;
          }
        } else {
          console.log(
            `❌ Job ${scheduledJob.jobId} exceeded max retries (${maxRetries}), marking as failed`
          );
        }
      }

      // Mark job as failed
      scheduledJob.isActive = false;
      this.scheduledJobs.set(scheduledJob.jobId, scheduledJob);

      throw error;
    }
  }

  /**
   * Convert a Date to a cron expression for one-time execution
   */
  private dateToCronExpression(date: Date): string {
    const minute = date.getUTCMinutes();
    const hour = date.getUTCHours();
    const day = date.getUTCDate();
    const month = date.getUTCMonth() + 1; // Month is 0-indexed
    const year = date.getUTCFullYear();

    // Cron expression: minute hour day month dayOfWeek
    // For one-time execution, we use specific values
    return `${minute} ${hour} ${day} ${month} *`;
  }
}
