import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
    const [deployer] = await ethers.getSigners();
    
    console.log("🧪 Starting Complete Limit Order Execution Test");
    console.log("👤 Tester:", deployer.address);
    
    // Use the deployed contract addresses
    const mockUSDCAddress = "0x212E753B9A232800a26171b98D12623682737B12";
    const mockWETHAddress = "0xC0E10134e6d2bef7a02162e509867D80fb2982B1";
    const limitOrderEngineAddress = "0x84a466706b3b082F44274752f18Df77D59c23DbA";
    
    // Get contract instances
    const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
    const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);
    const limitOrderEngine = await ethers.getContractAt("LimitOrderEngine", limitOrderEngineAddress);
    
    console.log("💰 Initial balances:");
    console.log("💵 USDC:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));
    console.log("🪙 WETH:", ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18));
    
    // Order IDs from deployment
    const buyOrderId = 0;  // 100 USDC → WETH at ≤2000 USDC/WETH
    const sellOrderId = 1; // 0.1 WETH → USDC at ≥3000 USDC/WETH
    
    // Dummy router and calldata for testing
    const dummyRouter = "0x1234567890123456789012345678901234567890";
    const dummyCalldata = "0x";
    
    console.log("\n🔄 Testing Limit Order Executions...");
    
    // Test 1: Execute buy order at favorable price (2000 USDC/WETH limit, test at 1900)
    console.log("\n--- Test 1: Buy Order Execution ---");
    const testBuyPrice = ethers.parseUnits("1900", 18); // 1900 USDC/WETH (below 2000 limit)
    
    try {
        console.log("🚀 Executing buy order at 1900 USDC/WETH (should succeed)...");
        const buyTx = await limitOrderEngine.executeLimit(
            buyOrderId, 
            dummyRouter, 
            dummyCalldata, 
            testBuyPrice
        );
        const buyReceipt = await buyTx.wait();
        
        if (buyReceipt) {
            // Look for TestLimitExecution event
            const testEvent = buyReceipt.logs.find((log: any) => {
                try {
                    const parsed = limitOrderEngine.interface.parseLog(log);
                    return parsed?.name === 'TestLimitExecution';
                } catch {
                    return false;
                }
            });
            
            if (testEvent) {
                const parsedTestEvent = limitOrderEngine.interface.parseLog(testEvent);
                console.log("✅ Test Execution Event:", parsedTestEvent?.args.message);
                console.log("💰 Input Amount:", ethers.formatUnits(parsedTestEvent?.args.inputAmount, 6), "USDC");
                console.log("💲 Execution Price:", ethers.formatUnits(parsedTestEvent?.args.price, 18), "USDC/WETH");
            }
            
            // Look for LimitOrderExecuted event
            const executeEvent = buyReceipt.logs.find((log: any) => {
                try {
                    const parsed = limitOrderEngine.interface.parseLog(log);
                    return parsed?.name === 'LimitOrderExecuted';
                } catch {
                    return false;
                }
            });
            
            if (executeEvent) {
                const parsedExecuteEvent = limitOrderEngine.interface.parseLog(executeEvent);
                console.log("✅ Buy Order Executed!");
                console.log("🎯 Output Amount:", ethers.formatUnits(parsedExecuteEvent?.args.outputAmount, 18), "WETH");
                console.log("💲 Final Price:", ethers.formatUnits(parsedExecuteEvent?.args.price, 18), "USDC/WETH");
            }
        }
        
    } catch (error: any) {
        console.log("❌ Buy order execution failed:", error.reason || error.message);
    }
    
    // Test 2: Try to execute buy order again (should fail - already executed)
    console.log("\n--- Test 2: Buy Order Re-execution (Should Fail) ---");
    try {
        console.log("🚀 Attempting to execute buy order again (should fail)...");
        const buyTx2 = await limitOrderEngine.executeLimit(
            buyOrderId, 
            dummyRouter, 
            dummyCalldata, 
            testBuyPrice
        );
        await buyTx2.wait();
        console.log("❌ ERROR: Re-execution should have failed but didn't!");
    } catch (error: any) {
        console.log("✅ Expected failure occurred:", error.reason || error.message);
    }
    
    // Test 3: Execute sell order at unfavorable price (should fail)
    console.log("\n--- Test 3: Sell Order at Bad Price (Should Fail) ---");
    const badSellPrice = ethers.parseUnits("2500", 18); // 2500 USDC/WETH (below 3000 limit)
    
    try {
        console.log("🚀 Executing sell order at 2500 USDC/WETH (should fail - below limit)...");
        const sellTx = await limitOrderEngine.executeLimit(
            sellOrderId, 
            dummyRouter, 
            dummyCalldata, 
            badSellPrice
        );
        await sellTx.wait();
        console.log("❌ ERROR: Bad price execution should have failed but didn't!");
    } catch (error: any) {
        console.log("✅ Expected failure occurred:", error.reason || error.message);
    }
    
    // Test 4: Execute sell order at favorable price (should succeed)
    console.log("\n--- Test 4: Sell Order Execution ---");
    const goodSellPrice = ethers.parseUnits("3200", 18); // 3200 USDC/WETH (above 3000 limit)
    
    try {
        console.log("🚀 Executing sell order at 3200 USDC/WETH (should succeed)...");
        const sellTx = await limitOrderEngine.executeLimit(
            sellOrderId, 
            dummyRouter, 
            dummyCalldata, 
            goodSellPrice
        );
        const sellReceipt = await sellTx.wait();
        
        if (sellReceipt) {
            // Look for TestLimitExecution event
            const testEvent = sellReceipt.logs.find((log: any) => {
                try {
                    const parsed = limitOrderEngine.interface.parseLog(log);
                    return parsed?.name === 'TestLimitExecution';
                } catch {
                    return false;
                }
            });
            
            if (testEvent) {
                const parsedTestEvent = limitOrderEngine.interface.parseLog(testEvent);
                console.log("✅ Test Execution Event:", parsedTestEvent?.args.message);
                console.log("💰 Input Amount:", ethers.formatUnits(parsedTestEvent?.args.inputAmount, 18), "WETH");
                console.log("💲 Execution Price:", ethers.formatUnits(parsedTestEvent?.args.price, 18), "USDC/WETH");
            }
            
            // Look for LimitOrderExecuted event
            const executeEvent = sellReceipt.logs.find((log: any) => {
                try {
                    const parsed = limitOrderEngine.interface.parseLog(log);
                    return parsed?.name === 'LimitOrderExecuted';
                } catch {
                    return false;
                }
            });
            
            if (executeEvent) {
                const parsedExecuteEvent = limitOrderEngine.interface.parseLog(executeEvent);
                console.log("✅ Sell Order Executed!");
                console.log("🎯 Output Amount:", ethers.formatUnits(parsedExecuteEvent?.args.outputAmount, 6), "USDC");
                console.log("💲 Final Price:", ethers.formatUnits(parsedExecuteEvent?.args.price, 18), "USDC/WETH");
            }
        }
        
    } catch (error: any) {
        console.log("❌ Sell order execution failed:", error.reason || error.message);
    }
    
    // Test 5: Try to execute sell order again (should fail - already executed)
    console.log("\n--- Test 5: Sell Order Re-execution (Should Fail) ---");
    try {
        console.log("🚀 Attempting to execute sell order again (should fail)...");
        const sellTx2 = await limitOrderEngine.executeLimit(
            sellOrderId, 
            dummyRouter, 
            dummyCalldata, 
            goodSellPrice
        );
        await sellTx2.wait();
        console.log("❌ ERROR: Re-execution should have failed but didn't!");
    } catch (error: any) {
        console.log("✅ Expected failure occurred:", error.reason || error.message);
    }
    
    // Final status
    console.log("\n📊 Final Order Status:");
    const buyOrder = await limitOrderEngine.orders(buyOrderId);
    const sellOrder = await limitOrderEngine.orders(sellOrderId);
    
    console.log("📋 Buy Order (ID " + buyOrderId + "):", buyOrder.executed ? "✅ Executed" : "⏳ Pending");
    console.log("   💵 Input: 100 USDC → 🪙 WETH at ≤2000 USDC/WETH");
    console.log("   📅 Expiry Block:", buyOrder.expiryBlock.toString());
    
    console.log("📋 Sell Order (ID " + sellOrderId + "):", sellOrder.executed ? "✅ Executed" : "⏳ Pending");
    console.log("   🪙 Input: 0.1 WETH → 💵 USDC at ≥3000 USDC/WETH");
    console.log("   📅 Expiry Block:", sellOrder.expiryBlock.toString());
    
    console.log("\n💰 Final balances:");
    console.log("💵 USDC:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));
    console.log("🪙 WETH:", ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18));
    
    console.log("\n🎉 Limit Order Execution Test Completed!");
    
    return {
        buyOrderExecuted: buyOrder.executed,
        sellOrderExecuted: sellOrder.executed,
        contractAddress: limitOrderEngineAddress
    };
}

main()
    .then((result) => {
        if (result) {
            console.log("\n📊 === Test Results Summary ===");
            console.log("🔗 Contract:", result.contractAddress);
            console.log("📋 Buy Order:", result.buyOrderExecuted ? "✅ Executed" : "❌ Failed");
            console.log("📋 Sell Order:", result.sellOrderExecuted ? "✅ Executed" : "❌ Failed");
        }
        console.log("✅ Test completed successfully!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Test failed:", error);
        process.exit(1);
    });