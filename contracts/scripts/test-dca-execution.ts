import { network } from "hardhat";

const { ethers } = await network.connect({
    network: "arbitrumSepolia",
    chainType: "generic",
});

async function main() {
    const [deployer] = await ethers.getSigners();

    // Use the newly deployed contract addresses
    const mockUSDCAddress = "0xD2798F5Cc9E90646F8b0B9c58474b2F62149900d";
    const mockWETHAddress = "0xFA89d9276c7A325a4d4Df5Fc6bfA2D39018c3cD0";
    const dcaEngineAddress = "0xFD583e04CDcDD70b0920a4ca821c78B90Dd511e2";

    // Get contract instances
    const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
    const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);
    const dcaEngine = await ethers.getContractAt("DCAEngine", dcaEngineAddress);

    console.log("🧪 Starting DCA Execution Test");
    console.log("👤 Tester:", deployer.address);
    console.log("💰 Initial USDC balance:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));

    // Create DCA order: 30 USDC total, 3 installments of 10 USDC each, every 30 seconds
    const totalAmount = ethers.parseUnits("30", 6); // 30 USDC
    const installments = 3; // 3 installments
    const intervalSeconds = 30; // 30 seconds
    const minOutputPerSwap = ethers.parseUnits("0.001", 18); // Minimum 0.001 WETH per swap
    const outputReceiver = deployer.address;

    console.log("\n📋 Creating DCA Order...");
    console.log("💵 Total Amount: 30 USDC");
    console.log("🔢 Installments: 3 (10 USDC each)");
    console.log("⏰ Interval: 30 seconds");

    // Approve DCA contract to spend USDC
    await mockUSDC.approve(dcaEngineAddress, totalAmount);
    console.log("✅ Approved DCA contract to spend 30 USDC");

    // Create DCA order
    const createTx = await dcaEngine.createDCA(
        mockUSDCAddress,
        mockWETHAddress,
        totalAmount,
        installments,
        intervalSeconds,
        minOutputPerSwap,
        outputReceiver
    );

    const createReceipt = await createTx.wait();
    if (!createReceipt) {
        throw new Error("Create transaction receipt is null");
    }

    const orderLog = createReceipt.logs.find((log: any) => {
        try {
            const parsed = dcaEngine.interface.parseLog(log);
            return parsed?.name === 'DCAOrderCreated';
        } catch {
            return false;
        }
    });

    if (!orderLog) {
        throw new Error("DCAOrderCreated event not found");
    }

    // const parsedLog = dcaEngine.interface.parseLog(orderLog);
    // const orderId = parsedLog?.args.orderId;

    // console.log("✅ DCA Order Created with ID:", orderId.toString());

    // // Get order details
    // let order = await dcaEngine.orders(orderId);
    // console.log("⏰ Next execution time:", new Date(Number(order.nextExecutionTime) * 1000).toISOString());
    // console.log("📊 Installments left:", order.installmentsLeft.toString());

    // // Dummy router and calldata for testing
    // const dummyRouter = "0x1234567890123456789012345678901234567890";
    // const dummyCalldata = "0x";

    // console.log("\n🔄 Starting Execution Tests...");

    // // Test execution 3 times (should all succeed)
    // for (let i = 1; i <= 3; i++) {
    //     console.log(`\n--- Execution ${i} ---`);

    //     // Wait for the execution time
    //     order = await dcaEngine.orders(orderId);
    //     const nextExecution = Number(order.nextExecutionTime);
    //     const currentTime = Math.floor(Date.now() / 1000);

    //     if (currentTime < nextExecution) {
    //         const waitTime = nextExecution - currentTime + 1; // Add 1 second buffer
    //         console.log(`⏳ Waiting ${waitTime} seconds until execution time...`);
    //         await new Promise(resolve => setTimeout(resolve, waitTime * 1000));
    //     }

    //     try {
    //         console.log("🚀 Executing DCA order...");
    //         const executeTx = await dcaEngine.executeDCA(orderId, dummyRouter, dummyCalldata);
    //         const executeReceipt = await executeTx.wait();

    //         if (executeReceipt) {
    //             // Look for TestExecution event
    //             const testEvent = executeReceipt.logs.find((log: any) => {
    //                 try {
    //                     const parsed = dcaEngine.interface.parseLog(log);
    //                     return parsed?.name === 'TestExecution';
    //                 } catch {
    //                     return false;
    //                 }
    //             });

    //             if (testEvent) {
    //                 const parsedTestEvent = dcaEngine.interface.parseLog(testEvent);
    //                 console.log("✅ Test Execution Event:", parsedTestEvent?.args.message);
    //                 console.log("💰 Input Amount:", ethers.formatUnits(parsedTestEvent?.args.inputAmount, 6), "USDC");
    //             }

    //             // Look for DCAOrderExecuted event
    //             const executeEvent = executeReceipt.logs.find((log: any) => {
    //                 try {
    //                     const parsed = dcaEngine.interface.parseLog(log);
    //                     return parsed?.name === 'DCAOrderExecuted';
    //                 } catch {
    //                     return false;
    //                 }
    //             });

    //             if (executeEvent) {
    //                 const parsedExecuteEvent = dcaEngine.interface.parseLog(executeEvent);
    //                 console.log("✅ DCA Order Executed!");
    //                 console.log("🎯 Output Amount:", ethers.formatUnits(parsedExecuteEvent?.args.outputAmount, 18), "WETH");
    //             }
    //         }

    //         // Check updated order status
    //         order = await dcaEngine.orders(orderId);
    //         console.log("📊 Installments left:", order.installmentsLeft.toString());
    //         console.log("💵 Remaining amount:", ethers.formatUnits(order.totalAmount, 6), "USDC");

    //     } catch (error) {
    //         console.log("❌ Execution failed:", error);
    //     }
    // }

    // // Test 4th execution (should fail - no installments left)
    // console.log("\n--- Execution 4 (Should Fail) ---");
    // try {
    //     console.log("🚀 Attempting 4th execution (should fail)...");
    //     const executeTx = await dcaEngine.executeDCA(orderId, dummyRouter, dummyCalldata);
    //     await executeTx.wait();
    //     console.log("❌ ERROR: 4th execution should have failed but didn't!");
    // } catch (error: any) {
    //     console.log("✅ Expected failure occurred:", error.reason || error.message);
    // }

    // // Final status
    // order = await dcaEngine.orders(orderId);
    // console.log("\n📊 Final Order Status:");
    // console.log("📋 Order ID:", orderId.toString());
    // console.log("📊 Installments left:", order.installmentsLeft.toString());
    // console.log("💵 Remaining amount:", ethers.formatUnits(order.totalAmount, 6), "USDC");
    // console.log("💰 Final USDC balance:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));

    // console.log("\n🎉 DCA Execution Test Completed!");
}

main()
    .then(() => {
        console.log("✅ Test completed successfully!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Test failed:", error);
        process.exit(1);
    });