import { network } from "hardhat";
import hre from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying contracts with account:", deployer.address);
    if(!deployer.address){
        return
    }
    console.log("Account balance:", (await deployer.provider!.getBalance(deployer.address)).toString());

    // Deploy MockERC20 tokens
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    
    // Deploy USDC mock (6 decimals)
    const mockUSDC = await MockERC20.deploy("Mock USDC", "USDC", 6, 1000000); // 1M USDC
    await mockUSDC.waitForDeployment();
    console.log("Mock USDC deployed to:", await mockUSDC.getAddress());

    // Deploy WETH mock (18 decimals)
    const mockWETH = await MockERC20.deploy("Mock WETH", "WETH", 18, 1000); // 1000 WETH
    await mockWETH.waitForDeployment();
    console.log("Mock WETH deployed to:", await mockWETH.getAddress());

    // Deploy DCA Engine
    const DCAEngine = await ethers.getContractFactory("DCAEngine");
    const treasury = deployer.address; // Use deployer as treasury for testing
    const initialRouter = "0x1234567890123456789012345678901234567890"; // Placeholder router
    
    const dcaEngine = await DCAEngine.deploy(treasury, initialRouter);
    await dcaEngine.waitForDeployment();
    console.log("DCA Engine deployed to:", await dcaEngine.getAddress());

    // Wait a bit before verification
    console.log("Waiting 30 seconds before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    // Verify contracts
    try {
        console.log("Verifying MockUSDC...");
        await hre.run("verify:verify", {
            address: await mockUSDC.getAddress(),
            constructorArguments: ["Mock USDC", "USDC", 6, 1000000],
        });
        console.log("MockUSDC verified!");
    } catch (error) {
        console.log("MockUSDC verification failed:", error);
    }

    try {
        console.log("Verifying MockWETH...");
        await hre.run("verify:verify", {
            address: await mockWETH.getAddress(),
            constructorArguments: ["Mock WETH", "WETH", 18, 1000],
        });
        console.log("MockWETH verified!");
    } catch (error) {
        console.log("MockWETH verification failed:", error);
    }

    try {
        console.log("Verifying DCAEngine...");
        await hre.run("verify:verify", {
            address: await dcaEngine.getAddress(),
            constructorArguments: [treasury, initialRouter],
        });
        console.log("DCAEngine verified!");
    } catch (error) {
        console.log("DCAEngine verification failed:", error);
    }

    // Mint additional tokens to deployer
    await mockUSDC.mint(deployer.address, ethers.parseUnits("100", 6)); // 100 USDC
    await mockWETH.mint(deployer.address, ethers.parseUnits("100", 18)); // 100 WETH
    
    console.log("Minted 100 USDC and 100 WETH to deployer");

    // Check balances
    const usdcBalance = await mockUSDC.balanceOf(deployer.address);
    const wethBalance = await mockWETH.balanceOf(deployer.address);
    
    console.log("Deployer USDC balance:", ethers.formatUnits(usdcBalance, 6));
    console.log("Deployer WETH balance:", ethers.formatUnits(wethBalance, 18));

    // Create a sample DCA order
    const totalAmount = ethers.parseUnits("50", 6); // 50 USDC
    const installments = 5; // 5 installments
    const intervalSeconds = 3600; // 1 hour
    const minOutputPerSwap = ethers.parseUnits("0.001", 18); // Minimum 0.001 WETH per swap
    const outputReceiver = deployer.address;

    // Approve DCA contract to spend USDC
    await mockUSDC.approve(await dcaEngine.getAddress(), totalAmount);
    console.log("Approved DCA contract to spend 50 USDC");

    // Create DCA order
    const tx = await dcaEngine.createDCA(
        await mockUSDC.getAddress(),     // input token (USDC)
        await mockWETH.getAddress(),     // output token (WETH)
        totalAmount,          // 50 USDC total
        installments,         // 5 installments
        intervalSeconds,      // 1 hour intervals
        minOutputPerSwap,     // min output per swap
        outputReceiver        // output receiver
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
    
    console.log("Created DCA order with ID:", orderIdValue.toString());
    console.log("Order details:");
    console.log("- Input: 50 USDC");
    console.log("- Output: WETH");
    console.log("- 5 installments of 10 USDC each");
    console.log("- 1 hour intervals");

    // Get order details
    const order = await dcaEngine.orders(orderIdValue);
    console.log("Next execution time:", new Date(Number(order.nextExecutionTime) * 1000).toISOString());

    return {
        mockUSDC: await mockUSDC.getAddress(),
        mockWETH: await mockWETH.getAddress(),
        dcaEngine: await dcaEngine.getAddress(),
        orderId: orderIdValue.toString()
    };
}

main()
    .then((addresses) => {
        if (addresses) {
            console.log("\n=== Deployment Summary ===");
            console.log("Mock USDC:", addresses.mockUSDC);
            console.log("Mock WETH:", addresses.mockWETH);
            console.log("DCA Engine:", addresses.dcaEngine);
            console.log("Sample Order ID:", addresses.orderId);
        }
        process.exit(0);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });