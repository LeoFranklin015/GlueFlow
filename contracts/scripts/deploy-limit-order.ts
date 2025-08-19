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
    console.log("🚀 Deploying Limit Order contracts with account:", deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");

    // Use existing mock tokens from DCA deployment
    const mockUSDCAddress = "0x212E753B9A232800a26171b98D12623682737B12";
    const mockWETHAddress = "0xC0E10134e6d2bef7a02162e509867D80fb2982B1";
    
    console.log("📦 Using existing Mock Tokens:");
    console.log("💵 Mock USDC:", mockUSDCAddress);
    console.log("🪙 Mock WETH:", mockWETHAddress);

    // Deploy Limit Order Engine
    console.log("\n🏗️  Deploying Limit Order Engine...");
    const LimitOrderEngine = await ethers.getContractFactory("LimitOrderEngine");
    const treasury = deployer.address;
    const initialRouter = "0x1234567890123456789012345678901234567890"; // Placeholder router
    
    const limitOrderEngine = await LimitOrderEngine.deploy(treasury, initialRouter);
    await limitOrderEngine.waitForDeployment();
    const limitOrderAddress = await limitOrderEngine.getAddress();
    console.log("✅ Limit Order Engine deployed to:", limitOrderAddress);

    // Get mock token contracts
    const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
    const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);

    // Check balances
    const usdcBalance = await mockUSDC.balanceOf(deployer.address);
    const wethBalance = await mockWETH.balanceOf(deployer.address);
    console.log("\n💳 Current token balances:");
    console.log("💵 USDC balance:", ethers.formatUnits(usdcBalance, 6));
    console.log("🪙 WETH balance:", ethers.formatUnits(wethBalance, 18));

    // Create sample limit orders
    console.log("\n📋 Creating sample limit orders...");
    
    // Sample 1: Buy order - Buy WETH when price drops to 2000 USDC/WETH
    const buyOrderAmount = ethers.parseUnits("100", 6); // 100 USDC
    const buyLimitPrice = ethers.parseUnits("2000", 18); // 2000 USDC per WETH (scaled by 1e18)
    const expiryBlocks = 1000; // Expire in 1000 blocks (~3-4 hours on Arbitrum)
    const minOutputBuy = ethers.parseUnits("0.05", 18); // Minimum 0.05 WETH

    await mockUSDC.approve(limitOrderAddress, buyOrderAmount);
    console.log("✅ Approved Limit Order contract to spend 100 USDC");

    const buyOrderTx = await limitOrderEngine.createLimitOrder(
        mockUSDCAddress,    // input token (USDC)
        mockWETHAddress,    // output token (WETH)
        buyOrderAmount,     // 100 USDC
        buyLimitPrice,      // 2000 USDC/WETH limit price
        true,               // is buy order
        (await ethers.provider.getBlockNumber()) + expiryBlocks, // expiry block
        minOutputBuy        // min output
    );

    const buyReceipt = await buyOrderTx.wait();
    if (!buyReceipt) {
        throw new Error("Buy order transaction receipt is null");
    }

    const buyOrderLog = buyReceipt.logs.find((log: any) => {
        try {
            const parsed = limitOrderEngine.interface.parseLog(log);
            return parsed?.name === 'LimitOrderCreated';
        } catch {
            return false;
        }
    });

    if (!buyOrderLog) {
        throw new Error("LimitOrderCreated event not found for buy order");
    }

    const buyParsedLog = limitOrderEngine.interface.parseLog(buyOrderLog);
    const buyOrderId = buyParsedLog?.args.orderId;
    console.log("✅ Buy Order Created with ID:", buyOrderId.toString());
    console.log("📊 Buy Order: 100 USDC → WETH at ≤2000 USDC/WETH");

    // Sample 2: Sell order - Sell WETH when price rises to 3000 USDC/WETH
    const sellOrderAmount = ethers.parseUnits("0.1", 18); // 0.1 WETH
    const sellLimitPrice = ethers.parseUnits("3000", 18); // 3000 USDC per WETH (scaled by 1e18)
    const minOutputSell = ethers.parseUnits("300", 6); // Minimum 300 USDC

    await mockWETH.approve(limitOrderAddress, sellOrderAmount);
    console.log("✅ Approved Limit Order contract to spend 0.1 WETH");

    const sellOrderTx = await limitOrderEngine.createLimitOrder(
        mockWETHAddress,    // input token (WETH)
        mockUSDCAddress,    // output token (USDC)
        sellOrderAmount,    // 0.1 WETH
        sellLimitPrice,     // 3000 USDC/WETH limit price
        false,              // is sell order
        (await ethers.provider.getBlockNumber()) + expiryBlocks, // expiry block
        minOutputSell       // min output
    );

    const sellReceipt = await sellOrderTx.wait();
    if (!sellReceipt) {
        throw new Error("Sell order transaction receipt is null");
    }

    const sellOrderLog = sellReceipt.logs.find((log: any) => {
        try {
            const parsed = limitOrderEngine.interface.parseLog(log);
            return parsed?.name === 'LimitOrderCreated';
        } catch {
            return false;
        }
    });

    if (!sellOrderLog) {
        throw new Error("LimitOrderCreated event not found for sell order");
    }

    const sellParsedLog = limitOrderEngine.interface.parseLog(sellOrderLog);
    const sellOrderId = sellParsedLog?.args.orderId;
    console.log("✅ Sell Order Created with ID:", sellOrderId.toString());
    console.log("📊 Sell Order: 0.1 WETH → USDC at ≥3000 USDC/WETH");

    // Wait before verification
    console.log("\n⏳ Waiting 30 seconds before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    // Verify contract
    console.log("\n🔍 Starting contract verification...");
    
    console.log("Verifying LimitOrderEngine...");
    const limitOrderVerified = await verifyContract(limitOrderAddress, [treasury, initialRouter]);
    console.log(limitOrderVerified ? "✅ LimitOrderEngine verified!" : "❌ LimitOrderEngine verification failed");

    return {
        limitOrderEngine: limitOrderAddress,
        mockUSDC: mockUSDCAddress,
        mockWETH: mockWETHAddress,
        buyOrderId: buyOrderId.toString(),
        sellOrderId: sellOrderId.toString(),
        verified: {
            limitOrder: limitOrderVerified
        }
    };
}

main()
    .then((result) => {
        if (result) {
            console.log("\n🎉 === Limit Order Deployment Summary ===");
            console.log("📍 Limit Order Engine:", result.limitOrderEngine, result.verified.limitOrder ? "✅" : "❌");
            console.log("💵 Mock USDC:", result.mockUSDC);
            console.log("🪙 Mock WETH:", result.mockWETH);
            console.log("📋 Buy Order ID:", result.buyOrderId, "(100 USDC → WETH at ≤2000 USDC/WETH)");
            console.log("📋 Sell Order ID:", result.sellOrderId, "(0.1 WETH → USDC at ≥3000 USDC/WETH)");
            
            console.log("\n🌐 Explorer Links:");
            console.log("🔗 Limit Order Engine: https://sepolia.arbiscan.io/address/" + result.limitOrderEngine);
        }
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });