"use client";

import "@rainbow-me/rainbowkit/styles.css";
import { getDefaultConfig, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { WagmiProvider } from "wagmi";
import { QueryClientProvider, QueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";

// HyperEVM mainnet chain configuration
const hyperevmMainnet = {
  id: 999,
  name: "Hyper EVM",
  network: "hyperevm-mainnet",
  nativeCurrency: {
    decimals: 18,
    name: "Hype",
    symbol: "HYPE",
  },
  rpcUrls: {
    default: {
      http: [
        process.env.NEXT_PUBLIC_HYPEREVM_RPC_URL || "https://rpc.hyperevm.com",
      ],
    },
    public: {
      http: [
        process.env.NEXT_PUBLIC_HYPEREVM_RPC_URL || "https://rpc.hyperevm.com",
      ],
    },
  },
  blockExplorers: {
    default: {
      name: "HyperEVMScan",
      url: "https://hyperevmscan.io",
    },
  },
  iconUrl: "/hype.png",
  iconBackground: "#1f2937",
} as const;

const config = getDefaultConfig({
  appName: "GlowFlow",
  projectId: process.env.NEXT_PUBLIC_PROJECT_ID || "",
  chains: [hyperevmMainnet],
  ssr: false, // Disable SSR to prevent hydration issues
});

export default function Provider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
          },
        },
      })
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="min-h-screen bg-black" />;
  }

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          locale="en-US"
          showRecentTransactions={true}
          modalSize="compact"
        >
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
