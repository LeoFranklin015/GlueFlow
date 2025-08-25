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
  const dcaEngineAddress = "0x1ce34fF3423609bC211651397cCBaBF693eA028F";

  // Get contract instances
  const HYPE = await ethers.getContractAt("MockERC20", HYPEAddress);
  const WHYPE = await ethers.getContractAt("MockERC20", WHYPEAddress);
  const dcaEngine = await ethers.getContractAt(
    "DCAEngineMainnet",
    dcaEngineAddress
  );

  // Check if order exists and get its details
  const order = await dcaEngine.orders(0);
  if (order.user === ethers.ZeroAddress) {
    console.log("❌ Order 0 doesn't exist");
    return;
  }

  console.log("📋 Order details:");
  console.log("- User:", order.user);
  console.log("- Input Token:", order.inputToken);
  console.log("- Output Token:", order.outputToken);
  console.log("- Total Amount:", order.totalAmount.toString());
  console.log("- Installments Left:", order.installmentsLeft.toString());

  // Check if you're the owner
  if (order.user !== deployer.address) {
    console.log("❌ You're not the owner of this order");
    console.log("Order owner:", order.user);
    console.log("Your address:", deployer.address);
    return;
  }

  // Check if order is already completed
  if (order.installmentsLeft === 0n) {
    console.log("❌ Order is already completed");
    return;
  }

  console.log("✅ Order exists and you're the owner. Proceeding to cancel...");
  const createTx = await dcaEngine.cancelDCA(0);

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
