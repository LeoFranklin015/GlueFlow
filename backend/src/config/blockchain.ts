import "dotenv/config"
export interface BlockchainConfig {
  rpcUrl: string;
  chainId: number;
  dcaContractAddress: string;
}

export const getBlockchainConfig = (): BlockchainConfig => {
  const rpcUrl = process.env.RPC_URL || process.env.ARBITRUM_SEPOLIA_RPC_URL || "";
  const dcaContractAddress = process.env.DCA_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000'; // Placeholder - will be set after deployment
  
  return {
    rpcUrl,
    chainId: 421614, // Arbitrum Sepolia
    dcaContractAddress
  };
};