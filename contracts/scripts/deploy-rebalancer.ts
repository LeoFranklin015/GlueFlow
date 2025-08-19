import { network } from "hardhat";
import { spawn } from "child_process";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

// Helper function to run hardhat verify command
async function verifyContract(address: string, constructorArgs: any[]) {
  return new Promise((resolve, reject) => {
    const args = ["hardhat", "verify", "--network", "arbitrumSepolia", address, ...constructorArgs.map(arg => arg.toString())];
    console.log(`Running: npx ${args.join(" ")}`);
    
    const child = spawn("npx", args, { stdio: "inherit" });
    
    child.on("close", (code) => {
      if (code === 0) {
        resolve(true);
      } else {
        console.log(`Verification failed with code ${code}`);
        resolve(false);
      }
    });
    
    child.on("error", (error) => {
      console.log(`Verification error: ${error}`);
      resolve(false);
    });
  });
}

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("🚀 Deploying Portfolio Rebalancer contracts with account:", deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");

    // Use existing mock tokens from previous deployments
    const mockUSDCAddress = "0x212E753B9A232800a26171b98D12623682737B12";
    const mockWETHAddress = "0xC0E10134e6d2bef7a02162e509867D80fb2982B1";
    
    console.log("📦 Using existing Mock Tokens:");
    console.log("💵 Mock USDC:", mockUSDCAddress);
    console.log("🪙 Mock WETH:", mockWETHAddress);

    // Deploy Portfolio Rebalancer
    console.log("\n🏗️  Deploying Portfolio Rebalancer...");
    const PortfolioRebalancer = await ethers.getContractFactory("PortfolioRebalancer");
    const treasury = deployer.address;
    const initialRouter = "0x1234567890123456789012345678901234567890"; // Placeholder router
    
    const rebalancer = await PortfolioRebalancer.deploy(treasury, initialRouter);
    await rebalancer.waitForDeployment();
    const rebalancerAddress = await rebalancer.getAddress();
    console.log("✅ Portfolio Rebalancer deployed to:", rebalancerAddress);

    // Get mock token contracts
    const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
    const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);

    // Check balances
    const usdcBalance = await mockUSDC.balanceOf(deployer.address);
    const wethBalance = await mockWETH.balanceOf(deployer.address);
    console.log("\n💳 Current token balances:");
    console.log("💵 USDC balance:", ethers.formatUnits(usdcBalance, 6));
    console.log("🪙 WETH balance:", ethers.formatUnits(wethBalance, 18));

    // Create sample portfolio
    console.log("\n📋 Creating sample portfolio...");
    
    // Portfolio: 60% USDC, 40% WETH with 10% drift threshold
    const tokens = [mockUSDCAddress, mockWETHAddress];
    const ratios = [6000, 4000]; // 60% USDC, 40% WETH (in basis points)
    const threshold = 1000; // 10% drift threshold
    const amounts = [
        ethers.parseUnits("600", 6),  // 600 USDC
        ethers.parseUnits("0.4", 18)  // 0.4 WETH
    ];
    const minOutputPerSwaps = [
        ethers.parseUnits("50", 6),   // Min 50 USDC per swap
        ethers.parseUnits("0.02", 18) // Min 0.02 WETH per swap
    ];

    // Approve tokens for portfolio creation
    await mockUSDC.approve(rebalancerAddress, amounts[0]);
    await mockWETH.approve(rebalancerAddress, amounts[1]);
    console.log("✅ Approved Rebalancer to spend 600 USDC and 0.4 WETH");

    const createTx = await rebalancer.createPortfolio(
        tokens,
        ratios,
        threshold,
        minOutputPerSwaps,
        amounts
    );

    const createReceipt = await createTx.wait();
    if (!createReceipt) {
        throw new Error("Create portfolio transaction receipt is null");
    }

    const portfolioLog = createReceipt.logs.find((log: any) => {
        try {
            const parsed = rebalancer.interface.parseLog(log);
            return parsed?.name === 'PortfolioCreated';
        } catch {
            return false;
        }
    });

    if (!portfolioLog) {
        throw new Error("PortfolioCreated event not found");
    }

    const parsedLog = rebalancer.interface.parseLog(portfolioLog);
    const portfolioId = parsedLog?.args.portfolioId;
    
    console.log("✅ Portfolio Created with ID:", portfolioId.toString());
    console.log("📊 Portfolio Details:");
    console.log("   💵 60% USDC (600 USDC)");
    console.log("   🪙 40% WETH (0.4 WETH)");
    console.log("   📈 10% drift threshold");

    // Get portfolio details
    const portfolio = await rebalancer.portfolios(portfolioId);
    console.log("✅ Portfolio active:", portfolio.active);
    console.log("👤 Portfolio owner:", portfolio.user);

    // Wait before verification
    console.log("\n⏳ Waiting 30 seconds before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    // Verify contract
    console.log("\n🔍 Starting contract verification...");
    
    console.log("Verifying PortfolioRebalancer...");
    const rebalancerVerified = await verifyContract(rebalancerAddress, [treasury, initialRouter]);
    console.log(rebalancerVerified ? "✅ PortfolioRebalancer verified!" : "❌ PortfolioRebalancer verification failed");

    return {
        rebalancer: rebalancerAddress,
        mockUSDC: mockUSDCAddress,
        mockWETH: mockWETHAddress,
        portfolioId: portfolioId.toString(),
        verified: {
            rebalancer: rebalancerVerified
        }
    };
}

main()
    .then((result) => {
        if (result) {
            console.log("\n🎉 === Portfolio Rebalancer Deployment Summary ===");
            console.log("📍 Portfolio Rebalancer:", result.rebalancer, result.verified.rebalancer ? "✅" : "❌");
            console.log("💵 Mock USDC:", result.mockUSDC);
            console.log("🪙 Mock WETH:", result.mockWETH);
            console.log("📋 Sample Portfolio ID:", result.portfolioId, "(60% USDC, 40% WETH, 10% threshold)");
            
            console.log("\n🌐 Explorer Links:");
            console.log("🔗 Portfolio Rebalancer: https://sepolia.arbiscan.io/address/" + result.rebalancer);
        }
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });