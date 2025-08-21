// Create HYPE to WHYPE

import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "hyperEVM",
  chainType: "generic",
});

async function main() {
  const [deployer] = await ethers.getSigners();

  // Use the newly deployed contract addresses
  const OUTPUT_TOKEN = "0x2222222222222222222222222222222222222222";
  const INPUT_TOKEN = "0x02c6a2fa58cc01a18b8d9e00ea48d65e4df26c70";
  const dcaEngineAddress = "0xf04c6341B704872C3712F1dF70dcE55407D88DBA";

  // Get contract instances
  const HYPE = await ethers.getContractAt("MockERC20", OUTPUT_TOKEN);
  const WHYPE = await ethers.getContractAt("MockERC20", INPUT_TOKEN);
  const dcaEngine = await ethers.getContractAt(
    "DCAEngineMainnet",
    dcaEngineAddress
  );

  // Create DCA order: 30 USDC total, 3 installments of 10 USDC each, every 30 seconds
  const totalAmount = ethers.parseUnits("0.0009", 18); // 30 USDC
  console.log(totalAmount);
  const installments = 3; // 3 installments
  const intervalSeconds = 30; // 30 seconds
  const outputReceiver = deployer.address;

  // Approve DCA contract to spend USDC
  await WHYPE.approve(dcaEngineAddress, totalAmount);
  console.log("✅ Approved DCA contract to spend 30 USDC");

  // Create DCA order
  const createTx = await dcaEngine.createDCA(
    INPUT_TOKEN,
    OUTPUT_TOKEN,
    totalAmount,
    installments,
    intervalSeconds,
    outputReceiver
  );

  const createReceipt = await createTx.wait();
  if (!createReceipt) {
    throw new Error("Create transaction receipt is null");
  }

  const orderLog = createReceipt.logs.find((log: any) => {
    try {
      const parsed = dcaEngine.interface.parseLog(log);
      return parsed?.name === "DCAOrderCreated";
    } catch {
      return false;
    }
  });

  if (!orderLog) {
    throw new Error("DCAOrderCreated event not found");
  }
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
