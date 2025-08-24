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
  const [expiryBlocks, setExpiryBlocks] = useState<string>("1000");
  const [limitOrders, setLimitOrders] = useState<LimitOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const { address } = useAccount();

  // Fetch limit orders on component mount
  useEffect(() => {
    const loadLimitOrders = async () => {
      try {
        if (address) {
          setLoading(true);
          const orders = await fetchUserLimitOrders(address);
          console.log(
            "Fetched limit orders:",
            orders,
            "Type:",
            typeof orders,
            "IsArray:",
            Array.isArray(orders)
          );
          // Ensure orders is always an array
          setLimitOrders(Array.isArray(orders) ? orders : []);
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

  // Helper function to format expiry blocks to human readable time
  const formatExpiryTime = (blocks: number) => {
    // Assuming ~2 seconds per block on average
    const seconds = blocks * 2;
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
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

                    {/* Amount & Limit Price */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          Amount
                        </Label>
                        <Input
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="100"
                        />
                      </div>
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          Limit Price
                        </Label>
                        <Input
                          value={limitPrice}
                          onChange={(e) => setLimitPrice(e.target.value)}
                          className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="0.001"
                        />
                      </div>
                    </div>

                    {/* Price Display */}
                    {limitPrice && amount && (
                      <div className="bg-white/15 p-4 rounded-lg border border-white/20">
                        <p className="text-sm text-white/70">
                          {orderType === "buy" ? "Buy" : "Sell"}{" "}
                          <span className="font-medium text-white">
                            {amount} {fromToken}
                          </span>{" "}
                          at{" "}
                          <span className="font-medium text-white">
                            {limitPrice} {toToken}/{fromToken}
                          </span>
                        </p>
                      </div>
                    )}

                    {/* Expiry Blocks */}
                    <div className="space-y-3">
                      <Label className="text-sm font-light text-white/90">
                        Expiry (in blocks)
                      </Label>
                      <Input
                        value={expiryBlocks}
                        onChange={(e) => setExpiryBlocks(e.target.value)}
                        className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                        placeholder="1000"
                      />
                      <p className="text-xs text-white/60">
                        Order will expire in approximately{" "}
                        {formatExpiryTime(Number(expiryBlocks) || 0)}
                      </p>
                    </div>

                    <Button className="w-full h-14 text-sm font-normal bg-white text-black transition-all duration-200 hover:bg-white/90">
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

                  <div className="flex-1 overflow-y-auto">
                    {loading ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          Loading orders...
                        </div>
                      </div>
                    ) : limitOrders.length === 0 ? (
                      <div className="text-center py-8">
                        <div className="text-white/60 text-sm">
                          No active limit orders found
                        </div>
                        <div className="text-white/40 text-xs mt-2">
                          Create your first limit order to get started
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4 pr-2">
                        {Array.isArray(limitOrders) &&
                          limitOrders.map((order) => (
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
                                    <span
                                      className={`text-sm px-2 py-1 rounded-full ${
                                        order.isBuy
                                          ? "bg-green-500/20 text-green-400"
                                          : "bg-red-500/20 text-red-400"
                                      }`}
                                    >
                                      {order.isBuy ? "BUY" : "SELL"}
                                    </span>
                                  </div>
                                </div>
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
                                    {Number(order.limitPrice).toFixed(6)}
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
                                  <>
                                    <Button className="flex-1 bg-transparent border border-white/30 text-white font-normal text-xs transition-all duration-200 hover:bg-white/10 hover:border-white/50 hover:text-red-400">
                                      Cancel
                                    </Button>
                                  </>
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
