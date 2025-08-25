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
  const twapEngineAddress = "0xf8B934F4813bD5014fE7B425B4BbC2E0911eff0C";

  // Get contract instances
  const HYPE = await ethers.getContractAt("MockERC20", OUTPUT_TOKEN);
  const WHYPE = await ethers.getContractAt("MockERC20", INPUT_TOKEN);
  const twapEngine = await ethers.getContractAt(
    "TWAPEngine",
    twapEngineAddress
  );

  // Create DCA order: 30 USDC total, 3 installments of 10 USDC each, every 30 seconds
  const totalAmount = ethers.parseUnits("0.0009", 18); // 30 USDC
  console.log(totalAmount);
  const chunks = 3;
  const timeWindow = 90;
  const outputReceiver = deployer.address;

  // Approve DCA contract to spend USDC
  await WHYPE.approve(twapEngineAddress, totalAmount);
  console.log("✅ Approved DCA contract to spend 30 USDC");

  // Create DCA order
  const twapOrderTx = await twapEngine.createTWAP(
    INPUT_TOKEN, // input token (USDC)
    OUTPUT_TOKEN, // output token (WETH)
    totalAmount, // 1000 USDC
    chunks, // 4 chunks
    timeWindow, // 120 seconds (2 minutes)
    outputReceiver // output receiver
  );

  const createReceipt = await twapOrderTx.wait();
  if (!createReceipt) {
    throw new Error("Create transaction receipt is null");
  }

  const orderLog = createReceipt.logs.find((log: any) => {
    try {
      const parsed = twapEngine.interface.parseLog(log);
      return parsed?.name === "TWAPOrderCreated";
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
