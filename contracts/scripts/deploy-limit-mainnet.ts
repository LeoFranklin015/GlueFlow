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
  const LimitOrderEngine = await ethers.getContractFactory("LimitOrderEngine");

  const limitOrderEngine = await LimitOrderEngine.deploy();
  await limitOrderEngine.waitForDeployment();
  const limitOrderAddress = await limitOrderEngine.getAddress();
  console.log("✅ Limit Order Engine deployed to:", limitOrderAddress);
}

main()
  .then((result) => {
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
