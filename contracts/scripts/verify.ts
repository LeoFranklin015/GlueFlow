import { network } from "hardhat";

const { ethers } = await network.connect({
  network: "arbitrumSepolia",
  chainType: "generic",
});

async function main() {
    const mockUSDCAddress = "0xe1da9eD9D955A49B49BceF988715E8C39CC7DDdD";
    const mockWETHAddress = "0x38cd4d66378F786cC65138CE0666f5905d72737B";
    const dcaEngineAddress = "0xf73c1fC3B4C71F3f27F517f27c29361438D30bA8";
    const treasury = "0x4b4b30e2E7c6463b03CdFFD6c42329D357205334";
    const initialRouter = "0x1234567890123456789012345678901234567890";

    console.log("Starting contract verification...");
    console.log("Network:", network.name);
    
    console.log("\n=== Contract Addresses ===");
    console.log("Mock USDC:", mockUSDCAddress);
    console.log("Mock WETH:", mockWETHAddress);
    console.log("DCA Engine:", dcaEngineAddress);
    
    console.log("\n=== Constructor Arguments ===");
    console.log("MockUSDC args: ['Mock USDC', 'USDC', 6, 1000000]");
    console.log("MockWETH args: ['Mock WETH', 'WETH', 18, 1000]");
    console.log("DCAEngine args: ['" + treasury + "', '" + initialRouter + "']");
    
    console.log("\n=== Manual Verification Commands ===");
    console.log("Run these commands manually:");
    console.log("");
    console.log("1. MockUSDC:");
    console.log(`npx hardhat verify --network arbitrumSepolia ${mockUSDCAddress} "Mock USDC" "USDC" 6 1000000`);
    console.log("");
    console.log("2. MockWETH:");
    console.log(`npx hardhat verify --network arbitrumSepolia ${mockWETHAddress} "Mock WETH" "WETH" 18 1000`);
    console.log("");
    console.log("3. DCAEngine:");
    console.log(`npx hardhat verify --network arbitrumSepolia ${dcaEngineAddress} "${treasury}" "${initialRouter}"`);
    
    console.log("\n=== Explorer Links ===");
    console.log("Mock USDC: https://sepolia.arbiscan.io/address/" + mockUSDCAddress);
    console.log("Mock WETH: https://sepolia.arbiscan.io/address/" + mockWETHAddress);
    console.log("DCA Engine: https://sepolia.arbiscan.io/address/" + dcaEngineAddress);
}

main()
    .then(() => {
        console.log("\nVerification info displayed!");
        process.exit(0);
    })
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });