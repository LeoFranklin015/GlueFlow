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

  console.log("\n🏗️  Deploying DCA Engine...");
  const DCAEngine = await ethers.getContractFactory("DCAEngineMainnet");

  const dcaEngine = await DCAEngine.deploy();
  await dcaEngine.waitForDeployment();
  const dcaAddress = await dcaEngine.getAddress();
  console.log("✅ DCA Engine deployed to:", dcaAddress);
}

main()
  .then((result) => {
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
