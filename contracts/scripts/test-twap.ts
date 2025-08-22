import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log(
    "📋 Creating TWAP Order: 1000 USDC → WETH over 2 minutes (4 chunks)"
  );
  console.log("👤 User:", deployer.address);

  // Contract addresses
  const mockUSDCAddress = "0x72A31c5dc7620E81B1a1AbaC7a59D01E3B21cb3e";
  const mockWETHAddress = "0x2A89303E7C5D47c1384fff158a69cB66F1fF9494";
  const twapEngineAddress = "0x8535AA9B01D3F0EafFa426fa28f6E33969FE65b9";

  // Get contract instances
  const mockUSDC = await ethers.getContractAt("MockERC20", mockUSDCAddress);
  const mockWETH = await ethers.getContractAt("MockERC20", mockWETHAddress);
  const twapEngine = await ethers.getContractAt(
    "TWAPEngine",
    twapEngineAddress
  );

  console.log("🔗 TWAP Engine:", twapEngineAddress);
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

  // TWAP order parameters
  const totalAmount = ethers.parseUnits("1000", 6); // 1000 USDC
  const chunks = 4;
  const timeWindow = 120; // 2 minutes in seconds
  const amountPerChunk = totalAmount / BigInt(chunks); // 250 USDC per chunk
  const outputReceiver = deployer.address;

  console.log("\n📋 TWAP Order Details:");
  console.log("💵 Input Amount:", ethers.formatUnits(totalAmount, 6), "USDC");
  console.log("🪙 Output Token: WETH");
  console.log("📦 Chunks:", chunks);
  console.log("⏰ Time Window:", timeWindow, "seconds (2 minutes)");
  console.log(
    "💰 Amount per Chunk:",
    ethers.formatUnits(amountPerChunk, 6),
    "USDC"
  );
  console.log("👤 Output Receiver:", outputReceiver);

  // Calculate execution timeline with latency
  const chunkInterval = timeWindow / chunks; // 30 seconds
  const latencyBuffer = 15 * chunks; // 15 seconds * 4 chunks = 60 seconds
  const extendedEndTime = timeWindow + latencyBuffer; // 120 + 60 = 180 seconds

  console.log("\n⏰ Execution Timeline (with 15s latency buffer):");
  console.log("Chunk Interval:", chunkInterval, "seconds (30 seconds)");
  console.log("Total Latency Buffer:", latencyBuffer, "seconds");
  console.log("Extended End Time:", extendedEndTime, "seconds (3 minutes)");

  console.log("\n📅 Detailed Schedule:");
  console.log("0:00    → Order Created");
  console.log("0:30    → Chunk 1: 250 USDC → WETH");
  console.log("1:00    → Chunk 2: 250 USDC → WETH");
  console.log("1:30    → Chunk 3: 250 USDC → WETH");
  console.log("2:00    → Chunk 4: 250 USDC → WETH");
  console.log("3:00    → Extended deadline (accommodates keeper delays)");

  // Check if user has enough USDC
  const usdcBalance = await mockUSDC.balanceOf(deployer.address);
  if (usdcBalance < totalAmount) {
    console.log("❌ Insufficient USDC balance");
    console.log("   Required:", ethers.formatUnits(totalAmount, 6), "USDC");
    console.log("   Available:", ethers.formatUnits(usdcBalance, 6), "USDC");
    return;
  }

  try {
    // Approve USDC spending
    console.log("\n✅ Approving TWAP contract to spend USDC...");
    const approveTx = await mockUSDC.approve(twapEngineAddress, totalAmount);
    await approveTx.wait();
    console.log("✅ USDC approval successful");

    // Create the TWAP order
    console.log("\n🚀 Creating TWAP order...");
    const twapOrderTx = await twapEngine.createTWAP(
      mockUSDCAddress, // input token (USDC)
      mockWETHAddress, // output token (WETH)
      totalAmount, // 1000 USDC
      chunks, // 4 chunks
      timeWindow, // 120 seconds (2 minutes)
      outputReceiver // output receiver
    );

    console.log("⏳ Waiting for transaction confirmation...");
    const twapReceipt = await twapOrderTx.wait();

    if (twapReceipt) {
      // Find the TWAPOrderCreated event
      const orderCreatedEvent = twapReceipt.logs.find((log: any) => {
        try {
          const parsed = twapEngine.interface.parseLog(log);
          return parsed?.name === "TWAPOrderCreated";
        } catch {
          return false;
        }
      });

      if (orderCreatedEvent) {
        const parsedEvent = twapEngine.interface.parseLog(orderCreatedEvent);
        const orderId = parsedEvent?.args.orderId;

        console.log("✅ TWAP Order Created Successfully!");
        console.log("📋 Order ID:", orderId.toString());
        console.log("👤 User:", parsedEvent?.args.user);
        console.log("💵 Input Token:", parsedEvent?.args.inputToken);
        console.log("🪙 Output Token:", parsedEvent?.args.outputToken);
        console.log(
          "💰 Total Amount:",
          ethers.formatUnits(parsedEvent?.args.totalAmount, 6),
          "USDC"
        );
        console.log("📦 Chunks:", parsedEvent?.args.chunks.toString());
        console.log(
          "⏰ Time Window:",
          parsedEvent?.args.timeWindow.toString(),
          "seconds"
        );

        // Get the full order details from the contract
        const orderDetails = await twapEngine.getOrderInfo(orderId);
        console.log("\n📊 Full Order Details:");
        console.log("   👤 User:", orderDetails[0]);
        console.log("   💵 Input Token:", orderDetails[1]);
        console.log("   🪙 Output Token:", orderDetails[2]);
        console.log(
          "   💰 Total Amount:",
          ethers.formatUnits(orderDetails[3], 6),
          "USDC"
        );
        console.log(
          "   💰 Amount per Chunk:",
          ethers.formatUnits(orderDetails[4], 6),
          "USDC"
        );
        console.log("   📦 Chunks Left:", orderDetails[5].toString());
        console.log("   📦 Total Chunks:", orderDetails[6].toString());
        console.log(
          "   ⏰ Time Window:",
          orderDetails[7].toString(),
          "seconds"
        );
        console.log(
          "   🕐 Start Time:",
          new Date(Number(orderDetails[8]) * 1000).toISOString()
        );
        console.log(
          "   ⏰ End Time:",
          new Date(Number(orderDetails[9]) * 1000).toISOString()
        );
        console.log(
          "   ⏰ Next Execution:",
          new Date(Number(orderDetails[10]) * 1000).toISOString()
        );
        console.log("   👤 Output Receiver:", orderDetails[11]);
        console.log("   ✅ Is Active:", orderDetails[12] ? "Yes" : "No");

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
          ethers.formatUnits(await mockUSDC.balanceOf(twapEngineAddress), 6)
        );

        // Get executable orders
        console.log("\n🔍 Checking executable orders...");
        const executableOrders = await twapEngine.getExecutableOrders();
        console.log(
          "Executable orders:",
          executableOrders.map((id) => id.toString())
        );

        console.log("\n🎯 Order Summary:");
        console.log(
          `   Buy WETH with ${ethers.formatUnits(totalAmount, 6)} USDC`
        );
        console.log(
          `   Over ${timeWindow} seconds (2 minutes) in ${chunks} chunks`
        );
        console.log(
          `   Amount per chunk: ${ethers.formatUnits(amountPerChunk, 6)} USDC`
        );
        console.log(`   Order ID: ${orderId}`);
        console.log(`   Status: ${orderDetails[12] ? "Active" : "Inactive"}`);

        // Now let's execute ALL chunks until the order is completed
        console.log("\n🚀 Starting TWAP execution loop...");
        const mockRouterAddress = "0x1234567890123456789012345678901234567890"; // Mock router address
        const mockCalldata = "0x"; // Mock calldata

        let currentOrderDetails = orderDetails;
        let chunkNumber = 1;

        while (currentOrderDetails[5] > BigInt(0) && currentOrderDetails[12]) {
          // chunksLeft > 0 && isActive
          console.log(`\n📦 === Executing Chunk ${chunkNumber} ===`);

          // Check if we need to wait for execution time
          const currentTime = Math.floor(Date.now() / 1000);
          const nextExecTime = Number(currentOrderDetails[10]); // nextExecutionTime
          const waitTime = Math.max(0, nextExecTime - currentTime);

          if (waitTime > 0) {
            console.log(
              `⏳ Waiting ${waitTime} seconds for chunk ${chunkNumber} execution time...`
            );
            console.log(
              `   Current time: ${new Date(currentTime * 1000).toISOString()}`
            );
            console.log(
              `   Next execution: ${new Date(
                nextExecTime * 1000
              ).toISOString()}`
            );

            // Wait for the execution time
            await new Promise((resolve) =>
              setTimeout(resolve, (waitTime + 1) * 1000)
            );
            console.log(`✅ Wait completed, executing chunk ${chunkNumber}...`);
          } else {
            console.log(
              `✅ Ready to execute chunk ${chunkNumber} immediately!`
            );
          }

          // Execute the chunk
          try {
            console.log(`🚀 Executing chunk ${chunkNumber}...`);
            const executeTx = await twapEngine.executeTWAP(
              orderId,
              mockRouterAddress,
              mockCalldata
            );

            console.log("⏳ Waiting for execution transaction confirmation...");
            const executeReceipt = await executeTx.wait();

            if (executeReceipt) {
              console.log(`✅ Chunk ${chunkNumber} executed successfully!`);
              console.log("📝 Transaction hash:", executeReceipt.hash);

              // Get updated order details
              currentOrderDetails = await twapEngine.getOrderInfo(orderId);
              console.log(`\n📊 Order Details after Chunk ${chunkNumber}:`);
              console.log(
                "   📦 Chunks Left:",
                currentOrderDetails[5].toString()
              );
              console.log(
                "   💰 Remaining Amount:",
                ethers.formatUnits(currentOrderDetails[3], 6),
                "USDC"
              );
              console.log(
                "   ⏰ Next Execution:",
                new Date(Number(currentOrderDetails[10]) * 1000).toISOString()
              );
              console.log(
                "   ✅ Is Active:",
                currentOrderDetails[12] ? "Yes" : "No"
              );

              // Check balances after execution
              console.log(`\n💰 Balances after chunk ${chunkNumber}:`);
              console.log(
                "💵 USDC:",
                ethers.formatUnits(
                  await mockUSDC.balanceOf(deployer.address),
                  6
                )
              );
              console.log(
                "🪙 WETH:",
                ethers.formatUnits(
                  await mockWETH.balanceOf(deployer.address),
                  18
                )
              );
              console.log(
                "💵 USDC in contract:",
                ethers.formatUnits(
                  await mockUSDC.balanceOf(twapEngineAddress),
                  6
                )
              );

              // Check executable orders
              const updatedExecutableOrders =
                await twapEngine.getExecutableOrders();
              console.log(
                "\n🔍 Executable orders:",
                updatedExecutableOrders.map((id) => id.toString())
              );

              chunkNumber++;

              // Check if order is completed
              if (currentOrderDetails[5] === BigInt(0)) {
                console.log("\n🎉 === TWAP ORDER COMPLETED! ===");
                console.log("✅ All chunks have been executed successfully!");
                console.log("📊 Final order status: COMPLETED");
                break;
              }

              if (!currentOrderDetails[12]) {
                console.log("\n⚠️ === TWAP ORDER DEACTIVATED ===");
                console.log("❌ Order is no longer active");
                break;
              }
            } else {
              console.log(
                `❌ Chunk ${chunkNumber} execution transaction receipt is null`
              );
              break;
            }
          } catch (executeError: any) {
            console.error(
              `❌ Failed to execute chunk ${chunkNumber}:`,
              executeError
            );
            console.error(
              "Error details:",
              executeError.reason || executeError.message
            );
            break;
          }
        }

        // Final summary
        console.log("\n🏁 === EXECUTION LOOP COMPLETED ===");
        if (currentOrderDetails[5] === BigInt(0)) {
          console.log("✅ Status: All chunks executed successfully");
          console.log("💰 Final remaining amount: 0 USDC");
          console.log("📦 Final chunks left: 0");
        } else {
          console.log("⚠️ Status: Execution stopped before completion");
          console.log(
            `💰 Remaining amount: ${ethers.formatUnits(
              currentOrderDetails[3],
              6
            )} USDC`
          );
          console.log(`📦 Chunks left: ${currentOrderDetails[5].toString()}`);
        }

        return {
          orderId: orderId.toString(),
          status: "created",
          contractAddress: twapEngineAddress,
          orderDetails: {
            totalAmount: ethers.formatUnits(totalAmount, 6),
            chunks: chunks,
            timeWindow: timeWindow,
            amountPerChunk: ethers.formatUnits(amountPerChunk, 6),
          },
        };
      } else {
        console.log("❌ TWAPOrderCreated event not found in transaction");
        return { status: "error", message: "Event not found" };
      }
    } else {
      console.log("❌ Transaction receipt is null");
      return { status: "error", message: "No receipt" };
    }
  } catch (error: any) {
    console.error("❌ Failed to create TWAP order:", error);
    console.error("Error details:", error.reason || error.message);
    return { status: "error", message: error.reason || error.message };
  }
}

main()
  .then((result) => {
    if (result && result.status === "created") {
      console.log("\n🎉 === TWAP Order Creation Summary ===");
      console.log("✅ Status: Order created successfully");
      console.log("📋 Order ID:", result.orderId);
      console.log("🔗 Contract:", result.contractAddress);
      console.log("💰 Total Amount:", result.orderDetails!.totalAmount, "USDC");
      console.log("📦 Chunks:", result.orderDetails!.chunks);
      console.log(
        "⏰ Time Window:",
        result.orderDetails!.timeWindow,
        "seconds"
      );
      console.log(
        "💰 Amount per Chunk:",
        result.orderDetails!.amountPerChunk,
        "USDC"
      );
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
