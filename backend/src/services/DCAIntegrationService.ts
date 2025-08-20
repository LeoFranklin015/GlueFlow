import { EventListener, ParsedDCAOrder } from './EventListener';
import { Scheduler } from './Scheduler';

/**
 * Integration service that connects EventListener and Scheduler
 * Handles the complete workflow from event detection to job scheduling
 */
export class DCAIntegrationService {
    private eventListener: EventListener;
    private scheduler: Scheduler;

    constructor(eventListener: EventListener, scheduler: Scheduler) {
        this.eventListener = eventListener;
        this.scheduler = scheduler;

        // Set up the callback to handle new DCA orders
        this.eventListener.setDCAOrderCallback(this.handleNewDCAOrder.bind(this));

        console.log('🔗 DCA Integration Service initialized');
    }

    /**
     * Handle a new DCA order by scheduling all its installments
     */
    private async handleNewDCAOrder(parsedOrder: ParsedDCAOrder): Promise<void> {
        try {
            console.log('🔄 Processing new DCA order for scheduling...');
            console.log(`📋 Order ID: ${parsedOrder.orderId}`);
            console.log(`👤 User: ${parsedOrder.userAddress}`);
            console.log(`💰 Amount per installment: ${parsedOrder.amountPerInstallment}`);
            console.log(`🔢 Total installments: ${parsedOrder.installmentsLeft}`);
            console.log(`⏰ Interval: ${parsedOrder.intervalSeconds} seconds`);

            // Calculate the first execution time
            const firstExecutionTime = parsedOrder.nextExecutionTime;

            // Schedule all installments for this DCA order
            const jobIds = this.scheduler.scheduleMultipleDCAInstallments(
                parsedOrder.orderId,
                parsedOrder.userAddress,
                parsedOrder.inputToken,
                parsedOrder.outputToken,
                parsedOrder.amountPerInstallment,
                parsedOrder.installmentsLeft,
                parsedOrder.intervalSeconds,
                firstExecutionTime
            );

            console.log('✅ Successfully scheduled DCA order');
            console.log(`📅 Scheduled ${jobIds.length} installments`);
            console.log(`🆔 Job IDs: ${jobIds.join(', ')}`);
            console.log(`⏰ First execution: ${firstExecutionTime.toISOString()}`);

            // Log scheduling summary
            this.logSchedulingSummary(parsedOrder, jobIds, firstExecutionTime);

        } catch (error) {
            console.error('❌ Failed to schedule DCA order:', error);
            console.error('📋 Order details:', parsedOrder);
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
        console.log('\n📊 === DCA Order Scheduling Summary ===');
        console.log(`🆔 Order ID: ${parsedOrder.orderId}`);
        console.log(`👤 User Address: ${parsedOrder.userAddress}`);
        console.log(`🔄 Token Pair: ${parsedOrder.inputToken} → ${parsedOrder.outputToken}`);
        console.log(`💰 Total Amount: ${parsedOrder.totalAmount}`);
        console.log(`💵 Per Installment: ${parsedOrder.amountPerInstallment}`);
        console.log(`🔢 Installments: ${parsedOrder.installmentsLeft}`);
        console.log(`⏰ Interval: ${parsedOrder.intervalSeconds} seconds`);
        console.log(`📅 First Execution: ${firstExecutionTime.toISOString()}`);
        console.log(`📋 Scheduled Jobs: ${jobIds.length}`);

        // Calculate and display all execution times
        console.log('\n⏰ Execution Schedule:');
        for (let i = 0; i < jobIds.length; i++) {
            const executionTime = new Date(
                firstExecutionTime.getTime() + i * parsedOrder.intervalSeconds * 1000
            );
            console.log(`  ${i + 1}. ${jobIds[i]} → ${executionTime.toISOString()}`);
        }
        console.log('=====================================\n');
    }

    /**
     * Get integration statistics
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
    } {
        return {
            eventListener: {
                isWatching: this.eventListener.isCurrentlyWatching(),
                contractAddress: this.eventListener.getContractAddress()
            },
            scheduler: this.scheduler.getStats()
        };
    }

    /**
     * Start the complete DCA automation system
     */
    async startAutomation(): Promise<void> {
        try {
            console.log('🚀 Starting DCA automation system...');

            if (!this.eventListener.isCurrentlyWatching()) {
                await this.eventListener.startWatching();
                console.log('✅ EventListener started');
            } else {
                console.log('ℹ️  EventListener already running');
            }

            console.log('✅ DCA automation system is now active');
            console.log('👀 Watching for new DCA orders...');
            console.log('📅 Will automatically schedule installments when orders are detected');

        } catch (error) {
            console.error('❌ Failed to start DCA automation system:', error);
            throw error;
        }
    }

    /**
     * Stop the complete DCA automation system
     */
    stopAutomation(): void {
        try {
            console.log('🛑 Stopping DCA automation system...');

            this.eventListener.stopWatching();
            console.log('✅ EventListener stopped');

            this.scheduler.stopAll();
            console.log('✅ All scheduled jobs stopped');

            console.log('✅ DCA automation system stopped');

        } catch (error) {
            console.error('❌ Error stopping DCA automation system:', error);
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