import { network } from "hardhat";
import { spawn } from "child_process";
import { promisify } from "util";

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
    console.log("🚀 Deploying contracts with account:", deployer.address);
    console.log("💰 Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");

    // Deploy MockERC20 tokens
    console.log("\n📦 Deploying Mock Tokens...");
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    
    // Deploy USDC mock (6 decimals)
    console.log("Deploying Mock USDC...");
    const mockUSDC = await MockERC20.deploy("Mock USDC", "USDC", 6, 1000000);
    await mockUSDC.waitForDeployment();
    const usdcAddress = await mockUSDC.getAddress();
    console.log("✅ Mock USDC deployed to:", usdcAddress);

    // Deploy WETH mock (18 decimals)
    console.log("Deploying Mock WETH...");
    const mockWETH = await MockERC20.deploy("Mock WETH", "WETH", 18, 1000);
    await mockWETH.waitForDeployment();
    const wethAddress = await mockWETH.getAddress();
    console.log("✅ Mock WETH deployed to:", wethAddress);

    // Deploy DCA Engine
    console.log("\n🏗️  Deploying DCA Engine...");
    const DCAEngine = await ethers.getContractFactory("DCAEngine");
    const treasury = deployer.address;
    const initialRouter = "0x1234567890123456789012345678901234567890"; // Placeholder router
    
    const dcaEngine = await DCAEngine.deploy(treasury, initialRouter);
    await dcaEngine.waitForDeployment();
    const dcaAddress = await dcaEngine.getAddress();
    console.log("✅ DCA Engine deployed to:", dcaAddress);

    // Mint additional tokens to deployer
    console.log("\n🪙 Minting tokens...");
    await mockUSDC.mint(deployer.address, ethers.parseUnits("100", 6));
    await mockWETH.mint(deployer.address, ethers.parseUnits("100", 18));
    console.log("✅ Minted 100 USDC and 100 WETH to deployer");

    // Check balances
    const usdcBalance = await mockUSDC.balanceOf(deployer.address);
    const wethBalance = await mockWETH.balanceOf(deployer.address);
    console.log("💳 Deployer USDC balance:", ethers.formatUnits(usdcBalance, 6));
    console.log("💳 Deployer WETH balance:", ethers.formatUnits(wethBalance, 18));

    // Create a sample DCA order
    console.log("\n📋 Creating sample DCA order...");
    const totalAmount = ethers.parseUnits("50", 6); // 50 USDC
    const installments = 5;
    const intervalSeconds = 3600; // 1 hour
    const minOutputPerSwap = ethers.parseUnits("0.001", 18);
    const outputReceiver = deployer.address;

    // Approve DCA contract to spend USDC
    await mockUSDC.approve(dcaAddress, totalAmount);
    console.log("✅ Approved DCA contract to spend 50 USDC");

    // Create DCA order
    const tx = await dcaEngine.createDCA(
        usdcAddress,
        wethAddress,
        totalAmount,
        installments,
        intervalSeconds,
        minOutputPerSwap,
        outputReceiver
    );

    const receipt = await tx.wait();
    if (!receipt) {
        throw new Error("Transaction receipt is null");
    }
    
    const orderLog = receipt.logs.find((log: any) => {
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
    
    const parsedLog = dcaEngine.interface.parseLog(orderLog);
    const orderIdValue = parsedLog?.args.orderId;
    
    console.log("✅ Created DCA order with ID:", orderIdValue.toString());

    // Get order details
    const order = await dcaEngine.orders(orderIdValue);
    console.log("⏰ Next execution time:", new Date(Number(order.nextExecutionTime) * 1000).toISOString());

    // Wait before verification
    console.log("\n⏳ Waiting 30 seconds before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    // Verify contracts
    console.log("\n🔍 Starting contract verification...");
    
    console.log("Verifying MockUSDC...");
    const usdcVerified = await verifyContract(usdcAddress, ["Mock USDC", "USDC", 6, 1000000]);
    console.log(usdcVerified ? "✅ MockUSDC verified!" : "❌ MockUSDC verification failed");

    console.log("Verifying MockWETH...");
    const wethVerified = await verifyContract(wethAddress, ["Mock WETH", "WETH", 18, 1000]);
    console.log(wethVerified ? "✅ MockWETH verified!" : "❌ MockWETH verification failed");

    console.log("Verifying DCAEngine...");
    const dcaVerified = await verifyContract(dcaAddress, [treasury, initialRouter]);
    console.log(dcaVerified ? "✅ DCAEngine verified!" : "❌ DCAEngine verification failed");

    return {
        mockUSDC: usdcAddress,
        mockWETH: wethAddress,
        dcaEngine: dcaAddress,
        orderId: orderIdValue.toString(),
        verified: {
            usdc: usdcVerified,
            weth: wethVerified,
            dca: dcaVerified
        }
    };
}

main()
    .then((result) => {
        if (result) {
            console.log("\n🎉 === Deployment & Verification Summary ===");
            console.log("📍 Mock USDC:", result.mockUSDC, result.verified.usdc ? "✅" : "❌");
            console.log("📍 Mock WETH:", result.mockWETH, result.verified.weth ? "✅" : "❌");
            console.log("📍 DCA Engine:", result.dcaEngine, result.verified.dca ? "✅" : "❌");
            console.log("📋 Sample Order ID:", result.orderId);
            
            console.log("\n🌐 Explorer Links:");
            console.log("🔗 Mock USDC: https://sepolia.arbiscan.io/address/" + result.mockUSDC);
            console.log("🔗 Mock WETH: https://sepolia.arbiscan.io/address/" + result.mockWETH);
            console.log("🔗 DCA Engine: https://sepolia.arbiscan.io/address/" + result.dcaEngine);
        }
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Deployment failed:", error);
        process.exit(1);
    });