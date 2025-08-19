import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
    const [deployer] = await ethers.getSigners();
    
    console.log("🧪 Starting Portfolio Rebalancer Execution Test");
    console.log("👤 Tester:", deployer.address);
    
    // Contract addresses (will be updated after deployment)
    const mockUSDCAddress = "0x212E753B9A232800a26171b98D12623682737B12";
    const mockWETHAddress = "0xC0E10134e6d2bef7a02162e509867D80fb2982B1";
    let rebalancerAddress = ""; // Will be set after deployment
    let portfolioId = 0; // Will be set after deployment
    
    // Get contract instances
    const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
    const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);
    
    console.log("💰 Initial balances:");
    console.log("💵 USDC:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));
    console.log("🪙 WETH:", ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18));
    
    // This will be updated with the actual deployed address
    console.log("\n⚠️  Please update rebalancerAddress and portfolioId in the script with the deployed values");
    console.log("Then run the test with the specific portfolio ID from deployment");
    
    // Example test function (to be called with actual addresses)
    async function testRebalancerExecution(
        rebalancerAddr: string, 
        portfolioIdNum: number
    ) {
        const rebalancer = await ethers.getContractAt("PortfolioRebalancer", rebalancerAddr);
        
        // Dummy router and calldata for testing
        const dummyRouter = "0x1234567890123456789012345678901234567890";
        const dummyCalldata = "0x";
        
        console.log("\n🔄 Testing Portfolio Rebalancing...");
        
        // Get portfolio details
        const portfolio = await rebalancer.portfolios(portfolioIdNum);
        console.log("📊 Portfolio Details:");
        console.log("   👤 Owner:", portfolio.user);
        console.log("   🔄 Active:", portfolio.active);
        console.log("   📈 Threshold:", portfolio.threshold.toString(), "bps");
        console.log("   🪙 Tokens:", portfolio.tokens.length);
        
        // Test 1: Single portfolio rebalance (simulate USDC -> WETH)
        console.log("\n--- Test 1: Single Portfolio Rebalance ---");
        
        const gluexRouters = [dummyRouter];
        const gluexCalldatas = [dummyCalldata];
        const inputTokens = [mockUSDCAddress]; // Selling USDC
        const outputTokens = [mockWETHAddress]; // Buying WETH
        const inputAmounts = [ethers.parseUnits("100", 6)]; // 100 USDC
        
        try {
            console.log("🚀 Executing single portfolio rebalance...");
            console.log("   📤 Selling: 100 USDC");
            console.log("   📥 Buying: WETH");
            
            const rebalanceTx = await rebalancer.rebalance(
                portfolioIdNum,
                gluexRouters,
                gluexCalldatas,
                inputTokens,
                outputTokens,
                inputAmounts
            );
            const rebalanceReceipt = await rebalanceTx.wait();
            
            if (rebalanceReceipt) {
                // Look for TestRebalance event
                const testEvent = rebalanceReceipt.logs.find((log: any) => {
                    try {
                        const parsed = rebalancer.interface.parseLog(log);
                        return parsed?.name === 'TestRebalance';
                    } catch {
                        return false;
                    }
                });
                
                if (testEvent) {
                    const parsedTestEvent = rebalancer.interface.parseLog(testEvent);
                    console.log("✅ Test Rebalance Event:", parsedTestEvent?.args.message);
                    console.log("💰 Input Amounts:", parsedTestEvent?.args.inputAmounts.map((amt: any, i: number) => 
                        ethers.formatUnits(amt, inputTokens[i] === mockUSDCAddress ? 6 : 18)
                    ));
                }
                
                // Look for PortfolioRebalanced event
                const rebalanceEvent = rebalanceReceipt.logs.find((log: any) => {
                    try {
                        const parsed = rebalancer.interface.parseLog(log);
                        return parsed?.name === 'PortfolioRebalanced';
                    } catch {
                        return false;
                    }
                });
                
                if (rebalanceEvent) {
                    const parsedRebalanceEvent = rebalancer.interface.parseLog(rebalanceEvent);
                    console.log("✅ Portfolio Rebalanced!");
                    console.log("🎯 Tokens Swapped:", parsedRebalanceEvent?.args.tokensSwapped.length);
                    console.log("💱 Output Amounts:", parsedRebalanceEvent?.args.amounts.map((amt: any, i: number) => 
                        ethers.formatUnits(amt, outputTokens[i] === mockUSDCAddress ? 6 : 18)
                    ));
                }
            }
            
        } catch (error: any) {
            console.log("❌ Single rebalance execution failed:", error.reason || error.message);
        }
        
        // Test 2: Try to rebalance inactive portfolio (should fail)
        console.log("\n--- Test 2: Rebalance Inactive Portfolio (Should Fail) ---");
        
        // First, withdraw the portfolio to make it inactive
        try {
            console.log("🚀 Withdrawing portfolio to make it inactive...");
            const withdrawTx = await rebalancer.withdrawPortfolio(portfolioIdNum);
            await withdrawTx.wait();
            console.log("✅ Portfolio withdrawn successfully");
        } catch (error: any) {
            console.log("❌ Portfolio withdrawal failed:", error.reason || error.message);
        }
        
        // Now try to rebalance the inactive portfolio
        try {
            console.log("🚀 Attempting to rebalance inactive portfolio (should fail)...");
            const rebalanceTx2 = await rebalancer.rebalance(
                portfolioIdNum,
                gluexRouters,
                gluexCalldatas,
                inputTokens,
                outputTokens,
                inputAmounts
            );
            await rebalanceTx2.wait();
            console.log("❌ ERROR: Inactive portfolio rebalance should have failed but didn't!");
        } catch (error: any) {
            console.log("✅ Expected failure occurred:", error.reason || error.message);
        }
        
        // Test 3: Create new portfolio and test batch rebalance
        console.log("\n--- Test 3: Batch Rebalance Test ---");
        
        try {
            console.log("🚀 Creating second portfolio for batch test...");
            
            // Create another portfolio
            const tokens2 = [mockUSDCAddress, mockWETHAddress];
            const ratios2 = [7000, 3000]; // 70% USDC, 30% WETH
            const threshold2 = 500; // 5% drift threshold
            const amounts2 = [
                ethers.parseUnits("350", 6),  // 350 USDC
                ethers.parseUnits("0.15", 18) // 0.15 WETH
            ];
            const minOutputPerSwaps2 = [
                ethers.parseUnits("25", 6),   // Min 25 USDC per swap
                ethers.parseUnits("0.01", 18) // Min 0.01 WETH per swap
            ];

            // Approve tokens for second portfolio
            await mockUSDC.approve(rebalancerAddr, amounts2[0]);
            await mockWETH.approve(rebalancerAddr, amounts2[1]);
            
            const createTx2 = await rebalancer.createPortfolio(
                tokens2,
                ratios2,
                threshold2,
                minOutputPerSwaps2,
                amounts2
            );
            
            const createReceipt2 = await createTx2.wait();
            if (!createReceipt2) {
                throw new Error("Create portfolio 2 transaction receipt is null");
            }

            const portfolioLog2 = createReceipt2.logs.find((log: any) => {
                try {
                    const parsed = rebalancer.interface.parseLog(log);
                    return parsed?.name === 'PortfolioCreated';
                } catch {
                    return false;
                }
            });

            if (!portfolioLog2) {
                throw new Error("PortfolioCreated event not found for portfolio 2");
            }

            const parsedLog2 = rebalancer.interface.parseLog(portfolioLog2);
            const portfolioId2 = parsedLog2?.args.portfolioId;
            
            console.log("✅ Second Portfolio Created with ID:", portfolioId2.toString());
            console.log("📊 Portfolio 2: 70% USDC, 30% WETH, 5% threshold");
            
            // Now test batch rebalance with both portfolios
            console.log("🚀 Testing batch rebalance...");
            
            const portfolioIds = [portfolioId2]; // Only use the active portfolio
            const batchRouters = [[dummyRouter]];
            const batchCalldatas = [[dummyCalldata]];
            const batchInputTokens = [[mockUSDCAddress]];
            const batchOutputTokens = [[mockWETHAddress]];
            const batchInputAmounts = [[ethers.parseUnits("50", 6)]]; // 50 USDC
            
            const batchTx = await rebalancer.batchRebalance(
                portfolioIds,
                batchRouters,
                batchCalldatas,
                batchInputTokens,
                batchOutputTokens,
                batchInputAmounts
            );
            
            const batchReceipt = await batchTx.wait();
            
            if (batchReceipt) {
                // Look for BatchRebalanced event
                const batchEvent = batchReceipt.logs.find((log: any) => {
                    try {
                        const parsed = rebalancer.interface.parseLog(log);
                        return parsed?.name === 'BatchRebalanced';
                    } catch {
                        return false;
                    }
                });
                
                if (batchEvent) {
                    const parsedBatchEvent = rebalancer.interface.parseLog(batchEvent);
                    console.log("✅ Batch Rebalance Completed!");
                    console.log("📊 Portfolios Rebalanced:", parsedBatchEvent?.args.portfolioIds.length);
                }
            }
            
        } catch (error: any) {
            console.log("❌ Batch rebalance test failed:", error.reason || error.message);
        }
        
        // Final status
        console.log("\n📊 Final Portfolio Status:");
        const finalPortfolio = await rebalancer.portfolios(portfolioIdNum);
        console.log("📋 Original Portfolio (ID " + portfolioIdNum + "):", finalPortfolio.active ? "✅ Active" : "❌ Inactive");
        
        console.log("\n💰 Final balances:");
        console.log("💵 USDC:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));
        console.log("🪙 WETH:", ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18));
        
        console.log("\n🎉 Portfolio Rebalancer Execution Test Completed!");
    }
    
    // Instructions for running the test
    console.log("\n📋 To run the full test:");
    console.log("1. Deploy the rebalancer contract first");
    console.log("2. Update the rebalancerAddress and portfolioId variables");
    console.log("3. Call testRebalancerExecution(address, portfolioId)");
    console.log("\nExample:");
    console.log("await testRebalancerExecution('0x...', 0);");
    
    // Return the test function for manual execution
    return { testRebalancerExecution };
}

main()
    .then((result) => {
        console.log("✅ Test setup completed!");
        console.log("Use the returned testRebalancerExecution function to run tests");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Test setup failed:", error);
        process.exit(1);
    });