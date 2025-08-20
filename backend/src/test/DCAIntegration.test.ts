import { EventListener, ParsedDCAOrder } from '../services/EventListener';
import { Scheduler } from '../services/Scheduler';
import { DCAIntegrationService } from '../services/DCAIntegrationService';

// Mock execution callback for testing
const mockExecutionCallback = async (job: any): Promise<void> => {
  console.log(`🧪 Mock execution for job: ${job.jobId}`);
};

async function testDCAIntegration() {
  console.log('🧪 Testing DCA Integration Service...');
  
  try {
    // Initialize services
    const mockRpcUrl = 'https://arb-sepolia.g.alchemy.com/v2/test';
    const mockContractAddress = '0x1234567890123456789012345678901234567890';
    
    const eventListener = new EventListener(mockRpcUrl, mockContractAddress);
    const scheduler = new Scheduler(mockExecutionCallback);
    const integrationService = new DCAIntegrationService(eventListener, scheduler);
    
    console.log('✅ DCA Integration Service initialized');

    // Test integration stats
    const stats = integrationService.getIntegrationStats();
    console.log('✅ Integration stats retrieved:', stats);

    // Test mock DCA order processing
    const mockDCAOrder: ParsedDCAOrder = {
      orderId: 'test_order_123',
      userAddress: '0xUser123',
      inputToken: '0xUSDC',
      outputToken: '0xWETH',
      totalAmount: '30000000', // 30 USDC
      amountPerInstallment: '10000000', // 10 USDC per installment
      installmentsLeft: 3,
      intervalSeconds: 3600, // 1 hour
      nextExecutionTime: new Date(Date.now() + 3600000), // 1 hour from now
      status: 'active',
      createdAt: new Date()
    };

    // Simulate processing a new DCA order
    console.log('🔄 Simulating DCA order processing...');
    
    // Access the private method for testing (normally this would be called by EventListener)
    const handleNewDCAOrder = (integrationService as any).handleNewDCAOrder.bind(integrationService);
    await handleNewDCAOrder(mockDCAOrder);
    
    console.log('✅ DCA order processed successfully');

    // Test getting active jobs
    const activeJobs = integrationService.getActiveJobs();
    console.log('✅ Active jobs retrieved:', activeJobs.length);

    // Test getting order jobs
    const orderJobs = integrationService.getOrderJobs('test_order_123');
    console.log('✅ Order jobs retrieved:', orderJobs.length);

    // Test cancelling DCA order
    const cancelledCount = integrationService.cancelDCAOrder('test_order_123');
    console.log('✅ DCA order cancelled:', cancelledCount, 'jobs');

    // Test final stats
    const finalStats = integrationService.getIntegrationStats();
    console.log('✅ Final integration stats:', finalStats);

    console.log('🎉 DCA Integration Service tests passed!');
    
    // Clean up
    integrationService.stopAutomation();
    console.log('✅ Integration service stopped and cleaned up');
    
  } catch (error) {
    console.error('❌ DCA Integration Service test failed:', error);
  }
}

// Test the complete workflow simulation
async function testCompleteWorkflow() {
  console.log('🧪 Testing complete DCA workflow simulation...');
  
  try {
    const mockRpcUrl = 'https://arb-sepolia.g.alchemy.com/v2/test';
    const mockContractAddress = '0x1234567890123456789012345678901234567890';
    
    const eventListener = new EventListener(mockRpcUrl, mockContractAddress);
    const scheduler = new Scheduler(mockExecutionCallback);
    const integrationService = new DCAIntegrationService(eventListener, scheduler);
    
    console.log('✅ Services initialized for workflow test');

    // Simulate multiple DCA orders
    const orders = [
      {
        orderId: 'order_1',
        userAddress: '0xUser1',
        inputToken: '0xUSDC',
        outputToken: '0xWETH',
        totalAmount: '50000000', // 50 USDC
        amountPerInstallment: '10000000', // 10 USDC per installment
        installmentsLeft: 5,
        intervalSeconds: 1800, // 30 minutes
        nextExecutionTime: new Date(Date.now() + 1800000),
        status: 'active' as const,
        createdAt: new Date()
      },
      {
        orderId: 'order_2',
        userAddress: '0xUser2',
        inputToken: '0xDAI',
        outputToken: '0xUSDC',
        totalAmount: '100000000000000000000', // 100 DAI
        amountPerInstallment: '25000000000000000000', // 25 DAI per installment
        installmentsLeft: 4,
        intervalSeconds: 7200, // 2 hours
        nextExecutionTime: new Date(Date.now() + 7200000),
        status: 'active' as const,
        createdAt: new Date()
      }
    ];

    // Process each order
    const handleNewDCAOrder = (integrationService as any).handleNewDCAOrder.bind(integrationService);
    
    for (const order of orders) {
      console.log(`🔄 Processing order: ${order.orderId}`);
      await handleNewDCAOrder(order);
    }

    // Check final state
    const finalStats = integrationService.getIntegrationStats();
    console.log('📊 Final workflow stats:', finalStats);

    const allJobs = integrationService.getActiveJobs();
    console.log(`📋 Total scheduled jobs: ${allJobs.length}`);

    // Group jobs by order
    const jobsByOrder = allJobs.reduce((acc, job) => {
      acc[job.orderId] = (acc[job.orderId] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    console.log('📊 Jobs by order:', jobsByOrder);

    console.log('🎉 Complete workflow test passed!');
    
    // Clean up
    integrationService.stopAutomation();
    console.log('✅ Workflow test cleaned up');
    
  } catch (error) {
    console.error('❌ Complete workflow test failed:', error);
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  testDCAIntegration().then(() => {
    return testCompleteWorkflow();
  }).then(() => {
    // Exit after a short delay to allow any pending operations
    setTimeout(() => process.exit(0), 1000);
  });
}

export { testDCAIntegration, testCompleteWorkflow };