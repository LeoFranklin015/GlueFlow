import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "hyperEVM",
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
  // Deploy DCA Engine
  console.log("\n🏗️  Deploying TWAP Engine...");
  const TWAPEngine = await ethers.getContractFactory("TWAPEngine");

  const twapEngine = await TWAPEngine.deploy();
  await twapEngine.waitForDeployment();
  const twapAddress = await twapEngine.getAddress();
  console.log("✅ TWAP Engine deployed to:", twapAddress);
}

main()
  .then((result) => {})
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
