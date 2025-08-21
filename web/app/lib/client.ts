import { createPublicClient, createWalletClient, custom, http } from "viem";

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

// Create public client that works on server and client
export const client = createPublicClient({
  chain: hyperevmMainnet,
  transport: http(
    process.env.NEXT_PUBLIC_HYPEREVM_RPC_URL || "https://rpc.hyperevm.com"
  ),
});

// Safely create wallet client only in browser environment
export const walletClient =
  typeof window !== "undefined"
    ? createWalletClient({
        chain: hyperevmMainnet,
        transport: custom(window.ethereum),
      })
    : null;
