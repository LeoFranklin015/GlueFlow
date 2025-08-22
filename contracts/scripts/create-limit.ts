// Create HYPE to WHYPE

import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "hyperEVM",
  chainType: "generic",
});

async function main() {
  // Use the newly deployed contract addresses
  const OUTPUT_TOKEN = "0x2222222222222222222222222222222222222222"; // This is the special address for native ETH in your contract
  const INPUT_TOKEN = "0x02c6a2fa58cc01a18b8d9e00ea48d65e4df26c70";
  const limitOrderEngineAddress = "0x9bfF30256F44F633b9d39e57E6871bC0BA41D9f5r";

  const WHYPE = await ethers.getContractAt("MockERC20", INPUT_TOKEN);
  const limitOrderEngine = await ethers.getContractAt(
    "LimitOrderEngine",
    limitOrderEngineAddress
  );

  // Create DCA order: 30 USDC total, 3 installments of 10 USDC each, every 30 seconds
  const totalAmount = ethers.parseUnits("0.0009", 18); // 30 USDC
  console.log(totalAmount);
  const HypePriceInUSDC = 42 * 1e6;

  // Approve DCA contract to spend USDC
  await WHYPE.approve(limitOrderEngineAddress, totalAmount);
  console.log("✅ Approved DCA contract to spend 30 USDC");

  const createTx = await limitOrderEngine.createLimitOrder(
    INPUT_TOKEN,
    OUTPUT_TOKEN,
    totalAmount,
    HypePriceInUSDC,
    true,
    (await ethers.provider.getBlockNumber()) + 10000000000000
  );

  const createReceipt = await createTx.wait();
  if (!createReceipt) {
    throw new Error("Create transaction receipt is null");
  }

  const orderLog = createReceipt.logs.find((log: any) => {
    try {
      const parsed = limitOrderEngine.interface.parseLog(log);
      return parsed?.name === "LimitOrderCreated";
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
