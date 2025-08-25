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
import { Slider } from "@/components/ui/slider";
import { TokenList, getToken, getTokenSymbol } from "@/lib/tokenList";
import { fetchUserTWAPOrders, TWAPOrder } from "@/lib/backend";
import { useAccount } from "wagmi";
import { client, walletClient } from "@/lib/client";
import { TWAP_ABI, TWAP_ADDRESS } from "@/lib/abis/Twap";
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

export default function TWAPPage() {
  const [fromToken, setFromToken] = useState<string>("");
  const [toToken, setToToken] = useState<string>("");
  const [totalAmount, setTotalAmount] = useState<string>("1000");
  const [chunks, setChunks] = useState<string>("10");
  const [timeWindow, setTimeWindow] = useState<number[]>([1]);
  const [timeWindowUnit, setTimeWindowUnit] = useState<string>("Hours");
  const [minOutput, setMinOutput] = useState<string>("0.95");
  const [outputReceiver, setOutputReceiver] = useState<string>("0x123...");
  const [twapOrders, setTwapOrders] = useState<TWAPOrder[]>([]);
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
  const [selectedOrder, setSelectedOrder] = useState<TWAPOrder | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const { address } = useAccount();

  // Filter orders based on status
  const filteredOrders = twapOrders.filter((order) => {
    if (statusFilter === "All") return true;
    return order.status === statusFilter.toLowerCase();
  });

  // Fetch TWAP orders on component mount
  useEffect(() => {
    const loadTWAPOrders = async () => {
      try {
        if (address) {
          setLoading(true);
          const orders: any = await fetchUserTWAPOrders(address);
          setTwapOrders(orders.orders);
        } else {
          setLoading(false);
          setTwapOrders([]);
        }
      } catch (error) {
        console.error("Failed to load TWAP orders:", error);
        setTwapOrders([]);
      } finally {
        setLoading(false);
      }
    };

    loadTWAPOrders();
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
            Please connect your wallet to view TWAP strategies
          </p>
        </div>
      </div>
    );
  }

  const amountPerChunk =
    totalAmount && chunks
      ? (Number.parseFloat(totalAmount) / Number.parseFloat(chunks)).toFixed(6)
      : "0";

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

  // Helper function to format time until next execution
  const formatTimeUntilNextExecution = (nextExecutionTime: string) => {
    const next = new Date(nextExecutionTime);
    const now = new Date();
    const diff = next.getTime() - now.getTime();

    if (diff <= 0) return "Now";

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  // Helper function to format time window
  const formatTimeWindow = (timeWindow: number, unit: string) => {
    if (unit === "Minutes") return `${timeWindow} min`;
    if (unit === "Hours")
      return `${timeWindow} hour${timeWindow > 1 ? "s" : ""}`;
    if (unit === "Days") return `${timeWindow} day${timeWindow > 1 ? "s" : ""}`;
    if (unit === "Months")
      return `${timeWindow} month${timeWindow > 1 ? "s" : ""}`;
    return `${timeWindow} ${unit}`;
  };

  const handleCreateTWAP = async () => {
    if (!fromTokenData || !toTokenData || !address) {
      console.error("Missing token data or address");
      return;
    }

    // Check if user has sufficient balance
    if (parseFloat(totalAmount) > parseFloat(tokenBalance)) {
      console.error("Insufficient balance");
      return;
    }

    // Open modal and start the process
    setShowModal(true);
    setCurrentStep(1);
    setStepStatus("pending");
    setStepMessage("");

    // Start execution after modal opens
    setTimeout(() => executeTWAPCreation(), 100);
  };

  const executeTWAPCreation = async () => {
    if (!fromTokenData || !toTokenData || !address) return;

    try {
      // Get actual token addresses
      const fromTokenAddress = fromTokenData.tokenAddress;
      const toTokenAddress = toTokenData.tokenAddress;

      // Calculate the amount with proper decimals
      const fromTokenDecimals = parseInt(fromTokenData.decimals);
      const totalAmountWei = BigInt(
        Math.floor(parseFloat(totalAmount) * Math.pow(10, fromTokenDecimals))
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
          args: [TWAP_ADDRESS, totalAmountWei],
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

      // Step 2: Create TWAP Strategy
      setCurrentStep(2);
      setStepStatus("loading");
      setStepMessage("Creating TWAP strategy...");

      // Calculate time window in seconds based on user selection
      let timeWindowInSeconds: number;
      switch (timeWindowUnit) {
        case "Seconds":
          timeWindowInSeconds = timeWindow[0];
          break;
        case "Minutes":
          timeWindowInSeconds = timeWindow[0] * 60;
          break;
        case "Hours":
          timeWindowInSeconds = timeWindow[0] * 3600;
          break;
        case "Days":
          timeWindowInSeconds = timeWindow[0] * 86400; // 24 * 60 * 60
          break;
        case "Months":
          timeWindowInSeconds = timeWindow[0] * 2592000; // 30 * 24 * 60 * 60 (approximate)
          break;
        default:
          timeWindowInSeconds = 3600; // fallback to 1 hour
      }

      // Prepare contract call parameters
      const contractArgs = [
        fromTokenAddress,
        toTokenAddress,
        totalAmountWei,
        BigInt(chunks),
        BigInt(timeWindowInSeconds), // Use calculated time window
        address, // outputReceiver
      ];

      console.log(contractArgs);

      // For native token transactions, add value parameter
      if (isNativeToken) {
        const tx = await walletClient?.writeContract({
          address: TWAP_ADDRESS,
          abi: TWAP_ABI,
          functionName: "createTWAP",
          args: contractArgs,
          account: address as `0x${string}`,
          value: totalAmountWei,
        });

        setTransactionHash(tx as string);
        setStepMessage("Waiting for strategy creation confirmation...");
        await client.waitForTransactionReceipt({
          hash: tx as `0x${string}`,
        });
      } else {
        // For ERC20 tokens, no value needed
        const tx = await walletClient?.writeContract({
          address: TWAP_ADDRESS,
          abi: TWAP_ABI,
          functionName: "createTWAP",
          args: contractArgs,
          account: address as `0x${string}`,
        });

        setTransactionHash(tx as string);
        setStepMessage("Waiting for strategy creation confirmation...");
        await client.waitForTransactionReceipt({
          hash: tx as `0x${string}`,
        });
      }

      setStep2Completed(true);
      setStepMessage("TWAP strategy created successfully!");

      // Wait 3 seconds before refetching and closing
      setTimeout(async () => {
        // Refresh orders to show the newly created order
        if (address) {
          const updatedOrders: any = await fetchUserTWAPOrders(address);
          setTwapOrders(updatedOrders.orders);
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
      console.error("Error creating TWAP:", error);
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
        address: TWAP_ADDRESS,
        abi: TWAP_ABI,
        functionName: "cancelTWAP",
        args: [orderId],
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
        const updatedOrders: any = await fetchUserTWAPOrders(address);
        setTwapOrders(updatedOrders.orders);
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

  const handleOrderClick = (order: TWAPOrder) => {
    setSelectedOrder(order);
    setShowDetailsModal(true);
  };

  return (
    <>
      <div className="absolute top-24 left-8 right-8 bottom-8 z-20 overflow-y-scroll">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl md:text-5xl tracking-tight font-light text-white mb-2">
              <span className="font-medium italic instrument">
                Time-Weighted
              </span>{" "}
              Average
              <br />
              <span className="font-light tracking-tight text-white">
                Trading
              </span>
            </h1>
            <p className="text-xs font-light text-white/70 leading-relaxed max-w-lg">
              Execute large trades over time to minimize market impact and get
              better average prices.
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
                    Create New TWAP Strategy
                  </h2>

                  <div className="space-y-8">
                    {/* Token Selection Row */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          From Token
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
                          To Token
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

                    {/* Amount & Chunks */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          Total Amount
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            value={totalAmount}
                            onChange={(e) => setTotalAmount(e.target.value)}
                            className="flex-1 h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                            placeholder="1000"
                          />
                          {fromToken && (
                            <Button
                              type="button"
                              onClick={() => setTotalAmount(tokenBalance)}
                              className="h-12 px-3 bg-white/10 border border-white/20 text-white hover:bg-white/20"
                            >
                              Max
                            </Button>
                          )}
                        </div>
                        {fromToken && (
                          <div className="text-xs text-white/60">
                            Available: {tokenBalance} {fromToken}
                            {parseFloat(totalAmount) >
                              parseFloat(tokenBalance) &&
                              parseFloat(totalAmount) > 0 && (
                                <span className="text-red-400 ml-2">
                                  ⚠️ Insufficient balance
                                </span>
                              )}
                          </div>
                        )}
                      </div>
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          Number of Chunks
                        </Label>
                        <Input
                          value={chunks}
                          onChange={(e) => setChunks(e.target.value)}
                          className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="10"
                        />
                      </div>
                    </div>

                    {/* Auto-calculated amount */}
                    {amountPerChunk !== "0" && (
                      <div className="bg-white/15 p-4 rounded-lg border border-white/20">
                        <p className="text-sm text-white/70">
                          Amount per chunk:{" "}
                          <span className="font-medium text-white">
                            {amountPerChunk} {fromToken}
                          </span>
                        </p>
                      </div>
                    )}

                    {/* Time Window Selection */}
                    <div className="space-y-4">
                      <Label className="text-sm font-light text-white/90">
                        Time Window
                      </Label>
                      <div className="flex items-center gap-4">
                        {timeWindowUnit === "Days" ||
                        timeWindowUnit === "Months" ? (
                          <div className="flex-1">
                            <Input
                              value={timeWindow[0]}
                              onChange={(e) =>
                                setTimeWindow([
                                  Number.parseInt(e.target.value) || 1,
                                ])
                              }
                              className="w-full h-10 text-center bg-white/5 border-white/20 text-white"
                              placeholder="1"
                            />
                          </div>
                        ) : (
                          <div className="flex-1">
                            <Slider
                              value={timeWindow}
                              onValueChange={setTimeWindow}
                              max={
                                timeWindowUnit === "Seconds"
                                  ? 59
                                  : timeWindowUnit === "Minutes"
                                  ? 59
                                  : 23
                              }
                              min={1}
                              step={1}
                              className="w-full"
                            />
                            <div className="flex justify-between text-xs text-white/60 mt-1">
                              <span>1</span>
                              <span>
                                {timeWindowUnit === "Seconds"
                                  ? 59
                                  : timeWindowUnit === "Minutes"
                                  ? 59
                                  : 23}
                              </span>
                            </div>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Input
                            value={timeWindow[0]}
                            onChange={(e) =>
                              setTimeWindow([
                                Number.parseInt(e.target.value) || 1,
                              ])
                            }
                            className="w-16 h-10 text-center bg-white/5 border-white/20 text-white"
                            disabled={
                              timeWindowUnit === "Days" ||
                              timeWindowUnit === "Months"
                            }
                          />
                          <Select
                            value={timeWindowUnit}
                            onValueChange={(value) => {
                              setTimeWindowUnit(value);
                              // Reset time window to 1 when changing units
                              setTimeWindow([1]);
                            }}
                          >
                            <SelectTrigger className="w-24 h-10 bg-white/5 border-white/20 text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
                              <SelectItem
                                value="Seconds"
                                className="text-white hover:bg-white/10"
                              >
                                Sec
                              </SelectItem>
                              <SelectItem
                                value="Minutes"
                                className="text-white hover:bg-white/10"
                              >
                                Min
                              </SelectItem>
                              <SelectItem
                                value="Hours"
                                className="text-white hover:bg-white/10"
                              >
                                Hours
                              </SelectItem>
                              <SelectItem
                                value="Days"
                                className="text-white hover:bg-white/10"
                              >
                                Days
                              </SelectItem>
                              <SelectItem
                                value="Months"
                                className="text-white hover:bg-white/10"
                              >
                                Months
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <p className="text-xs text-white/60">
                        Total execution time:{" "}
                        {formatTimeWindow(timeWindow[0], timeWindowUnit)}
                      </p>
                    </div>

                    {/* Extra Settings */}
                    {fromToken && toToken && totalAmount && chunks && (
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
                            Total Amount: {totalAmount} {fromToken}
                          </div>
                          <div>Chunks: {chunks}</div>
                          <div>
                            Amount per chunk: {amountPerChunk} {fromToken}
                          </div>
                          <div>
                            Time window: {timeWindow[0]}{" "}
                            {timeWindowUnit.toLowerCase()} (
                            {(() => {
                              let timeWindowInSeconds: number;
                              switch (timeWindowUnit) {
                                case "Seconds":
                                  timeWindowInSeconds = timeWindow[0];
                                  break;
                                case "Minutes":
                                  timeWindowInSeconds = timeWindow[0] * 60;
                                  break;
                                case "Hours":
                                  timeWindowInSeconds = timeWindow[0] * 3600;
                                  break;
                                case "Days":
                                  timeWindowInSeconds = timeWindow[0] * 86400;
                                  break;
                                case "Months":
                                  timeWindowInSeconds = timeWindow[0] * 2592000;
                                  break;
                                default:
                                  timeWindowInSeconds = 3600;
                              }
                              return `${timeWindowInSeconds} seconds`;
                            })()}
                            )
                          </div>
                          {isUsingNativeToken && (
                            <div className="text-yellow-400 font-medium">
                              ⚠️ Native token transaction - will send{" "}
                              {totalAmount} {fromToken} directly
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
                      onClick={handleCreateTWAP}
                      disabled={
                        !fromToken ||
                        !toToken ||
                        !totalAmount ||
                        !chunks ||
                        parseFloat(totalAmount) > parseFloat(tokenBalance)
                      }
                    >
                      + Create TWAP Strategy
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
                    Your TWAP Strategies
                  </h2>

                  {/* Order Counts */}
                  <div className="flex gap-4 mb-4 text-xs text-white/60 flex-shrink-0">
                    <span>All: {twapOrders.length}</span>
                    <span>
                      Active:{" "}
                      {twapOrders.filter((o) => o.status === "active").length}
                    </span>
                    <span>
                      Cancelled:{" "}
                      {
                        twapOrders.filter((o) => o.status === "cancelled")
                          .length
                      }
                    </span>
                    <span>
                      Completed:{" "}
                      {
                        twapOrders.filter((o) => o.status === "completed")
                          .length
                      }
                    </span>
                  </div>

                  {/* Status Filter */}
                  <div className="flex gap-2 mb-4 flex-shrink-0">
                    {["All", "Active", "Cancelled", "Completed"].map(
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
                          Loading strategies...
                        </div>
                      </div>
                    ) : filteredOrders.length === 0 ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          {statusFilter === "All"
                            ? "No strategies found"
                            : `No ${statusFilter.toLowerCase()} strategies found`}
                        </div>
                        <div className="text-white/40 text-xs mt-2">
                          {statusFilter === "All"
                            ? "Create your first TWAP strategy to get started"
                            : `Try changing the filter or create a new strategy`}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 pr-2">
                        {filteredOrders.map((order) => (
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
                                            {getTokenSymbol(order.outputToken)}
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
                                    {order.chunksLeft}/{order.totalChunks}{" "}
                                    remaining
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
                              {order.status === "completed" && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                  Completed
                                </span>
                              )}
                            </div>

                            <div className="space-y-2">
                              <Progress
                                value={
                                  (order.completedChunks / order.totalChunks) *
                                  100
                                }
                                className="h-2"
                              />
                              <p className="text-xs text-white/60">
                                {Math.round(
                                  (order.completedChunks / order.totalChunks) *
                                    100
                                )}
                                % completed
                              </p>
                            </div>

                            <div className="space-y-2">
                              {order.status === "active" && (
                                <p className="text-sm text-white/60">
                                  Next execution: in{" "}
                                  {formatTimeUntilNextExecution(
                                    order.nextExecutionTime
                                  )}
                                </p>
                              )}

                              <p className="text-xs text-white/50">
                                Amount per chunk:{" "}
                                {(() => {
                                  const inputToken = getToken(order.inputToken);
                                  if (inputToken !== "Unknown") {
                                    return (
                                      <>
                                        {(
                                          Number(order.amountPerChunk) /
                                          10 ** Number(inputToken.decimals)
                                        ).toFixed(4)}{" "}
                                        {getTokenSymbol(order.inputToken)}
                                      </>
                                    );
                                  }
                                  return (
                                    <>
                                      {Number(order.amountPerChunk).toFixed(4)}{" "}
                                      {getTokenSymbol(order.inputToken)}
                                    </>
                                  );
                                })()}
                              </p>

                              <p className="text-xs text-white/50">
                                Time window:{" "}
                                {formatTimeWindow(order.timeWindow, "Hours")}
                              </p>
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
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TWAP Creation Modal */}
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
                Creating TWAP Strategy
              </h3>
              <p className="text-sm text-white/70">
                Please wait while we set up your strategy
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

              {/* Step 2: Create Strategy */}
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
                      Create Strategy
                    </div>
                    <div className="text-xs text-white/60">
                      {stepStatus === "loading" && currentStep === 2
                        ? stepMessage
                        : step2Completed
                        ? "Strategy created successfully"
                        : "Setting up your TWAP strategy"}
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
                TWAP Strategy Details
              </h3>
              <p className="text-sm text-white/70">
                #{Number(selectedOrder.orderId.slice(-6)) + 1} -{" "}
                {selectedOrder.status}
              </p>
            </div>

            {/* Strategy Overview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                <h4 className="text-sm font-medium text-white/90 mb-3">
                  Strategy Info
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
                          : "text-blue-400"
                      }`}
                    >
                      {selectedOrder.status.charAt(0).toUpperCase() +
                        selectedOrder.status.slice(1)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Total Chunks:</span>
                    <span>{selectedOrder.totalChunks}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Completed:</span>
                    <span>{selectedOrder.completedChunks}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Remaining:</span>
                    <span>{selectedOrder.chunksLeft}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Progress:</span>
                    <span>
                      {Math.round(
                        (selectedOrder.completedChunks /
                          selectedOrder.totalChunks) *
                          100
                      )}
                      %
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Time Window:</span>
                    <span>
                      {Math.floor(selectedOrder.timeWindow / 3600)}h{" "}
                      {(selectedOrder.timeWindow % 3600) / 60}m
                    </span>
                  </div>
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
                  <div className="flex justify-between">
                    <span>Total Amount:</span>
                    <span>
                      {(() => {
                        const inputToken = getToken(selectedOrder.inputToken);
                        if (inputToken !== "Unknown") {
                          return `${(
                            Number(selectedOrder.totalAmount) /
                            10 ** Number(inputToken.decimals)
                          ).toFixed(4)} ${getTokenSymbol(
                            selectedOrder.inputToken
                          )}`;
                        }
                        return `${Number(selectedOrder.totalAmount).toFixed(
                          4
                        )} ${getTokenSymbol(selectedOrder.inputToken)}`;
                      })()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Amount per Chunk:</span>
                    <span>
                      {(() => {
                        const inputToken = getToken(selectedOrder.inputToken);
                        if (inputToken !== "Unknown") {
                          return `${(
                            Number(selectedOrder.amountPerChunk) /
                            10 ** Number(inputToken.decimals)
                          ).toFixed(4)} ${getTokenSymbol(
                            selectedOrder.inputToken
                          )}`;
                        }
                        return `${Number(selectedOrder.amountPerChunk).toFixed(
                          4
                        )} ${getTokenSymbol(selectedOrder.inputToken)}`;
                      })()}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chunks List */}
            <div className="bg-white/5 rounded-xl p-4 border border-white/10">
              <h4 className="text-sm font-medium text-white/90 mb-4">
                Chunk History
              </h4>
              <div className="space-y-3">
                {selectedOrder.chunks && selectedOrder.chunks.length > 0
                  ? selectedOrder.chunks.map((chunk) => {
                      const isCompleted = chunk.status === "completed";
                      const isFailed = chunk.status === "failed";

                      return (
                        <div
                          key={chunk.chunkNumber}
                          className={`flex items-center justify-between p-3 rounded-lg border ${
                            isCompleted
                              ? "bg-green-500/10 border-green-500/20"
                              : isFailed
                              ? "bg-red-500/10 border-red-500/20"
                              : "bg-white/5 border-white/10"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                                isCompleted
                                  ? "bg-green-500 text-white"
                                  : isFailed
                                  ? "bg-red-500 text-white"
                                  : "bg-white/20 text-white/60"
                              }`}
                            >
                              {isCompleted
                                ? "✓"
                                : isFailed
                                ? "✕"
                                : chunk.chunkNumber}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-white">
                                Chunk {chunk.chunkNumber}
                              </div>
                              <div className="text-xs text-white/60">
                                {chunk.status.charAt(0).toUpperCase() +
                                  chunk.status.slice(1)}
                                {chunk.executedAt && (
                                  <span className="block text-white/50">
                                    {new Date(
                                      chunk.executedAt
                                    ).toLocaleString()}
                                  </span>
                                )}
                              </div>
                              {chunk.errorMessage && (
                                <div className="text-xs text-red-400 mt-1">
                                  {chunk.errorMessage}
                                </div>
                              )}
                              {chunk.inputAmount && chunk.outputAmount && (
                                <div className="text-xs text-white/50 mt-1">
                                  {(() => {
                                    const inputToken = getToken(
                                      selectedOrder.inputToken
                                    );
                                    if (inputToken !== "Unknown") {
                                      return `${(
                                        Number(chunk.inputAmount) /
                                        10 ** Number(inputToken.decimals)
                                      ).toFixed(4)} → ${(
                                        Number(chunk.outputAmount) /
                                        10 ** 18
                                      ).toFixed(6)} ETH`;
                                    }
                                    return `${Number(chunk.inputAmount).toFixed(
                                      4
                                    )} → ${(
                                      Number(chunk.outputAmount) /
                                      10 ** 18
                                    ).toFixed(6)} ETH`;
                                  })()}
                                </div>
                              )}
                            </div>
                          </div>

                          {chunk.transactionHash && (
                            <div className="text-xs text-white/70">
                              <span className="text-white/60">Tx: </span>
                              <a
                                href={`https://hyperevmscan.io/tx/${chunk.transactionHash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-400 hover:text-blue-300 underline"
                              >
                                {chunk.transactionHash.slice(0, 8)}...
                                {chunk.transactionHash.slice(-6)}
                              </a>
                              {chunk.gasUsed && (
                                <div className="text-white/50 text-center mt-1">
                                  {chunk.gasUsed} gas
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  : // Fallback for orders without chunks data
                    Array.from(
                      { length: selectedOrder.totalChunks },
                      (_, index) => {
                        const isCompleted =
                          index < selectedOrder.completedChunks;
                        const isActive =
                          selectedOrder.status === "active" &&
                          index === selectedOrder.completedChunks;

                        return (
                          <div
                            key={index}
                            className={`flex items-center justify-between p-3 rounded-lg border ${
                              isCompleted
                                ? "bg-green-500/10 border-green-500/20"
                                : isActive
                                ? "bg-blue-500/10 border-blue-500/20"
                                : "bg-white/5 border-white/10"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                                  isCompleted
                                    ? "bg-green-500 text-white"
                                    : isActive
                                    ? "bg-blue-500 text-white"
                                    : "bg-white/20 text-white/60"
                                }`}
                              >
                                {isCompleted ? "✓" : isActive ? "●" : index + 1}
                              </div>
                              <div>
                                <div className="text-sm font-medium text-white">
                                  Chunk {index + 1}
                                </div>
                                <div className="text-xs text-white/60">
                                  {isCompleted
                                    ? "Completed"
                                    : isActive
                                    ? "Next Execution"
                                    : "Pending"}
                                </div>
                              </div>
                            </div>

                            {isCompleted && (
                              <div className="text-xs text-white/70">
                                <span className="text-white/60">Tx: </span>
                                <span className="text-white/40">
                                  No hash available
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      }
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
