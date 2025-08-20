import { DatabaseConnection } from './config/database';
import { DatabaseService } from './services/DatabaseService';
import { ParsedDCAOrder } from './services/EventListener';

/**
 * Test script to demonstrate installment tracking
 */
async function testInstallmentTracking() {
    console.log('🧪 Testing Installment Tracking...\n');

    try {
        // Initialize database
        const dbConnection = DatabaseConnection.getInstance();
        await dbConnection.connect();

        const dbService = DatabaseService.getInstance();

        // Create a mock DCA order with 3 installments
        const mockOrder: ParsedDCAOrder = {
            orderId: 'test_123',
            userAddress: '0x1234567890123456789012345678901234567890',
            inputToken: '0xTokenA',
            outputToken: '0xTokenB',
            totalAmount: '3000000000000000000', // 3 ETH
            amountPerInstallment: '1000000000000000000', // 1 ETH per installment
            installmentsLeft: 3,
            intervalSeconds: 30,
            nextExecutionTime: new Date(Date.now() + 10000), // Start in 10 seconds
            status: 'active',
            createdAt: new Date()
        };

        // Save the order
        console.log('💾 Saving DCA order...');
        const savedOrder = await dbService.saveDCAOrder(mockOrder);
        console.log(`✅ Saved order: ${savedOrder.orderId}`);
        console.log(`📊 Installments created: ${savedOrder.installments.length}`);

        // Get installment details
        const installments = await dbService.getOrderInstallments(mockOrder.orderId);
        console.log('\n📋 Initial Installment Status:');
        installments?.installments.forEach(inst => {
            console.log(`  ${inst.installmentNumber}. ${inst.status} - Scheduled: ${inst.scheduledTime.toISOString()}`);
        });

        // Create mock execution records first
        console.log('\n� Creating e xecution records...');
        const mockJobs = [];
        for (let i = 1; i <= 3; i++) {
            const scheduledTime = new Date(mockOrder.nextExecutionTime.getTime() + (i - 1) * mockOrder.intervalSeconds * 1000);
            mockJobs.push({
                jobId: `dca_test_123_${i}`,
                orderId: mockOrder.orderId,
                userAddress: mockOrder.userAddress,
                installmentNumber: i,
                totalInstallments: 3,
                amountPerInstallment: mockOrder.amountPerInstallment,
                inputToken: mockOrder.inputToken,
                outputToken: mockOrder.outputToken,
                nextExecutionTime: scheduledTime,
                cronExpression: '',
                isActive: true,
                createdAt: new Date()
            });
        }

        await dbService.createExecutionRecords(mockOrder.orderId, mockJobs as any);

        // Simulate execution of installments
        console.log('\n🚀 Simulating installment executions...');

        for (let i = 1; i <= 3; i++) {
            const jobId = `dca_test_123_${i}`;

            console.log(`\n--- Installment ${i} ---`);

            // Start execution
            await dbService.updateExecutionStart(jobId);
            console.log(`📝 Started execution: ${jobId}`);

            // Simulate processing time
            await new Promise(resolve => setTimeout(resolve, 100));

            // Complete execution
            const mockTxHash = `0x${Math.random().toString(16).substr(2, 64)}`;
            const mockGasUsed = (Math.random() * 100000 + 50000).toFixed(0);

            await dbService.updateExecutionSuccess(jobId, mockTxHash, mockGasUsed);
            console.log(`✅ Completed execution: ${jobId}`);
            console.log(`   TX Hash: ${mockTxHash}`);
            console.log(`   Gas Used: ${mockGasUsed}`);
        }

        // Check final order status
        console.log('\n📊 Final Order Status:');
        const finalInstallments = await dbService.getOrderInstallments(mockOrder.orderId);
        console.log(`Total Installments: ${finalInstallments?.totalInstallments}`);
        console.log(`Completed Installments: ${finalInstallments?.completedInstallments}`);

        console.log('\n📋 Final Installment Details:');
        finalInstallments?.installments.forEach(inst => {
            console.log(`  ${inst.installmentNumber}. ${inst.status}`);
            if (inst.transactionHash) {
                console.log(`     TX: ${inst.transactionHash}`);
                console.log(`     Gas: ${inst.gasUsed}`);
                console.log(`     Completed: ${inst.completedAt}`);
            }
        });

        // Check if order is marked as completed
        const orders = await dbService.getUserDCAOrders(mockOrder.userAddress);
        const order = orders.find(o => o.orderId === mockOrder.orderId);
        console.log(`\n🎯 Order Status: ${order?.status}`);
        console.log(`📈 Progress: ${order?.completedInstallments}/${order?.totalInstallments}`);

        await dbConnection.disconnect();
        console.log('\n✅ Installment tracking test completed!');

    } catch (error) {
        console.error('❌ Test failed:', error);
    }
}

// Run the test
testInstallmentTracking().catch(console.error);