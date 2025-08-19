# Contract Verification Commands

## Get API Key
1. Go to [Arbiscan API Keys](https://arbiscan.io/apis)
2. Create an account and get your API key
3. Replace `YourArbitrumApiKey` in your `.env` file with the real key

## Verify Contracts

### DCA Engine
```bash
npx hardhat verify --network arbitrumSepolia 0xf73c1fC3B4C71F3f27F517f27c29361438D30bA8 "0x4b4b30e2E7c6463b03CdFFD6c42329D357205334" "0x1234567890123456789012345678901234567890"
```

### Mock USDC
```bash
npx hardhat verify --network arbitrumSepolia 0xe1da9eD9D955A49B49BceF988715E8C39CC7DDdD "Mock USDC" "USDC" 6 1000000
```

### Mock WETH
```bash
npx hardhat verify --network arbitrumSepolia 0x38cd4d66378F786cC65138CE0666f5905d72737B "Mock WETH" "WETH" 18 1000
```

## Alternative: Use the verification script
```bash
npx hardhat run scripts/verify.ts --network arbitrumSepolia
```

## Contract Addresses
- **DCA Engine**: `0xf73c1fC3B4C71F3f27F517f27c29361438D30bA8`
- **Mock USDC**: `0xe1da9eD9D955A49B49BceF988715E8C39CC7DDdD`
- **Mock WETH**: `0x38cd4d66378F786cC65138CE0666f5905d72737B`

## View on Explorer
- [DCA Engine on Arbiscan](https://sepolia.arbiscan.io/address/0xf73c1fC3B4C71F3f27F517f27c29361438D30bA8)
- [Mock USDC on Arbiscan](https://sepolia.arbiscan.io/address/0xe1da9eD9D955A49B49BceF988715E8C39CC7DDdD)
- [Mock WETH on Arbiscan](https://sepolia.arbiscan.io/address/0x38cd4d66378F786cC65138CE0666f5905d72737B)