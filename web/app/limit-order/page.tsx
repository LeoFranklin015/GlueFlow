"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TokenList, getToken, getTokenSymbol } from "@/lib/tokenList";
import { fetchUserLimitOrders, LimitOrder } from "@/lib/backend";
import { useAccount } from "wagmi";
import { client, walletClient } from "@/lib/client";
import { LIMIT_ORDER_ABI, LIMIT_ORDER_ADDRESS } from "@/lib/abis/LimitOrder";
import { erc20Abi } from "viem";

interface Token {
  symbol: string;
  name: string;
  icon: string;
  decimals: string;
  tokenAddress: string;
  type: string;
  branding: {
    logoUri: string;
  };
}

// Use the actual token list with logo URIs
const tokens: Token[] = TokenList.map((token) => ({
  ...token,
  icon: token.branding.logoUri, // Use actual logo URI instead of emojis
}));

export default function LimitOrderPage() {
  const [fromToken, setFromToken] = useState<string>("");
  const [toToken, setToToken] = useState<string>("");
  const [amount, setAmount] = useState<string>("100");
  const [limitPrice, setLimitPrice] = useState<string>("");
  const [orderType, setOrderType] = useState<string>("buy");
  const [limitOrders, setLimitOrders] = useState<LimitOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [tokenBalance, setTokenBalance] = useState<string>("0");
  const [showModal, setShowModal] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [stepStatus, setStepStatus] = useState<
    "pending" | "loading" | "completed" | "error"
  >("pending");
  const [stepMessage, setStepMessage] = useState("");
  const [step1Completed, setStep1Completed] = useState(false);
  const [step2Completed, setStep2Completed] = useState(false);
  const [transactionHash, setTransactionHash] = useState<string>("");
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<LimitOrder | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const { address } = useAccount();

  // Filter orders based on status
  const filteredOrders = limitOrders.filter((order) => {
    if (statusFilter === "All") return true;
    if (statusFilter === "Active") return order.status === "active";
    if (statusFilter === "Cancelled") return order.status === "cancelled";
    if (statusFilter === "Executed") return order.status === "executed";
    if (statusFilter === "Expired") return order.status === "expired";
    return true;
  });

  // Debug logging for orders and filtering
  useEffect(() => {
    console.log("Current limitOrders:", limitOrders);
    console.log("Current statusFilter:", statusFilter);
    console.log("Filtered orders:", filteredOrders);
  }, [limitOrders, statusFilter, filteredOrders]);

  // Fetch limit orders on component mount
  useEffect(() => {
    const loadLimitOrders = async () => {
      try {
        if (address) {
          setLoading(true);
          const orders = await fetchUserLimitOrders(address);
          console.log("Raw limit orders response:", orders);
          console.log(
            "Fetched limit orders:",
            orders,
            "Type:",
            typeof orders,
            "IsArray:",
            Array.isArray(orders),
            "Length:",
            orders?.length
          );
          // Ensure orders is always an array
          if (Array.isArray(orders)) {
            setLimitOrders(orders);
          } else if (
            orders &&
            typeof orders === "object" &&
            "orders" in orders &&
            Array.isArray((orders as any).orders)
          ) {
            // Handle case where response is { orders: [...] }
            setLimitOrders((orders as any).orders);
          } else {
            console.warn("Unexpected orders format:", orders);
            setLimitOrders([]);
          }
        } else {
          setLimitOrders([]);
        }
      } catch (error) {
        console.error("Failed to load limit orders:", error);
        setLimitOrders([]);
      } finally {
        setLoading(false);
      }
    };

    loadLimitOrders();
  }, [address]);

  // Refresh balance when address changes
  useEffect(() => {
    if (address && fromToken) {
      const selectedToken = tokens.find((t) => t.symbol === fromToken);
      if (selectedToken) {
        const isNative =
          selectedToken.tokenAddress ===
          "0x2222222222222222222222222222222222222222";
        fetchTokenBalance(selectedToken.tokenAddress, isNative);
      }
    }
  }, [address, fromToken]);

  // Don't render the page content if wallet is not connected
  if (!address) {
    return (
      <div className="absolute top-24 left-8 right-8 bottom-8 z-20 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-light text-white mb-4">
            Wallet Not Connected
          </h1>
          <p className="text-white/60 text-sm">
            Please connect your wallet to view limit orders
          </p>
        </div>
      </div>
    );
  }

  const fromTokenData = tokens.find((t) => t.symbol === fromToken);
  const toTokenData = tokens.find((t) => t.symbol === toToken);

  // Check if using native token (HYPE)
  const isUsingNativeToken =
    fromTokenData?.tokenAddress ===
    "0x2222222222222222222222222222222222222222";

  // Fetch token balance
  const fetchTokenBalance = async (tokenAddress: string, isNative: boolean) => {
    if (!address) return;

    try {
      if (isNative) {
        // For native token, get ETH balance
        const balance = await client.getBalance({
          address: address as `0x${string}`,
        });
        const balanceInEth = Number(balance) / Math.pow(10, 18);
        setTokenBalance(balanceInEth.toFixed(6));
      } else {
        // For ERC20 tokens, get token balance
        console.log(tokenAddress);
        const balance = await client.readContract({
          address: tokenAddress as `0x${string}`,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [address as `0x${string}`],
        });

        const decimals = fromTokenData?.decimals
          ? parseInt(fromTokenData.decimals)
          : 18;
        const balanceInTokens = Number(balance) / Math.pow(10, decimals);
        setTokenBalance(balanceInTokens.toFixed(6));
      }
    } catch (error) {
      console.error("Error fetching token balance:", error);
      setTokenBalance("0");
    }
  };

  // Helper function to format expiry blocks to human readable time
  const formatExpiryTime = (blocks: number) => {
    // Assuming ~2 seconds per block on average
    const seconds = blocks * 2;
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days} day${days > 1 ? "s" : ""}`;
    } else if (hours > 0) {
      return `${hours} hour${hours > 1 ? "s" : ""}`;
    } else if (minutes > 0) {
      return `${minutes} minute${minutes > 1 ? "s" : ""}`;
    } else {
      return `${seconds} second${seconds > 1 ? "s" : ""}`;
    }
  };

  const handleCreateLimitOrder = async () => {
    if (!fromTokenData || !toTokenData || !address) {
      console.error("Missing token data or address");
      return;
    }

    // Check if user has sufficient balance
    if (parseFloat(amount) > parseFloat(tokenBalance)) {
      console.error("Insufficient balance");
      return;
    }

    // Open modal and start the process
    setShowModal(true);
    setCurrentStep(1);
    setStepStatus("pending");
    setStepMessage("");

    // Start execution after modal opens
    setTimeout(() => executeLimitOrderCreation(), 100);
  };

  const executeLimitOrderCreation = async () => {
    if (!fromTokenData || !toTokenData || !address) return;

    try {
      // Get actual token addresses
      const fromTokenAddress = fromTokenData.tokenAddress;
      const toTokenAddress = toTokenData.tokenAddress;

      // Calculate the amount with proper decimals
      const fromTokenDecimals = parseInt(fromTokenData.decimals);
      const inputAmountWei = BigInt(
        Math.floor(parseFloat(amount) * Math.pow(10, fromTokenDecimals))
      );

      // Calculate limit price in USD with 6 decimals (as specified)
      const limitPriceWei = BigInt(
        Math.floor(parseFloat(limitPrice) * Math.pow(10, 6))
      );

      // Check if this is a native token transaction (HYPE)
      const isNativeToken =
        fromTokenAddress === "0x2222222222222222222222222222222222222222";

      if (!isNativeToken) {
        // Step 1: Approve ERC20 token
        setCurrentStep(1);
        setStepStatus("loading");
        setStepMessage("Approving token...");

        const approveTx = await walletClient?.writeContract({
          address: fromTokenAddress as `0x${string}`,
          abi: erc20Abi,
          functionName: "approve",
          args: [LIMIT_ORDER_ADDRESS, inputAmountWei],
          account: address as `0x${string}`,
        });

        setStepMessage("Waiting for approval confirmation...");
        await client.waitForTransactionReceipt({
          hash: approveTx as `0x${string}`,
        });

        setStep1Completed(true);
        setStepMessage("Token approved successfully!");

        // Small delay to show completion
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      // Step 2: Create Limit Order
      setCurrentStep(2);
      setStepStatus("loading");
      setStepMessage("Creating limit order...");

      // Calculate expiry block (current block + user input)
      const currentBlock = await client.getBlockNumber();
      const expiryBlock = currentBlock + BigInt(432000); // Hardcoded to 10 days

      // Prepare contract call parameters
      const contractArgs = [
        fromTokenAddress as `0x${string}`,
        toTokenAddress as `0x${string}`,
        inputAmountWei,
        limitPriceWei,
        orderType === "buy", // isBuy boolean
        expiryBlock,
      ] as const;

      console.log(contractArgs);

      // For native token transactions, add value parameter
      if (isNativeToken) {
        const tx = await walletClient?.writeContract({
          address: LIMIT_ORDER_ADDRESS,
          abi: LIMIT_ORDER_ABI,
          functionName: "createLimitOrder",
          args: contractArgs,
          account: address as `0x${string}`,
          value: inputAmountWei,
        });

        setTransactionHash(tx as string);
        setStepMessage("Waiting for order creation confirmation...");
        await client.waitForTransactionReceipt({
          hash: tx as `0x${string}`,
        });
      } else {
        // For ERC20 tokens, no value needed
        const tx = await walletClient?.writeContract({
          address: LIMIT_ORDER_ADDRESS,
          abi: LIMIT_ORDER_ABI,
          functionName: "createLimitOrder",
          args: contractArgs,
          account: address as `0x${string}`,
        });

        setTransactionHash(tx as string);
        setStepMessage("Waiting for order creation confirmation...");
        await client.waitForTransactionReceipt({
          hash: tx as `0x${string}`,
        });
      }

      setStep2Completed(true);
      setStepMessage("Limit order created successfully!");

      // Wait 3 seconds before refetching and closing
      setTimeout(async () => {
        // Refresh orders to show the newly created order
        if (address) {
          const updatedOrders = await fetchUserLimitOrders(address);
          setLimitOrders(Array.isArray(updatedOrders) ? updatedOrders : []);
        }

        // Close modal after data is refreshed
        setShowModal(false);
        setCurrentStep(1);
        setStepStatus("pending");
        setStepMessage("");
        setStep1Completed(false);
        setStep2Completed(false);
        setTransactionHash("");
      }, 3000);
    } catch (error) {
      console.error("Error creating limit order:", error);
      setStepStatus("error");
      setStepMessage(
        `Error: ${error instanceof Error ? error.message : "Unknown error"}`
      );
      // Reset all step states on error
      setStep1Completed(false);
      setStep2Completed(false);
      setTransactionHash("");
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      const tx = await walletClient?.writeContract({
        address: LIMIT_ORDER_ADDRESS,
        abi: LIMIT_ORDER_ABI,
        functionName: "cancelLimitOrder",
        args: [BigInt(orderId)],
        account: address as `0x${string}`,
      });

      setStepMessage("Waiting for cancellation confirmation...");
      await client.waitForTransactionReceipt({
        hash: tx as `0x${string}`,
      });

      setStepStatus("completed");
      setStepMessage("Order cancelled successfully!");

      // Refresh orders to show updated status
      if (address) {
        const updatedOrders = await fetchUserLimitOrders(address);
        setLimitOrders(Array.isArray(updatedOrders) ? updatedOrders : []);
      }
    } catch (error) {
      console.error("Error cancelling order:", error);
      setStepStatus("error");
      setStepMessage(
        `Error: ${error instanceof Error ? error.message : "Unknown error"}`
      );
      // Reset all step states on error
      setStep1Completed(false);
      setStep2Completed(false);
      setTransactionHash("");
    }
  };

  const handleOrderClick = (order: LimitOrder) => {
    setSelectedOrder(order);
    setShowDetailsModal(true);
  };

  // Helper function to check if order is expired
  const isOrderExpired = (expiryBlock: number) => {
    // This would need to be implemented with current block number from blockchain
    return false; // Placeholder
  };

  return (
    <>
      <div className="absolute top-24 left-8 right-8 bottom-8 z-20 overflow-y-scroll">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl md:text-5xl tracking-tight font-light text-white mb-2">
              <span className="font-medium italic instrument">Limit</span>{" "}
              Orders
              <br />
              <span className="font-light tracking-tight text-white">
                Trading
              </span>
            </h1>
            <p className="text-xs font-light text-white/70 leading-relaxed max-w-lg">
              Set precise price targets for your trades. Execute only when the
              market reaches your desired price level.
            </p>
          </div>

          <div className="flex gap-8">
            {/* Main Section - 65% width */}
            <div className="flex-1" style={{ maxWidth: "65%" }}>
              <div
                className="bg-white/15 backdrop-blur-sm rounded-2xl border border-white/20 relative overflow-hidden"
                style={{
                  filter: "url(#glass-effect)",
                }}
              >
                <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                <div className="p-8">
                  <h2 className="text-2xl font-light text-white mb-8">
                    Create New Limit Order
                  </h2>

                  <div className="space-y-8">
                    {/* Order Type Selection */}
                    <div className="space-y-3">
                      <Label className="text-sm font-light text-white/90">
                        Order Type
                      </Label>
                      <Select value={orderType} onValueChange={setOrderType}>
                        <SelectTrigger className="h-12 text-base bg-white/5 border-white/20 text-white backdrop-blur-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
                          <SelectItem
                            value="buy"
                            className="text-white hover:bg-white/10"
                          >
                            Buy
                          </SelectItem>
                          <SelectItem
                            value="sell"
                            className="text-white hover:bg-white/10"
                          >
                            Sell
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Token Selection Row */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          {orderType === "buy" ? "Pay With" : "Sell"}
                        </Label>
                        <Select
                          value={fromToken}
                          onValueChange={(value) => {
                            setFromToken(value);
                            // Fetch balance for the selected token
                            const selectedToken = tokens.find(
                              (t) => t.symbol === value
                            );
                            if (selectedToken) {
                              const isNative =
                                selectedToken.tokenAddress ===
                                "0x2222222222222222222222222222222222222222";
                              fetchTokenBalance(
                                selectedToken.tokenAddress,
                                isNative
                              );
                            }
                          }}
                        >
                          <SelectTrigger className="h-16 text-base bg-white/5 border-white/20 text-white backdrop-blur-sm">
                            <SelectValue
                              placeholder="Select token"
                              className="p-4"
                            >
                              {fromToken && fromTokenData && (
                                <div className="flex items-center gap-4 w-full h-full px-4">
                                  <img
                                    src={fromTokenData.icon}
                                    alt={fromTokenData.symbol}
                                    className="w-9 h-9 rounded-full flex-shrink-0"
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                      e.currentTarget.nextElementSibling?.classList.remove(
                                        "hidden"
                                      );
                                    }}
                                  />
                                  <span className="text-lg hidden">🪙</span>
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-white text-base leading-tight">
                                      {fromTokenData.symbol}
                                    </div>
                                    <div className="text-sm text-white/60 truncate leading-tight">
                                      {fromTokenData.name}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
                            {tokens
                              .filter((token) => token.symbol !== toToken)
                              .map((token) => (
                                <SelectItem
                                  key={token.symbol}
                                  value={token.symbol}
                                  className="h-20 text-white hover:bg-white/10 px-4"
                                >
                                  <div className="flex items-center gap-4 w-full">
                                    <img
                                      src={token.icon}
                                      alt={token.symbol}
                                      className="w-10 h-10 rounded-full flex-shrink-0"
                                      onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                        e.currentTarget.nextElementSibling?.classList.remove(
                                          "hidden"
                                        );
                                      }}
                                    />
                                    <span className="text-2xl hidden">🪙</span>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-medium text-white text-base">
                                        {token.symbol}
                                      </div>
                                      <div className="text-sm text-white/60 truncate">
                                        {token.name}
                                      </div>
                                    </div>
                                  </div>
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          {orderType === "buy" ? "Buy" : "Receive"}
                        </Label>
                        <Select value={toToken} onValueChange={setToToken}>
                          <SelectTrigger className="h-16 text-base bg-white/5 border-white/20 text-white backdrop-blur-sm">
                            <SelectValue placeholder="Select token">
                              {toToken && toTokenData && (
                                <div className="flex items-center gap-4 w-full h-full px-4">
                                  <img
                                    src={toTokenData.icon}
                                    alt={toTokenData.symbol}
                                    className="w-9 h-9 rounded-full flex-shrink-0"
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                      e.currentTarget.nextElementSibling?.classList.remove(
                                        "hidden"
                                      );
                                    }}
                                  />
                                  <span className="text-lg hidden">🪙</span>
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-white text-base leading-tight">
                                      {toTokenData.symbol}
                                    </div>
                                    <div className="text-sm text-white/60 truncate leading-tight">
                                      {toTokenData.name}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
                            {tokens
                              .filter((token) => token.symbol !== fromToken)
                              .map((token) => (
                                <SelectItem
                                  key={token.symbol}
                                  value={token.symbol}
                                  className="h-20 text-white hover:bg-white/10 px-4"
                                >
                                  <div className="flex items-center gap-4 w-full">
                                    <img
                                      src={token.icon}
                                      alt={token.symbol}
                                      className="w-10 h-10 rounded-full flex-shrink-0"
                                      onError={(e) => {
                                        e.currentTarget.style.display = "none";
                                        e.currentTarget.nextElementSibling?.classList.remove(
                                          "hidden"
                                        );
                                      }}
                                    />
                                    <span className="text-2xl hidden">🪙</span>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-medium text-white text-base">
                                        {token.symbol}
                                      </div>
                                      <div className="text-sm text-white/60 truncate">
                                        {token.name}
                                      </div>
                                    </div>
                                  </div>
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {/* Amount */}
                    <div className="space-y-3">
                      <Label className="text-sm font-light text-white/90">
                        Amount
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="flex-1 h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="100"
                        />
                        {fromToken && (
                          <Button
                            type="button"
                            onClick={() => setAmount(tokenBalance)}
                            className="h-12 px-3 bg-white/10 border border-white/20 text-white hover:bg-white/20"
                          >
                            Max
                          </Button>
                        )}
                      </div>
                      {fromToken && (
                        <div className="text-xs text-white/60">
                          Available: {tokenBalance} {fromToken}
                          {parseFloat(amount) > parseFloat(tokenBalance) &&
                            parseFloat(amount) > 0 && (
                              <span className="text-red-400 ml-2">
                                ⚠️ Insufficient balance
                              </span>
                            )}
                        </div>
                      )}
                    </div>

                    {/* Limit Price */}
                    <div className="space-y-3">
                      <Label className="text-sm font-light text-white/90">
                        Limit Price ( in USD )
                      </Label>
                      <Input
                        value={limitPrice}
                        onChange={(e) => setLimitPrice(e.target.value)}
                        className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                        placeholder="0.001"
                      />
                    </div>

                    {/* Expiry Info */}
                    <div className="p-3 bg-white/5 rounded-lg border border-white/10">
                      <div className="text-xs text-white/60">
                        <strong>Expiry:</strong> Always set to more than 10 days
                        (~432,000 blocks)
                      </div>
                    </div>

                    {/* Price Display */}
                    {limitPrice && amount && (
                      <div className="bg-white/15 p-4 rounded-lg border border-white/20">
                        <p className="text-sm text-white/70">
                          {orderType === "buy" ? "Buy" : "Sell"}{" "}
                          <span className="font-medium text-white">
                            {toToken}
                          </span>{" "}
                          at{" "}
                          <span className="font-medium text-white">
                            ${limitPrice} USD per {toToken} using {amount}{" "}
                            {fromToken}
                          </span>
                        </p>
                      </div>
                    )}

                    {/* Extra Settings */}
                    {fromToken && toToken && amount && limitPrice && (
                      <div className="p-4 bg-white/5 rounded-lg border border-white/10">
                        <div className="text-sm text-white/80 mb-2">
                          <strong>Transaction Summary:</strong>
                        </div>
                        <div className="text-xs text-white/60 space-y-1">
                          <div>
                            From: {fromToken} ({fromTokenData?.name})
                          </div>
                          <div>
                            To: {toToken} ({toTokenData?.name})
                          </div>
                          <div>
                            Amount: {amount} {fromToken}
                          </div>
                          <div>
                            Order Type: {orderType === "buy" ? "Buy" : "Sell"}
                          </div>
                          <div>
                            Limit Price: ${limitPrice} USD per {toToken}
                          </div>
                          <div>
                            Expiry: 432,000 blocks ({formatExpiryTime(432000)})
                          </div>
                          {isUsingNativeToken && (
                            <div className="text-yellow-400 font-medium">
                              ⚠️ Native token transaction - will send {amount}{" "}
                              {fromToken} directly
                            </div>
                          )}
                          {!isUsingNativeToken && (
                            <div className="text-blue-400 font-medium">
                              ℹ️ ERC20 transaction - requires approval first
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <Button
                      className="w-full h-14 text-sm font-normal bg-white text-black transition-all duration-200 hover:bg-white/90"
                      onClick={handleCreateLimitOrder}
                      disabled={
                        !fromToken ||
                        !toToken ||
                        !amount ||
                        !limitPrice ||
                        parseFloat(amount) > parseFloat(tokenBalance)
                      }
                    >
                      + Create Limit Order
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar - 35% width */}
            <div className="w-full " style={{ maxWidth: "35%" }}>
              <div
                className="bg-white/15 backdrop-blur-sm rounded-2xl border border-white/20 relative overflow-y-scroll max-h-2/3"
                style={{
                  filter: "url(#glass-effect)",
                }}
              >
                <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                <div className="p-6 h-full flex flex-col">
                  <h2 className="text-xl font-light text-white mb-6 flex-shrink-0">
                    Your Limit Orders
                  </h2>

                  {/* Order Counts */}
                  <div className="flex gap-4 mb-4 text-xs text-white/60 flex-shrink-0">
                    <span>All: {limitOrders.length}</span>
                    <span>
                      Active:{" "}
                      {limitOrders.filter((o) => o.status === "active").length}
                    </span>
                    <span>
                      Cancelled:{" "}
                      {
                        limitOrders.filter((o) => o.status === "cancelled")
                          .length
                      }
                    </span>
                    <span>
                      Executed:{" "}
                      {
                        limitOrders.filter((o) => o.status === "executed")
                          .length
                      }
                    </span>
                  </div>

                  {/* Status Filter */}
                  <div className="flex gap-2 mb-4 flex-shrink-0">
                    {["All", "Active", "Cancelled", "Executed", "Expired"].map(
                      (status) => (
                        <button
                          key={status}
                          onClick={() => setStatusFilter(status)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                            statusFilter === status
                              ? "bg-white/20 text-white border border-white/30"
                              : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white/80"
                          }`}
                        >
                          {status}
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto">
                    {loading ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          Loading orders...
                        </div>
                      </div>
                    ) : filteredOrders.length === 0 ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          {statusFilter === "All"
                            ? "No orders found"
                            : `No ${statusFilter.toLowerCase()} orders found`}
                        </div>
                        <div className="text-white/40 text-xs mt-2">
                          {statusFilter === "All"
                            ? "Create your first limit order to get started"
                            : `Try changing the filter or create a new order`}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 pr-2">
                        {filteredOrders.map((order) => {
                          console.log("Rendering order:", order);
                          return (
                            <div
                              key={order.orderId}
                              className="bg-white/15 border border-white/20 rounded-xl p-4 space-y-4 cursor-pointer hover:bg-white/20 transition-all duration-200"
                              onClick={() => handleOrderClick(order)}
                            >
                              <div className="flex items-center gap-3">
                                <div>
                                  <h4 className="font-medium text-white">
                                    #{Number(order.orderId.slice(-6)) + 1}
                                  </h4>
                                  <div className="flex items-center gap-2 mt-1">
                                    <div className="flex items-center gap-1">
                                      {(() => {
                                        const inputToken = getToken(
                                          order.inputToken
                                        );
                                        return inputToken !== "Unknown" ? (
                                          <>
                                            <img
                                              src={inputToken.branding.logoUri}
                                              alt={getTokenSymbol(
                                                order.inputToken
                                              )}
                                              className="w-4 h-4 rounded-full"
                                              onError={(e) => {
                                                e.currentTarget.style.display =
                                                  "none";
                                              }}
                                            />
                                            <span className="text-sm text-white/60">
                                              {getTokenSymbol(order.inputToken)}
                                            </span>
                                          </>
                                        ) : (
                                          <span className="text-sm text-white/60">
                                            {getTokenSymbol(order.inputToken)}
                                          </span>
                                        );
                                      })()}
                                    </div>
                                    <span className="text-sm text-white/40">
                                      →
                                    </span>
                                    <div className="flex items-center gap-1">
                                      {(() => {
                                        const outputToken = getToken(
                                          order.outputToken
                                        );
                                        return outputToken !== "Unknown" ? (
                                          <>
                                            <img
                                              src={outputToken.branding.logoUri}
                                              alt={getTokenSymbol(
                                                order.outputToken
                                              )}
                                              className="w-4 h-4 rounded-full"
                                              onError={(e) => {
                                                e.currentTarget.style.display =
                                                  "none";
                                              }}
                                            />
                                            <span className="text-sm text-white/60">
                                              {getTokenSymbol(
                                                order.outputToken
                                              )}
                                            </span>
                                          </>
                                        ) : (
                                          <span className="text-sm text-white/60">
                                            {getTokenSymbol(order.outputToken)}
                                          </span>
                                        );
                                      })()}
                                    </div>
                                    <span className="text-sm text-white/40">
                                      |
                                    </span>
                                    <span className="text-sm text-white/60">
                                      {order.isBuy ? "Buy" : "Sell"}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Status Badge */}
                              <div className="flex items-center gap-2">
                                {order.status === "active" && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">
                                    Active
                                  </span>
                                )}
                                {order.status === "cancelled" && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-500/20 text-red-400 border border-red-500/30">
                                    Cancelled
                                  </span>
                                )}
                                {order.status === "executed" && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                    Executed
                                  </span>
                                )}
                                {order.status === "expired" && (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                                    Expired
                                  </span>
                                )}
                              </div>

                              <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                  <span className="text-white/60">Amount:</span>
                                  <span className="text-white">
                                    {(() => {
                                      const inputToken = getToken(
                                        order.inputToken
                                      );
                                      if (inputToken !== "Unknown") {
                                        return (
                                          <>
                                            {(
                                              Number(order.inputAmount) /
                                              10 ** Number(inputToken.decimals)
                                            ).toFixed(4)}{" "}
                                            {getTokenSymbol(order.inputToken)}
                                          </>
                                        );
                                      }
                                      return (
                                        <>
                                          {Number(order.inputAmount).toFixed(4)}{" "}
                                          {getTokenSymbol(order.inputToken)}
                                        </>
                                      );
                                    })()}
                                  </span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-white/60">
                                    Limit Price:
                                  </span>
                                  <span className="text-white">
                                    {(Number(order.limitPrice) / 1e6).toFixed(
                                      6
                                    )}{" "}
                                    USD
                                  </span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-white/60">Status:</span>
                                  <span
                                    className={`px-2 py-1 rounded-full text-xs ${
                                      order.status === "active"
                                        ? "bg-blue-500/20 text-blue-400"
                                        : order.status === "executed"
                                        ? "bg-green-500/20 text-green-400"
                                        : order.status === "cancelled"
                                        ? "bg-red-500/20 text-red-400"
                                        : "bg-gray-500/20 text-gray-400"
                                    }`}
                                  >
                                    {order.status.toUpperCase()}
                                  </span>
                                </div>
                              </div>

                              <div className="flex gap-2">
                                {order.status === "active" && (
                                  <Button
                                    className="flex-1 bg-transparent border border-white/30 text-white font-normal text-xs transition-all duration-200 hover:bg-white/10 hover:border-white/50 hover:text-red-400"
                                    onClick={() =>
                                      handleCancelOrder(order.orderId)
                                    }
                                  >
                                    Cancel
                                  </Button>
                                )}
                                {order.status === "cancelled" && (
                                  <Button
                                    className="flex-1 bg-transparent border border-red-500/30 text-red-400 font-normal text-xs cursor-not-allowed opacity-50"
                                    disabled
                                  >
                                    Cancelled
                                  </Button>
                                )}
                                {order.status === "executed" && (
                                  <Button
                                    className="flex-1 bg-transparent border border-blue-500/30 text-blue-400 font-normal text-xs cursor-not-allowed opacity-50"
                                    disabled
                                  >
                                    Executed
                                  </Button>
                                )}
                                {order.status === "expired" && (
                                  <Button
                                    className="flex-1 bg-transparent border border-yellow-500/30 text-yellow-400 font-normal text-xs cursor-not-allowed opacity-50"
                                    disabled
                                  >
                                    Expired
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Limit Order Creation Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-8 max-w-md w-full relative">
            {/* Close Button */}
            <button
              onClick={() => {
                if (stepStatus !== "loading") {
                  setShowModal(false);
                  setCurrentStep(1);
                  setStepStatus("pending");
                  setStepMessage("");
                  setStep1Completed(false);
                  setStep2Completed(false);
                  setTransactionHash("");
                }
              }}
              disabled={stepStatus === "loading"}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ✕
            </button>

            <div className="text-center mb-6">
              <h3 className="text-xl font-medium text-white mb-2">
                Creating Limit Order
              </h3>
              <p className="text-sm text-white/70">
                Please wait while we set up your order
              </p>
            </div>

            {/* Stepper */}
            <div className="space-y-6">
              {/* Step 1: Token Approval (only for ERC20) */}
              {!isUsingNativeToken && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                        currentStep === 1 && stepStatus === "loading"
                          ? "bg-blue-500 text-white animate-pulse"
                          : step1Completed
                          ? "bg-green-500 text-white"
                          : "bg-white/20 text-white/60"
                      }`}
                    >
                      {currentStep === 1 && stepStatus === "loading" ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : step1Completed ? (
                        "✓"
                      ) : (
                        "1"
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium text-white">
                        Approve Token
                      </div>
                      <div className="text-xs text-white/60">
                        {stepStatus === "loading" && currentStep === 1
                          ? stepMessage
                          : step1Completed
                          ? "Token approved successfully"
                          : "Allow contract to spend your tokens"}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Create Order */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      currentStep === 2 && stepStatus === "loading"
                        ? "bg-blue-500 text-white animate-pulse"
                        : step2Completed
                        ? "bg-green-500 text-white"
                        : "bg-white/20 text-white/60"
                    }`}
                  >
                    {currentStep === 2 && stepStatus === "loading" ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : step2Completed ? (
                      "✓"
                    ) : isUsingNativeToken ? (
                      "1"
                    ) : (
                      "2"
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-white">
                      Create Order
                    </div>
                    <div className="text-xs text-white/60">
                      {stepStatus === "loading" && currentStep === 2
                        ? stepMessage
                        : step2Completed
                        ? "Order created successfully"
                        : "Setting up your limit order"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Error State */}
              {stepStatus === "error" && (
                <div className="bg-red-500/20 border border-red-500/30 rounded-lg p-4">
                  <div className="text-sm text-red-400 font-medium">
                    ⚠️ {stepMessage}
                  </div>
                </div>
              )}

              {/* Success State */}
              {step2Completed && (
                <div className="bg-green-500/20 border border-green-500/30 rounded-lg p-4 space-y-3">
                  <div className="text-sm text-green-400 font-medium">
                    ✅ {stepMessage}
                  </div>
                  {transactionHash && (
                    <div className="text-xs text-white/70">
                      <span className="text-white/60">Transaction Hash: </span>
                      <a
                        href={`https://hyperevmscan.io/tx/${transactionHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 underline break-all"
                      >
                        {transactionHash}
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                {stepStatus === "error" && (
                  <Button
                    onClick={() => {
                      setShowModal(false);
                      setCurrentStep(1);
                      setStepStatus("pending");
                      setStepMessage("");
                      setStep1Completed(false);
                      setStep2Completed(false);
                      setTransactionHash("");
                    }}
                    className="flex-1 h-12 bg-red-500 hover:bg-red-600 text-white"
                  >
                    Close
                  </Button>
                )}

                {step2Completed && (
                  <Button
                    onClick={() => {
                      setShowModal(false);
                      setCurrentStep(1);
                      setStepStatus("pending");
                      setStepMessage("");
                      setStep1Completed(false);
                      setStep2Completed(false);
                      setTransactionHash("");
                    }}
                    className="flex-1 h-12 bg-green-500 hover:bg-green-600 text-white"
                  >
                    Done
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {showDetailsModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto relative">
            {/* Close Button */}
            <button
              onClick={() => {
                setShowDetailsModal(false);
                setSelectedOrder(null);
              }}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-colors"
            >
              ✕
            </button>

            <div className="text-center mb-6">
              <h3 className="text-2xl font-medium text-white mb-2">
                Limit Order Details
              </h3>
              <p className="text-sm text-white/70">
                #{Number(selectedOrder.orderId.slice(-6)) + 1} -{" "}
                {selectedOrder.status}
              </p>
            </div>

            {/* Order Overview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <h4 className="text-sm font-medium text-white/90 mb-3">
                  Order Info
                </h4>
                <div className="space-y-2 text-xs text-white/70">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span
                      className={`${
                        selectedOrder.status === "active"
                          ? "text-green-400"
                          : selectedOrder.status === "cancelled"
                          ? "text-red-400"
                          : selectedOrder.status === "executed"
                          ? "text-blue-400"
                          : "text-yellow-400"
                      }`}
                    >
                      {selectedOrder.status.charAt(0).toUpperCase() +
                        selectedOrder.status.slice(1)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Type:</span>
                    <span
                      className={
                        selectedOrder.isBuy ? "text-green-400" : "text-red-400"
                      }
                    >
                      {selectedOrder.isBuy ? "Buy" : "Sell"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Amount:</span>
                    <span>
                      {(() => {
                        const inputToken = getToken(selectedOrder.inputToken);
                        if (inputToken !== "Unknown") {
                          return `${(
                            Number(selectedOrder.inputAmount) /
                            10 ** Number(inputToken.decimals)
                          ).toFixed(4)} ${getTokenSymbol(
                            selectedOrder.inputToken
                          )}`;
                        }
                        return `${Number(selectedOrder.inputAmount).toFixed(
                          4
                        )} ${getTokenSymbol(selectedOrder.inputToken)}`;
                      })()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Limit Price:</span>
                    <span>
                      ${(Number(selectedOrder.limitPrice) / 10 ** 6).toFixed(6)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Created:</span>
                    <span>
                      {new Date(selectedOrder.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {selectedOrder.status === "executed" &&
                    selectedOrder.executedAt && (
                      <div className="flex justify-between">
                        <span>Executed:</span>
                        <span>
                          {new Date(selectedOrder.executedAt).toLocaleString()}
                        </span>
                      </div>
                    )}
                  {selectedOrder.status === "executed" &&
                    selectedOrder.executedPrice && (
                      <div className="flex justify-between">
                        <span>Executed Price:</span>
                        <span className="text-green-400">
                          ${Number(selectedOrder.executedPrice).toFixed(6)}
                        </span>
                      </div>
                    )}
                  {selectedOrder.status === "executed" &&
                    selectedOrder.outputAmount && (
                      <div className="flex justify-between">
                        <span>Output Amount:</span>
                        <span className="text-green-400">
                          {(() => {
                            const outputToken = getToken(
                              selectedOrder.outputToken
                            );
                            if (outputToken !== "Unknown") {
                              return `${(
                                Number(selectedOrder.outputAmount) /
                                10 ** Number(outputToken.decimals)
                              ).toFixed(6)} ${getTokenSymbol(
                                selectedOrder.outputToken
                              )}`;
                            }
                            return `${Number(
                              selectedOrder.outputAmount
                            ).toFixed(6)} ${getTokenSymbol(
                              selectedOrder.outputToken
                            )}`;
                          })()}
                        </span>
                      </div>
                    )}
                </div>
              </div>

              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <h4 className="text-sm font-medium text-white/90 mb-3">
                  Token Details
                </h4>
                <div className="space-y-2 text-xs text-white/70">
                  <div className="flex justify-between">
                    <span>Input Token:</span>
                    <span>{getTokenSymbol(selectedOrder.inputToken)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Output Token:</span>
                    <span>{getTokenSymbol(selectedOrder.outputToken)}</span>
                  </div>
                  {selectedOrder.expiryBlock && (
                    <div className="flex justify-between">
                      <span>Expiry Block:</span>
                      <span>{selectedOrder.expiryBlock?.toString()}</span>
                    </div>
                  )}
                  {selectedOrder.transactionHash && (
                    <div className="flex justify-between">
                      <span>Order Tx:</span>
                      <span className="text-blue-400">
                        {selectedOrder.transactionHash.slice(0, 8)}...
                        {selectedOrder.transactionHash.slice(-6)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Execution Results - Only for executed orders */}

            {/* Transaction Details */}
            <div className="bg-white/5 rounded-xl p-4 border border-white/10">
              <h4 className="text-sm font-medium text-white/90 mb-4">
                Transaction Details
              </h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium bg-blue-500 text-white">
                      ●
                    </div>
                    <div>
                      <div className="text-sm font-medium text-white">
                        Order Creation
                      </div>
                      <div className="text-xs text-white/60">
                        {selectedOrder.status === "active"
                          ? "Active"
                          : selectedOrder.status === "cancelled"
                          ? "Cancelled"
                          : selectedOrder.status === "executed"
                          ? "Executed"
                          : "Expired"}
                      </div>
                    </div>
                  </div>

                  {selectedOrder.transactionHash ? (
                    <div className="text-xs text-white/70">
                      <span className="text-white/60">Tx: </span>
                      <a
                        href={`https://hyperevmscan.io/tx/${selectedOrder.transactionHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:text-blue-300 underline"
                      >
                        {selectedOrder.transactionHash.slice(0, 8)}...
                        {selectedOrder.transactionHash.slice(-6)}
                      </a>
                    </div>
                  ) : (
                    <div className="text-xs text-white/40">
                      No transaction hash available
                    </div>
                  )}
                </div>

                {selectedOrder.status === "executed" &&
                  selectedOrder.executionTransactionHash && (
                    <div className="flex items-center justify-between p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                      <div className="flex items-center gap-3">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium bg-green-500 text-white">
                          ✓
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">
                            Order Execution
                          </div>
                          <div className="text-xs text-white/60">Executed</div>
                          {selectedOrder.keeper && (
                            <div className="text-xs text-white/50">
                              Keeper: {selectedOrder.keeper.slice(0, 8)}...
                              {selectedOrder.keeper.slice(-6)}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-xs text-white/70">
                        <span className="text-white/60">Tx: </span>
                        <a
                          href={`https://hyperevmscan.io/tx/${selectedOrder.executionTransactionHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-400 hover:text-blue-300 underline"
                        >
                          {selectedOrder.executionTransactionHash.slice(0, 8)}
                          ...
                          {selectedOrder.executionTransactionHash.slice(-6)}
                        </a>
                      </div>
                    </div>
                  )}

                {selectedOrder.status === "cancelled" && (
                  <div className="flex items-center justify-between p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium bg-red-500 text-white">
                        ✕
                      </div>
                      <div>
                        <div className="text-sm font-medium text-white">
                          Order Cancellation
                        </div>
                        <div className="text-xs text-white/60">Cancelled</div>
                      </div>
                    </div>

                    <div className="text-xs text-white/70">
                      <span className="text-white/60">Tx: </span>
                      <span className="text-white/40">No hash available</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Close Button */}
            <div className="flex justify-center mt-6">
              <Button
                onClick={() => {
                  setShowDetailsModal(false);
                  setSelectedOrder(null);
                }}
                className="px-8 h-12 bg-white/10 hover:bg-white/20 text-white border border-white/20"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
