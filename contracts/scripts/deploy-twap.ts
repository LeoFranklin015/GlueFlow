import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("🚀 Deploying contracts with account:", deployer.address);
  console.log(
    "💰 Account balance:",
    ethers.formatEther(await deployer.provider!.getBalance(deployer.address)),
    "ETH"
  );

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
  console.log("\n🏗️  Deploying TWAP Engine...");
  const TWAPEngine = await ethers.getContractFactory("TWAPEngine");

  const twapEngine = await TWAPEngine.deploy();
  await twapEngine.waitForDeployment();
  const twapAddress = await twapEngine.getAddress();
  console.log("✅ TWAP Engine deployed to:", twapAddress);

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
}

main()
  .then((result) => {})
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
