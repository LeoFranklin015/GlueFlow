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
  const { address } = useAccount();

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
      ? (Number.parseFloat(totalAmount) / Number.parseFloat(chunks)).toFixed(2)
      : "0";

  const fromTokenData = tokens.find((t) => t.symbol === fromToken);
  const toTokenData = tokens.find((t) => t.symbol === toToken);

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
                        <Select value={fromToken} onValueChange={setFromToken}>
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
                        <Input
                          value={totalAmount}
                          onChange={(e) => setTotalAmount(e.target.value)}
                          className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="1000"
                        />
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

                    <Button className="w-full h-14 text-sm font-normal bg-white text-black transition-all duration-200 hover:bg-white/90">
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

                  <div className="flex-1 overflow-y-auto">
                    {loading ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          Loading strategies...
                        </div>
                      </div>
                    ) : twapOrders.length === 0 ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          No active TWAP strategies found
                        </div>
                        <div className="text-white/40 text-xs mt-2">
                          Create your first TWAP strategy to get started
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 pr-2">
                        {twapOrders.map((order) => (
                          <div
                            key={order.orderId}
                            className="bg-white/15 border border-white/20 rounded-xl p-4 space-y-4"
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
                                <Button className="flex-1 bg-transparent border border-white/30 text-white font-normal text-xs transition-all duration-200 hover:bg-white/10 hover:border-white/50 hover:text-red-400">
                                  Cancel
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
    </>
  );
}
