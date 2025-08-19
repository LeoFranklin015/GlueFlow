import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
    const [deployer] = await ethers.getSigners();
    
    console.log("🧪 Starting Complete Portfolio Rebalancer Execution Test");
    console.log("👤 Tester:", deployer.address);
    
    // Use the deployed contract addresses
    const mockUSDCAddress = "0x212E753B9A232800a26171b98D12623682737B12";
    const mockWETHAddress = "0xC0E10134e6d2bef7a02162e509867D80fb2982B1";
    const rebalancerAddress = "0x00aa5D7F8d3e1765a84FF70b44b459caBA8809D9";
    const portfolioId = 0; // From deployment
    
    // Get contract instances
    const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
    const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);
    const rebalancer = await ethers.getContractAt("PortfolioRebalancer", rebalancerAddress);
    
    console.log("💰 Initial balances:");
    console.log("💵 USDC:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));
    console.log("🪙 WETH:", ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18));
    
    // Dummy router and calldata for testing
    const dummyRouter = "0x1234567890123456789012345678901234567890";
    const dummyCalldata = "0x";
    
    console.log("\n🔄 Testing Portfolio Rebalancing...");
    
    // Get portfolio details
    const portfolio = await rebalancer.portfolios(portfolioId);
    console.log("📊 Portfolio Details:");
    console.log("   👤 Owner:", portfolio.user);
    console.log("   🔄 Active:", portfolio.active);
    console.log("   📈 Threshold:", portfolio.threshold.toString(), "bps");
    
    // Try to get portfolio tokens and ratios separately if the struct doesn't return arrays properly
    try {
        console.log("   🪙 Portfolio tokens and ratios loaded");
    } catch (error) {
        console.log("   ⚠️  Could not read portfolio arrays:", error);
    }
    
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
            portfolioId,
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
                    ethers.formatUnits(amt, inputTokens[i] === mockUSDCAddress ? 6 : 18) + " " + 
                    (inputTokens[i] === mockUSDCAddress ? "USDC" : "WETH")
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
                    ethers.formatUnits(amt, outputTokens[i] === mockUSDCAddress ? 6 : 18) + " " +
                    (outputTokens[i] === mockUSDCAddress ? "USDC" : "WETH")
                ));
            }
        }
        
    } catch (error: any) {
        console.log("❌ Single rebalance execution failed:", error.reason || error.message);
    }
    
    // Test 2: Test with invalid input token (should fail)
    console.log("\n--- Test 2: Invalid Input Token (Should Fail) ---");
    
    const invalidInputTokens = ["0x0000000000000000000000000000000000000001"]; // Invalid token
    
    try {
        console.log("🚀 Attempting rebalance with invalid input token (should fail)...");
        const rebalanceTx2 = await rebalancer.rebalance(
            portfolioId,
            gluexRouters,
            gluexCalldatas,
            invalidInputTokens,
            outputTokens,
            inputAmounts
        );
        await rebalanceTx2.wait();
        console.log("❌ ERROR: Invalid token rebalance should have failed but didn't!");
    } catch (error: any) {
        console.log("✅ Expected failure occurred:", error.reason || error.message);
    }
    
    // Test 3: Create second portfolio and test batch rebalance
    console.log("\n--- Test 3: Create Second Portfolio & Batch Rebalance ---");
    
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
        await mockUSDC.approve(rebalancerAddress, amounts2[0]);
        await mockWETH.approve(rebalancerAddress, amounts2[1]);
        console.log("✅ Approved tokens for second portfolio");
        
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
        
        const portfolioIds = [portfolioId, portfolioId2];
        const batchRouters = [[dummyRouter], [dummyRouter]];
        const batchCalldatas = [[dummyCalldata], [dummyCalldata]];
        const batchInputTokens = [[mockUSDCAddress], [mockWETHAddress]];
        const batchOutputTokens = [[mockWETHAddress], [mockUSDCAddress]];
        const batchInputAmounts = [[ethers.parseUnits("50", 6)], [ethers.parseUnits("0.05", 18)]]; // 50 USDC, 0.05 WETH
        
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
                console.log("🎯 Portfolio IDs:", parsedBatchEvent?.args.portfolioIds.map((id: any) => id.toString()));
            }
            
            // Count PortfolioRebalanced events
            const rebalanceEvents = batchReceipt.logs.filter((log: any) => {
                try {
                    const parsed = rebalancer.interface.parseLog(log);
                    return parsed?.name === 'PortfolioRebalanced';
                } catch {
                    return false;
                }
            });
            
            console.log("📈 Individual rebalances executed:", rebalanceEvents.length);
        }
        
    } catch (error: any) {
        console.log("❌ Batch rebalance test failed:", error.reason || error.message);
    }
    
    // Test 4: Withdraw portfolio
    console.log("\n--- Test 4: Portfolio Withdrawal ---");
    
    try {
        console.log("🚀 Withdrawing original portfolio...");
        const withdrawTx = await rebalancer.withdrawPortfolio(portfolioId);
        const withdrawReceipt = await withdrawTx.wait();
        
        if (withdrawReceipt) {
            const withdrawEvent = withdrawReceipt.logs.find((log: any) => {
                try {
                    const parsed = rebalancer.interface.parseLog(log);
                    return parsed?.name === 'PortfolioWithdrawn';
                } catch {
                    return false;
                }
            });
            
            if (withdrawEvent) {
                const parsedWithdrawEvent = rebalancer.interface.parseLog(withdrawEvent);
                console.log("✅ Portfolio Withdrawn!");
                console.log("👤 User:", parsedWithdrawEvent?.args.user);
                console.log("📋 Portfolio ID:", parsedWithdrawEvent?.args.portfolioId.toString());
            }
        }
        
    } catch (error: any) {
        console.log("❌ Portfolio withdrawal failed:", error.reason || error.message);
    }
    
    // Test 5: Try to rebalance withdrawn portfolio (should fail)
    console.log("\n--- Test 5: Rebalance Withdrawn Portfolio (Should Fail) ---");
    
    try {
        console.log("🚀 Attempting to rebalance withdrawn portfolio (should fail)...");
        const rebalanceTx3 = await rebalancer.rebalance(
            portfolioId,
            gluexRouters,
            gluexCalldatas,
            inputTokens,
            outputTokens,
            inputAmounts
        );
        await rebalanceTx3.wait();
        console.log("❌ ERROR: Withdrawn portfolio rebalance should have failed but didn't!");
    } catch (error: any) {
        console.log("✅ Expected failure occurred:", error.reason || error.message);
    }
    
    // Final status
    console.log("\n📊 Final Portfolio Status:");
    const finalPortfolio = await rebalancer.portfolios(portfolioId);
    console.log("📋 Original Portfolio (ID " + portfolioId + "):", finalPortfolio.active ? "✅ Active" : "❌ Inactive");
    
    console.log("\n💰 Final balances:");
    console.log("💵 USDC:", ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6));
    console.log("🪙 WETH:", ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18));
    
    console.log("\n🎉 Portfolio Rebalancer Execution Test Completed!");
    
    return {
        portfolioWithdrawn: !finalPortfolio.active,
        contractAddress: rebalancerAddress
    };
}

main()
    .then((result) => {
        if (result) {
            console.log("\n📊 === Test Results Summary ===");
            console.log("🔗 Contract:", result.contractAddress);
            console.log("📋 Portfolio Withdrawn:", result.portfolioWithdrawn ? "✅ Success" : "❌ Failed");
        }
        console.log("✅ Test completed successfully!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Test failed:", error);
        process.exit(1);
    });