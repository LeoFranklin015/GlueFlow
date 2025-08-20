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

// Interface for job execution callback
export type ExecutionCallback = (job: ScheduledDCAJob) => Promise<void>;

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
  private scheduledJobs: Map<string, ScheduledDCAJob> = new Map();
  private executionCallback?: ExecutionCallback;

  constructor(executionCallback?: ExecutionCallback) {
    this.executionCallback = executionCallback;
    console.log("📅 Scheduler service initialized");
  }

  /**
   * Set the execution callback function
   */
  setExecutionCallback(callback: ExecutionCallback): void {
    this.executionCallback = callback;
  }

  /**
   * Schedule a DCA execution job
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
      cronExpression: "", // Will be set based on scheduling method
      isActive: true,
      createdAt: new Date(),
    };

    try {
      // Calculate delay until execution time
      const now = new Date();
      const delay = executionTime.getTime() - now.getTime();

      if (delay <= 0) {
        // Execute immediately if time has passed

        setTimeout(async () => {
          await this.executeJob(scheduledJob);
        }, 0);
        scheduledJob.cronExpression = "immediate";
      } else if (delay < 60000) {
        // Use setTimeout for delays less than 1 minute (more precise)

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
        // Use cron for longer delays (more than 1 minute)
        const cronExpression = this.dateToCronExpression(executionTime);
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
   * Schedule multiple DCA installments for a single order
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

    // Schedule the first installment immediately
    const firstJobId = this.scheduleDCAExecution(
      orderId,
      userAddress,
      inputToken,
      outputToken,
      amountPerInstallment,
      1,
      totalInstallments,
      firstExecutionTime
    );

    jobIds.push(firstJobId);

    // Schedule subsequent installments with proper delays
    for (let i = 2; i <= totalInstallments; i++) {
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
   * Update a scheduled job's execution time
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

      // Create a new job with updated time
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
  getActiveJobs(): ScheduledDCAJob[] {
    return Array.from(this.scheduledJobs.values()).filter(
      (job) => job.isActive
    );
  }

  /**
   * Get jobs for a specific DCA order
   */
  getOrderJobs(orderId: string): ScheduledDCAJob[] {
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
   * Reschedule a failed job with proper timing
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

      // Reschedule with new execution time
      const newJobId = this.scheduleDCAExecution(
        scheduledJob.orderId,
        scheduledJob.userAddress,
        scheduledJob.inputToken,
        scheduledJob.outputToken,
        scheduledJob.amountPerInstallment,
        scheduledJob.installmentNumber,
        scheduledJob.totalInstallments,
        newExecutionTime
      );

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
   * Execute a scheduled job
   */
  async executeJob(scheduledJob: ScheduledDCAJob): Promise<void> {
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
