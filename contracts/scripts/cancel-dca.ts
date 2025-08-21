// execute WHYPE to HYPE

import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "hyperEVM",
  chainType: "generic",
});

async function main() {
  const [deployer] = await ethers.getSigners();

  // Use the newly deployed contract addresses
  const HYPEAddress = "0x2222222222222222222222222222222222222222";
  const WHYPEAddress = "0x5555555555555555555555555555555555555555";
  const dcaEngineAddress = "0xf04c6341B704872C3712F1dF70dcE55407D88DBA";

  // Get contract instances
  const HYPE = await ethers.getContractAt("MockERC20", HYPEAddress);
  const WHYPE = await ethers.getContractAt("MockERC20", WHYPEAddress);
  const dcaEngine = await ethers.getContractAt(
    "DCAEngineMainnet",
    dcaEngineAddress
  );

  const createTx = await dcaEngine.cancelDCA(3);

  const createReceipt = await createTx.wait();
  //   if (!createReceipt) {
  //     throw new Error("Create transaction receipt is null");
  //   }

  //   const orderLog = createReceipt.logs.find((log: any) => {
  //     try {
  //       const parsed = dcaEngine.interface.parseLog(log);
  //       return parsed?.name === "DCAOrderCreated";
  //     } catch {
  //       return false;
  //     }
  //   });

  //   if (!orderLog) {
  //     throw new Error("DCAOrderCreated event not found");
  //   }
}

main()
  .then(() => {
    console.log("✅ Test completed successfully!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Test failed:", error);
    process.exit(1);
  });
