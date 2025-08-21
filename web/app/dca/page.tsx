"use client";

import { useState } from "react";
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
import ShaderBackground from "@/components/shader-background";
import Header from "@/components/header";

interface Token {
  symbol: string;
  name: string;
  icon: string;
  balance?: number;
  price?: number;
}

const tokens: Token[] = [
  { symbol: "USDC", name: "USD Coin", icon: "💵", balance: 1000 },
  { symbol: "ETH", name: "Ethereum", icon: "⟠", price: 2500 },
  { symbol: "BTC", name: "Bitcoin", icon: "₿", price: 45000 },
  { symbol: "HYPE", name: "HYPE", icon: "🟢" },
  { symbol: "WHYPE", name: "Wrapped HYPE", icon: "⚪" },
  { symbol: "FEUSD", name: "Felix feUSD", icon: "🐱" },
];

interface Strategy {
  id: number;
  fromToken: string;
  toToken: string;
  completed: number;
  total: number;
  nextExecution: string;
}

const activeStrategies: Strategy[] = [
  {
    id: 1,
    fromToken: "USDC",
    toToken: "ETH",
    completed: 3,
    total: 10,
    nextExecution: "2h 15m",
  },
  {
    id: 2,
    fromToken: "USDT",
    toToken: "BTC",
    completed: 2,
    total: 5,
    nextExecution: "45m",
  },
  {
    id: 3,
    fromToken: "USDT",
    toToken: "BTC",
    completed: 2,
    total: 5,
    nextExecution: "45m",
  },
  {
    id: 4,
    fromToken: "USDT",
    toToken: "BTC",
    completed: 2,
    total: 5,
    nextExecution: "45m",
  },
];

export default function DCAPage() {
  const [fromToken, setFromToken] = useState<string>("");
  const [toToken, setToToken] = useState<string>("");
  const [totalAmount, setTotalAmount] = useState<string>("500");
  const [installments, setInstallments] = useState<string>("10");
  const [interval, setInterval] = useState<number[]>([1]);
  const [intervalUnit, setIntervalUnit] = useState<string>("Hours");
  const [minOutput, setMinOutput] = useState<string>("0.019");
  const [receiverAddress, setReceiverAddress] = useState<string>("0x123...");

  const amountPerPurchase =
    totalAmount && installments
      ? (
          Number.parseFloat(totalAmount) / Number.parseFloat(installments)
        ).toFixed(2)
      : "0";

  const fromTokenData = tokens.find((t) => t.symbol === fromToken);
  const toTokenData = tokens.find((t) => t.symbol === toToken);

  return (
    <ShaderBackground>
      <Header />
      <div className="absolute top-8 left-8 right-8 z-20">
        <div
          className="inline-flex items-center px-4 py-2 rounded-full bg-white/15 backdrop-blur-sm relative"
          style={{
            filter: "url(#glass-effect)",
          }}
        >
          <div className="absolute top-0 left-1 right-1 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent rounded-full" />
          <span className="text-white/90 text-sm font-light relative z-10">
            🔄 Dollar Cost Averaging
          </span>
        </div>
      </div>

      <div className="absolute top-24 left-8 right-8 bottom-8 z-20 overflow-auto">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl md:text-5xl tracking-tight font-light text-white mb-2">
              <span className="font-medium italic instrument">Automate</span>{" "}
              Your
              <br />
              <span className="font-light tracking-tight text-white">
                Investments
              </span>
            </h1>
            <p className="text-xs font-light text-white/70 leading-relaxed max-w-lg">
              Smooth out price volatility with automated token purchases. Set
              your strategy and let the system handle the rest.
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
                    Create New Strategy
                  </h2>

                  <div className="space-y-8">
                    {/* Token Selection Row */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          From Token
                        </Label>
                        <Select value={fromToken} onValueChange={setFromToken}>
                          <SelectTrigger className="h-14 text-base bg-white/5 border-white/20 text-white backdrop-blur-sm">
                            <SelectValue placeholder="Select token" />
                          </SelectTrigger>
                          <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
                            {tokens.map((token) => (
                              <SelectItem
                                key={token.symbol}
                                value={token.symbol}
                                className="h-12 text-white hover:bg-white/10"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="text-xl">{token.icon}</span>
                                  <div>
                                    <div className="font-medium text-white">
                                      {token.symbol}
                                    </div>
                                    <div className="text-sm text-white/60">
                                      {token.name}
                                    </div>
                                  </div>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {fromTokenData?.balance && (
                          <p className="text-xs text-white/60">
                            Balance: {fromTokenData.balance.toLocaleString()}
                          </p>
                        )}
                      </div>

                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          To Token
                        </Label>
                        <Select value={toToken} onValueChange={setToToken}>
                          <SelectTrigger className="h-14 text-base bg-white/5 border-white/20 text-white backdrop-blur-sm">
                            <SelectValue placeholder="Select token" />
                          </SelectTrigger>
                          <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
                            {tokens.map((token) => (
                              <SelectItem
                                key={token.symbol}
                                value={token.symbol}
                                className="h-12 text-white hover:bg-white/10"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="text-xl">{token.icon}</span>
                                  <div>
                                    <div className="font-medium text-white">
                                      {token.symbol}
                                    </div>
                                    <div className="text-sm text-white/60">
                                      {token.name}
                                    </div>
                                  </div>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {toTokenData?.price && (
                          <p className="text-xs text-white/60">
                            Current Price: ${toTokenData.price.toLocaleString()}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Amount & Installments */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          Total Amount
                        </Label>
                        <Input
                          value={totalAmount}
                          onChange={(e) => setTotalAmount(e.target.value)}
                          className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="500"
                        />
                      </div>
                      <div className="space-y-3">
                        <Label className="text-sm font-light text-white/90">
                          Installments
                        </Label>
                        <Input
                          value={installments}
                          onChange={(e) => setInstallments(e.target.value)}
                          className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                          placeholder="10"
                        />
                      </div>
                    </div>

                    {/* Auto-calculated amount */}
                    {amountPerPurchase !== "0" && (
                      <div className="bg-white/15 p-4 rounded-lg border border-white/20">
                        <p className="text-sm text-white/70">
                          Amount per purchase:{" "}
                          <span className="font-medium text-white">
                            {amountPerPurchase} {fromToken}
                          </span>
                        </p>
                      </div>
                    )}

                    {/* Interval Selection */}
                    <div className="space-y-4">
                      <Label className="text-sm font-light text-white/90">
                        Interval Selection
                      </Label>
                      <div className="flex items-center gap-4">
                        <div className="flex-1">
                          <Slider
                            value={interval}
                            onValueChange={setInterval}
                            max={24}
                            min={1}
                            step={1}
                            className="w-full"
                          />
                          <div className="flex justify-between text-xs text-white/60 mt-1">
                            <span>1</span>
                            <span>24</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Input
                            value={interval[0]}
                            onChange={(e) =>
                              setInterval([
                                Number.parseInt(e.target.value) || 1,
                              ])
                            }
                            className="w-16 h-10 text-center bg-white/5 border-white/20 text-white"
                          />
                          <Select
                            value={intervalUnit}
                            onValueChange={setIntervalUnit}
                          >
                            <SelectTrigger className="w-24 h-10 bg-white/5 border-white/20 text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-black/90 backdrop-blur-sm border-white/20">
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
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>

                    {/* Extra Settings */}
                    <div className="space-y-6">
                      <h3 className="text-lg font-light text-white">
                        Extra Settings
                      </h3>
                      <div className="grid grid-cols-2 gap-6">
                        <div className="space-y-3">
                          <Label className="text-sm font-light text-white/90">
                            Min output per swap
                          </Label>
                          <Input
                            value={minOutput}
                            onChange={(e) => setMinOutput(e.target.value)}
                            className="h-12 text-base bg-white/5 border-white/20 text-white placeholder:text-white/40"
                            placeholder="0.019"
                          />
                        </div>
                        <div className="space-y-3">
                          <Label className="text-sm font-light text-white/90">
                            Output receiver
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              value={receiverAddress}
                              onChange={(e) =>
                                setReceiverAddress(e.target.value)
                              }
                              className="h-12 text-base flex-1 bg-white/5 border-white/20 text-white placeholder:text-white/40"
                              placeholder="0x123..."
                            />
                            <Button className="h-12 px-4 bg-transparent border border-white/30 text-white font-normal text-xs transition-all duration-200 hover:bg-white/10 hover:border-white/50">
                              Use My Wallet
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <Button className="w-full h-14 text-sm font-normal bg-white text-black transition-all duration-200 hover:bg-white/90">
                      + Create DCA Strategy
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar - 35% width */}
            <div className="w-full" style={{ maxWidth: "35%" }}>
              <div
                className="bg-white/15 backdrop-blur-sm rounded-2xl border border-white/20 relative overflow-hidden"
                style={{
                  filter: "url(#glass-effect)",
                }}
              >
                <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

                <div className="p-6">
                  <h2 className="text-xl font-light text-white mb-6">
                    Active Strategies
                  </h2>

                  <div className="space-y-4">
                    {activeStrategies.map((strategy) => (
                      <div
                        key={strategy.id}
                        className="bg-white/15 border border-white/20 rounded-xl p-4 space-y-4"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-lg">📊</span>
                          <div>
                            <h4 className="font-medium text-white">
                              Strategy #{strategy.id}
                            </h4>
                            <p className="text-sm text-white/60">
                              {strategy.fromToken} → {strategy.toToken} |{" "}
                              {strategy.total - strategy.completed}/
                              {strategy.total} remaining
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <Progress
                            value={(strategy.completed / strategy.total) * 100}
                            className="h-2"
                          />
                          <p className="text-xs text-white/60">
                            {Math.round(
                              (strategy.completed / strategy.total) * 100
                            )}
                            % completed
                          </p>
                        </div>

                        <p className="text-sm text-white/60">
                          Next execution: in {strategy.nextExecution}
                        </p>

                        <div className="flex gap-2">
                          <Button className="flex-1 bg-transparent border border-white/30 text-white font-normal text-xs transition-all duration-200 hover:bg-white/10 hover:border-white/50">
                            Execute
                          </Button>
                          <Button className="flex-1 bg-transparent border border-white/30 text-white font-normal text-xs transition-all duration-200 hover:bg-white/10 hover:border-white/50 hover:text-red-400">
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ShaderBackground>
  );
}
