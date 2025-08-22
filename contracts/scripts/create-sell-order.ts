import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("📋 Creating Sell Limit Order");
  console.log("👤 User:", deployer.address);

  // Contract addresses
  const mockUSDCAddress = "0x212E753B9A232800a26171b98D12623682737B12";
  const mockWETHAddress = "0xC0E10134e6d2bef7a02162e509867D80fb2982B1";
  const limitOrderEngineAddress = "0x662f2A8ba327c046627cB0BEb23408A92B5A22Cc";

  // Get contract instances
  const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
  const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);
  const limitOrderEngine = await ethers.getContractAt(
    "LimitOrderEngine",
    limitOrderEngineAddress
  );

  console.log("🔗 Limit Order Engine:", limitOrderEngineAddress);
  console.log("💵 Mock USDC:", mockUSDCAddress);
  console.log("🪙 Mock WETH:", mockWETHAddress);

  // Check initial balances
  console.log("\n💰 Initial balances:");
  console.log(
    "💵 USDC:",
    ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6)
  );
  console.log(
    "🪙 WETH:",
    ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18)
  );

  // Sell order parameters
  const sellOrderAmount = ethers.parseUnits("0.05", 18); // 0.05 WETH
  const sellLimitPrice = ethers.parseUnits("2800", 18); // 2800 USDC per WETH (scaled by 1e18)
  const expiryBlocks = 2000; // Expire in 2000 blocks (~6-8 hours on Arbitrum)
  const minOutputSell = ethers.parseUnits("140", 6); // Minimum 140 USDC (0.05 * 2800)

  console.log("\n📋 Sell Order Details:");
  console.log(
    "🪙 Input Amount:",
    ethers.formatUnits(sellOrderAmount, 18),
    "WETH"
  );
  console.log(
    "💲 Limit Price:",
    ethers.formatUnits(sellLimitPrice, 18),
    "USDC/WETH"
  );
  console.log("📅 Expiry Blocks:", expiryBlocks.toString());
  console.log("🎯 Min Output:", ethers.formatUnits(minOutputSell, 6), "USDC");
  console.log("📝 Order Type: Sell WETH → USDC when price ≥ 2800 USDC/WETH");

  // Check if user has enough WETH
  const wethBalance = await mockWETH.balanceOf(deployer.address);
  if (wethBalance < sellOrderAmount) {
    console.log("❌ Insufficient WETH balance");
    console.log(
      "   Required:",
      ethers.formatUnits(sellOrderAmount, 18),
      "WETH"
    );
    console.log("   Available:", ethers.formatUnits(wethBalance, 18), "WETH");
    return;
  }

  try {
    // Approve WETH spending
    console.log("\n✅ Approving Limit Order contract to spend WETH...");
    const approveTx = await mockWETH.approve(
      limitOrderEngineAddress,
      sellOrderAmount
    );
    await approveTx.wait();
    console.log("✅ WETH approval successful");

    // Create the sell order
    console.log("\n🚀 Creating sell limit order...");
    const sellOrderTx = await limitOrderEngine.createLimitOrder(
      mockWETHAddress, // input token (WETH)
      mockUSDCAddress, // output token (USDC)
      sellOrderAmount, // 0.05 WETH
      sellLimitPrice, // 2800 USDC/WETH limit price
      false, // is sell order (false = sell)
      (await ethers.provider.getBlockNumber()) + expiryBlocks, // expiry block
      minOutputSell // min output
    );

    console.log("⏳ Waiting for transaction confirmation...");
    const sellReceipt = await sellOrderTx.wait();

    if (sellReceipt) {
      // Find the LimitOrderCreated event
      const orderCreatedEvent = sellReceipt.logs.find((log: any) => {
        try {
          const parsed = limitOrderEngine.interface.parseLog(log);
          return parsed?.name === "LimitOrderCreated";
        } catch {
          return false;
        }
      });

      if (orderCreatedEvent) {
        const parsedEvent =
          limitOrderEngine.interface.parseLog(orderCreatedEvent);
        const orderId = parsedEvent?.args.orderId;

        console.log("✅ Sell Order Created Successfully!");
        console.log("📋 Order ID:", orderId.toString());
        console.log("👤 User:", parsedEvent?.args.user);
        console.log("🪙 Input Token:", parsedEvent?.args.inputToken);
        console.log("💵 Output Token:", parsedEvent?.args.outputToken);
        console.log(
          "💰 Input Amount:",
          ethers.formatUnits(parsedEvent?.args.inputAmount, 18),
          "WETH"
        );
        console.log(
          "💲 Limit Price:",
          ethers.formatUnits(parsedEvent?.args.limitPrice, 18),
          "USDC/WETH"
        );
        console.log(
          "📝 Is Buy:",
          parsedEvent?.args.isBuy ? "Yes" : "No (Sell)"
        );

        // Get the full order details from the contract
        const orderDetails = await limitOrderEngine.orders(orderId);
        console.log("\n📊 Full Order Details:");
        console.log("   👤 User:", orderDetails.user);
        console.log("   🪙 Input Token:", orderDetails.inputToken);
        console.log("   💵 Output Token:", orderDetails.outputToken);
        console.log(
          "   💰 Input Amount:",
          ethers.formatUnits(orderDetails.inputAmount, 18),
          "WETH"
        );
        console.log(
          "   💲 Limit Price:",
          ethers.formatUnits(orderDetails.limitPrice, 18),
          "USDC/WETH"
        );
        console.log("   📝 Is Buy:", orderDetails.isBuy ? "Yes" : "No (Sell)");
        console.log("   📅 Expiry Block:", orderDetails.expiryBlock.toString());
        console.log(
          "   🎯 Min Output:",
          ethers.formatUnits(orderDetails.minOutputPerSwap, 6),
          "USDC"
        );
        console.log(
          "   ✅ Executed:",
          orderDetails.executed ? "Yes" : "No (Pending)"
        );

        // Check balances after order creation
        console.log("\n💰 Balances after order creation:");
        console.log(
          "💵 USDC:",
          ethers.formatUnits(await mockUSDC.balanceOf(deployer.address), 6)
        );
        console.log(
          "🪙 WETH:",
          ethers.formatUnits(await mockWETH.balanceOf(deployer.address), 18)
        );
        console.log(
          "💵 USDC in contract:",
          ethers.formatUnits(
            await mockUSDC.balanceOf(limitOrderEngineAddress),
            6
          )
        );
        console.log(
          "🪙 WETH in contract:",
          ethers.formatUnits(
            await mockWETH.balanceOf(limitOrderEngineAddress),
            18
          )
        );

        // Calculate estimated expiry time
        const currentBlock = await ethers.provider.getBlockNumber();
        const blocksUntilExpiry =
          Number(orderDetails.expiryBlock) - currentBlock;
        const estimatedExpiryMinutes = Math.round(
          (blocksUntilExpiry * 12) / 60
        );

        console.log("\n⏰ Order Expiry Info:");
        console.log("   📅 Current Block:", currentBlock);
        console.log("   ⏰ Expiry Block:", orderDetails.expiryBlock.toString());
        console.log("   🕐 Blocks Until Expiry:", blocksUntilExpiry);
        console.log(
          "   ⏱️  Estimated Time Until Expiry:",
          estimatedExpiryMinutes,
          "minutes"
        );

        console.log("\n🎯 Order Summary:");
        console.log(`   Sell ${ethers.formatUnits(sellOrderAmount, 18)} WETH`);
        console.log(
          `   When price ≥ ${ethers.formatUnits(sellLimitPrice, 18)} USDC/WETH`
        );
        console.log(
          `   Minimum output: ${ethers.formatUnits(minOutputSell, 6)} USDC`
        );
        console.log(`   Order ID: ${orderId}`);
        console.log(
          `   Status: ${
            orderDetails.executed ? "Executed" : "Pending Execution"
          }`
        );

        return {
          orderId: orderId.toString(),
          status: "created",
          contractAddress: limitOrderEngineAddress,
          orderDetails: {
            inputAmount: ethers.formatUnits(sellOrderAmount, 18),
            limitPrice: ethers.formatUnits(sellLimitPrice, 18),
            expiryBlock: orderDetails.expiryBlock.toString(),
            minOutput: ethers.formatUnits(minOutputSell, 6),
          },
        };
      } else {
        console.log("❌ LimitOrderCreated event not found in transaction");
        return { status: "error", message: "Event not found" };
      }
    } else {
      console.log("❌ Transaction receipt is null");
      return { status: "error", message: "No receipt" };
    }
  } catch (error: any) {
    console.error("❌ Failed to create sell order:", error);
    console.error("Error details:", error.reason || error.message);
    return { status: "error", message: error.reason || error.message };
  }
}

main()
  .then((result) => {
    if (result && result.status === "created") {
      console.log("\n🎉 === Sell Order Creation Summary ===");
      console.log("✅ Status: Order created successfully");
      console.log("📋 Order ID:", result.orderId);
      console.log("🔗 Contract:", result.contractAddress);
      console.log("💰 Input Amount:", result.orderDetails!.inputAmount, "WETH");
      console.log(
        "💲 Limit Price:",
        result.orderDetails!.limitPrice,
        "USDC/WETH"
      );
      console.log("🎯 Min Output:", result.orderDetails!.minOutput, "USDC");
      console.log("📅 Expiry Block:", result.orderDetails!.expiryBlock);
    } else if (result && result.status === "error") {
      console.log("\n❌ === Error Summary ===");
      console.log("❌ Status: Failed to create order");
      console.log("💬 Error:", result.message);
    }
    console.log("\n✅ Script completed!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Script failed:", error);
    process.exit(1);
  });



