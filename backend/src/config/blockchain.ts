import "dotenv/config";
import { createWalletClient, http } from "viem";
import { arbitrumSepolia } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
export interface BlockchainConfig {
  rpcUrl: string;
  chainId: number;
  dcaContractAddress: string;
  limitOrderContractAddress: string;
}

export const getBlockchainConfig = (): BlockchainConfig => {
  const rpcUrl =
    process.env.RPC_URL || process.env.ARBITRUM_SEPOLIA_RPC_URL || "";
  const dcaContractAddress =
    process.env.DCA_CONTRACT_ADDRESS ||
    "0x0000000000000000000000000000000000000000"; // Placeholder - will be set after deployment
  const limitOrderContractAddress =
    process.env.LIMIT_ORDER_CONTRACT_ADDRESS ||
    "0x0000000000000000000000000000000000000000"; // Placeholder - will be set after deployment

  return {
    rpcUrl,
    chainId: 421614, // Arbitrum Sepolia
    dcaContractAddress,
    limitOrderContractAddress,
  };
};

export const keeperWallet = createWalletClient({
  chain: arbitrumSepolia,
  transport: http(process.env.ARBITRUM_SEPOLIA_RPC_URL),
  account: privateKeyToAccount(
    process.env.ARBITRUM_SEPOLIA_PRIVATE_KEY as `0x`
  ),
});
