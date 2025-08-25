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
  const FEUSDAddress = "0x02c6a2fa58cc01a18b8d9e00ea48d65e4df26c70";
  const dcaEngineAddress = "0x1ce34fF3423609bC211651397cCBaBF693eA028F";

  // Get contract instances
  const HYPE = await ethers.getContractAt("MockERC20", HYPEAddress);
  const WHYPE = await ethers.getContractAt("MockERC20", WHYPEAddress);
  const dcaEngine = await ethers.getContractAt(
    "DCAEngineMainnet",
    dcaEngineAddress
  );

  // Create DCA order: 30 USDC total, 3 installments of 10 USDC each, every 30 seconds
  const totalAmount = ethers.parseUnits("0.0001", 18); // 30 USDC
  console.log(totalAmount);

  let data: any;

  const url = "https://router.gluex.xyz/v1/quote";
  const options = {
    method: "POST",
    headers: {
      "x-api-key": "eprpDIHiexPmJCL8zdkNyashsd6rnF4P",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chainID: "hyperevm",
      inputToken: HYPEAddress,
      outputToken: FEUSDAddress,
      inputAmount: totalAmount.toString(),
      orderType: "SELL",
      userAddress: dcaEngineAddress,
      outputReceiver: deployer.address,
      uniquePID:
        "92e7b952cbb29e02c573555010bedcdaf84a9f27fa8ebaa14f6a6eaa8e2b43f2",
    }),
  };

  try {
    const response = await fetch(url, options);
    data = await response.json();
  } catch (error) {
    console.error(error);
  }

  console.log(data.result.router);
  //   console.log(data.result.calldata);

  const gasEstimate = await dcaEngine.executeDCA.estimateGas(
    1,
    data.result.router,
    data.result.calldata
  );
  console.log(`✅ Gas estimate: ${gasEstimate.toString()}`);
  const gasLimit = 1000000000; // 10M gas limit
  const gasPrice = await ethers.provider.getFeeData();

  console.log(gasPrice);

  const createTx = await dcaEngine.executeDCA(
    1,
    data.result.router,
    data.result.calldata
  );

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
