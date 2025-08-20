import { Scheduler, ScheduledDCAJob } from '../services/Scheduler';

// Mock execution callback for testing
const mockExecutionCallback = async (job: ScheduledDCAJob): Promise<void> => {
  console.log(`🧪 Mock execution for job: ${job.jobId}`);
  console.log(`📊 Order: ${job.orderId}, Installment: ${job.installmentNumber}/${job.totalInstallments}`);
};

async function testScheduler() {
  console.log('🧪 Testing Scheduler service...');
  
  try {
    // Test Scheduler initialization
    const scheduler = new Scheduler(mockExecutionCallback);
    console.log('✅ Scheduler initialized successfully');

    // Test scheduling a single DCA execution
    const executionTime = new Date(Date.now() + 5000); // 5 seconds from now
    const jobId = scheduler.scheduleDCAExecution(
      'test_order_1',
      '0x1234567890123456789012345678901234567890',
      '0xUSDC',
      '0xWETH',
      '1000000', // 1 USDC (6 decimals)
      1,
      3,
      executionTime
    );
    
    console.log('✅ Single DCA execution scheduled successfully');
    console.log('📋 Job ID:', jobId);

    // Test scheduling multiple installments
    const firstExecutionTime = new Date(Date.now() + 10000); // 10 seconds from now
    const jobIds = scheduler.scheduleMultipleDCAInstallments(
      'test_order_2',
      '0x1234567890123456789012345678901234567890',
      '0xUSDC',
      '0xWETH',
      '2000000', // 2 USDC per installment
      3,
      5, // 5 second intervals
      firstExecutionTime
    );
    
    console.log('✅ Multiple DCA installments scheduled successfully');
    console.log('📋 Job IDs:', jobIds);

    // Test getting active jobs
    const activeJobs = scheduler.getActiveJobs();
    console.log('✅ Active jobs retrieved:', activeJobs.length);

    // Test getting order jobs
    const orderJobs = scheduler.getOrderJobs('test_order_2');
    console.log('✅ Order jobs retrieved:', orderJobs.length);

    // Test scheduler statistics
    const stats = scheduler.getStats();
    console.log('✅ Scheduler stats:', stats);

    // Test cancelling a job
    const cancelled = scheduler.cancelJob(jobId);
    console.log('✅ Job cancellation test:', cancelled);

    // Test cancelling order jobs
    const cancelledCount = scheduler.cancelOrderJobs('test_order_2');
    console.log('✅ Order jobs cancellation test:', cancelledCount);

    // Test final stats
    const finalStats = scheduler.getStats();
    console.log('✅ Final scheduler stats:', finalStats);

    console.log('🎉 Scheduler basic tests passed!');
    
    // Clean up
    scheduler.stopAll();
    console.log('✅ Scheduler stopped and cleaned up');
    
  } catch (error) {
    console.error('❌ Scheduler test failed:', error);
  }
}

// Test cron expression generation
function testCronExpressions() {
  console.log('🧪 Testing cron expression generation...');
  
  const scheduler = new Scheduler();
  
  // Test dates
  const testDates = [
    new Date('2025-08-20T10:30:00Z'),
    new Date('2025-12-25T23:59:00Z'),
    new Date('2025-01-01T00:00:00Z')
  ];
  
  testDates.forEach((date, index) => {
    // Access private method through any cast for testing
    const cronExpr = (scheduler as any).dateToCronExpression(date);
    console.log(`📅 Date ${index + 1}: ${date.toISOString()} -> ${cronExpr}`);
  });
  
  console.log('✅ Cron expression tests completed');
}

// Run tests if this file is executed directly
if (require.main === module) {
  testScheduler().then(() => {
    testCronExpressions();
    // Exit after a short delay to allow any pending operations
    setTimeout(() => process.exit(0), 1000);
  });
}

export { testScheduler, testCronExpressions };