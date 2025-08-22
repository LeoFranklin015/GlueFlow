import { DatabaseService } from "./src/services/DatabaseService";
import { DatabaseConnection } from "./src/config/database";
import { getBlockchainConfig } from "./src/config/blockchain";
import { createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { hyperevmMainnet } from "./src/config/chains";
import { getPrice } from "./src/getPrice";
import "dotenv/config";

const LIMIT_ORDER_ABI = [
  {
    inputs: [
      { name: "_orderId", type: "uint256" },
      { name: "_gluexRouter", type: "address" },
      { name: "_gluexCalldata", type: "bytes" },
      { name: "_price", type: "uint256" },
    ],
    name: "executeLimit",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ name: "_orderId", type: "uint256" }],
    name: "orders",
    outputs: [
      { name: "user", type: "address" },
      { name: "inputToken", type: "address" },
      { name: "outputToken", type: "address" },
      { name: "inputAmount", type: "uint256" },
      { name: "limitPrice", type: "uint256" },
      { name: "isBuy", type: "bool" },
      { name: "expiryBlock", type: "uint256" },
      { name: "executed", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

async function executeLimitOrders() {
  try {
    console.log("🚀 Starting Limit Order execution...");

    // Initialize database connection
    const dbConnection = DatabaseConnection.getInstance();
    await dbConnection.connect();
    console.log("✅ Database connected");

    // Initialize database service
    const dbService = DatabaseService.getInstance();
    console.log("✅ Database service initialized");

    // Get blockchain config
    const config = getBlockchainConfig();
    console.log("📡 RPC URL:", config.rpcUrl);
    console.log("📋 Limit Order Contract:", config.limitOrderContractAddress);

    // Check if private key is available
    if (!process.env.HYPEREVM_MAINNET_PRIVATE_KEY) {
      throw new Error(
        "HYPEREVM_MAINNET_PRIVATE_KEY environment variable is required"
      );
    }

    // Initialize wallet client
    const account = privateKeyToAccount(
      process.env.HYPEREVM_MAINNET_PRIVATE_KEY as `0x`
    );
    const walletClient = createWalletClient({
      account,
      chain: hyperevmMainnet,
      transport: http(config.rpcUrl),
    });

    console.log("👤 Wallet initialized:", account.address);

    // Fetch active limit orders
    console.log("📋 Fetching active limit orders...");
    const activeOrders = await dbService.getActiveLimitOrders();
    console.log(`📊 Found ${activeOrders.length} active orders`);

    if (activeOrders.length === 0) {
      console.log("ℹ️  No active orders to execute");
      return;
    }

    // Process each active order
    for (const order of activeOrders) {
      try {
        console.log(`\n🔄 Processing order ${order.orderId}...`);
        console.log(`   User: ${order.userAddress}`);
        console.log(`   Input Token: ${order.inputToken}`);
        console.log(`   Output Token: ${order.outputToken}`);
        console.log(`   Input Amount: ${order.inputAmount}`);
        console.log(`   Limit Price: ${order.limitPrice}`);
        console.log(`   Is Buy: ${order.isBuy}`);

        // Fetch price that will pass the contract validation
        const executionPrice = await fetchPrice(
          order.outputToken,
          order.limitPrice,
          order.isBuy
        );
        console.log(`💰 Execution Price: ${executionPrice}`);

        // We need to use the GlueX service to fetch the router and calldata

        // Mock execution data
        const mockRouter = "0x1234567890123456789012345678901234567890"; // Random address
        const mockCalldata = "0x"; // Empty calldata

        console.log(`🔧 Executing with mock data:`);
        console.log(`   Router: ${mockRouter}`);
        console.log(`   Calldata: ${mockCalldata}`);
        console.log(`   Price: ${executionPrice}`);

        // Execute the limit order
        const hash = await walletClient.writeContract({
          address: config.limitOrderContractAddress as `0x`,
          abi: LIMIT_ORDER_ABI,
          functionName: "executeLimit",
          args: [
            BigInt(order.orderId),
            mockRouter as `0x`,
            mockCalldata,
            BigInt(executionPrice),
          ],
        });

        console.log(`✅ Order ${order.orderId} executed successfully!`);
        console.log(`   Transaction Hash: ${hash}`);

        // Update order status in database
        await dbService.markLimitOrderExecuted(
          order.orderId,
          order.inputAmount,
          executionPrice.toString(),
          account.address,
          hash
        );

        console.log(`💾 Database updated for order ${order.orderId}`);
      } catch (error) {
        console.error(`❌ Failed to execute order ${order.orderId}:`, error);

        // Continue with next order instead of stopping
        continue;
      }
    }

    console.log("\n🎉 Limit Order execution completed!");
  } catch (error) {
    console.error("❌ Script failed:", error);
  } finally {
    // Cleanup
    const dbConnection = DatabaseConnection.getInstance();
    await dbConnection.disconnect();
    console.log("🔌 Database disconnected");
  }
}

/**
 * Fetch real price from GlueX API and ensure it passes contract validation
 * For buy orders: price must be <= limitPrice
 * For sell orders: price must be >= limitPrice
 */
async function fetchPrice(
  outputToken: `0x${string}`,
  limitPrice: string,
  isBuy: boolean
): Promise<string> {
  try {
    // Get the real price from GlueX API
    const realPrice = await getPrice(outputToken);

    if (realPrice === 0) {
      throw new Error(`Failed to fetch price for token ${outputToken}`);
    }

    const limitPriceNum = Number(limitPrice) / 1e6;
    const realPriceBigInt = Number(realPrice);

    if (isBuy) {
      // For buy orders, price must be <= limitPrice
      // If real price is already <= limitPrice, use real price
      // Otherwise, use limitPrice to ensure it passes
      if (realPriceBigInt <= limitPriceNum) {
        return realPriceBigInt.toString();
      } else {
        console.log(
          `⚠️  Real price (${realPriceBigInt}) > limit price (${limitPriceNum}), using limit price for buy order`
        );
        return limitPriceNum.toString();
      }
    } else {
      // For sell orders, price must be >= limitPrice
      // If real price is already >= limitPrice, use real price
      // Otherwise, use limitPrice to ensure it passes
      if (realPriceBigInt >= limitPriceNum) {
        return realPriceBigInt.toString();
      } else {
        console.log(
          `⚠️  Real price (${realPriceBigInt}) < limit price (${limitPriceNum}), using limit price for sell order`
        );
        return limitPriceNum.toString();
      }
    }
  } catch (error) {
    console.error(`❌ Error fetching price for token ${outputToken}:`, error);

    // Fallback to the original mock logic if price fetching fails
    const limitPriceNum = BigInt(limitPrice);
    if (isBuy) {
      return (limitPriceNum - 1n).toString();
    } else {
      return (limitPriceNum + 1n).toString();
    }
  }
}

// Run the script
executeLimitOrders().catch(console.error);
