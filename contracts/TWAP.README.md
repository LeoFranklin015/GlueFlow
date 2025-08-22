# TWAP (Time-Weighted Average Price) Contract

## Overview

The TWAP contract is a smart contract implementation for executing time-weighted average price orders on Ethereum. It allows users to break down large trades into smaller chunks executed over a specified time window, minimizing market impact and providing better price execution.

## Key Features

- **Time-Weighted Execution**: Orders are executed in equal-sized chunks over a specified time window
- **Flexible Token Support**: Supports both ERC20 tokens and native ETH
- **Keeper-Based Execution**: Orders can be executed by any keeper when conditions are met
- **Cancellation Support**: Users can cancel orders and receive refunds
- **Admin Controls**: Pause/unpause functionality and protocol fee management
- **Gas Efficient**: Optimized for minimal gas consumption

## How TWAP Works

1. **Order Creation**: User creates a TWAP order specifying:

   - Input token (ERC20 or ETH)
   - Output token
   - Total amount to trade
   - Number of chunks to split the trade into
   - Time window for execution
   - Output receiver address

2. **Execution Scheduling**: The contract calculates:

   - Amount per chunk = Total amount / Number of chunks
   - **Latency Buffer**: 15 seconds × Number of chunks (accounts for keeper bot delays)
   - **Adjusted Time Window**: Original time window - Latency buffer
   - **Time interval between chunks**: Adjusted time window ÷ Number of chunks
   - Next execution time for each chunk

3. **Chunk Execution**: Keepers can execute chunks when:

   - Order is active
   - Chunks remain to be executed
   - Current time >= next execution time
   - Sufficient funds remain

4. **Dynamic Timing**: After each execution, the next execution time is recalculated:
   - **Remaining time**: End time - Current time
   - **Adjusted remaining time**: Remaining time - (15 seconds × remaining chunks)
   - **New interval**: Adjusted remaining time ÷ remaining chunks
   - **Fallback**: If time is too short, execute immediately

## Contract Functions

### Core Functions

#### `createTWAP()`

Creates a new TWAP order

```solidity
function createTWAP(
    address _inputToken,
    address _outputToken,
    uint256 _totalAmount,
    uint256 _chunks,
    uint256 _timeWindow,
    address _outputReceiver
) external payable returns (uint256 orderId)
```

**Parameters:**

- `_inputToken`: Address of input token (use ETH_PLACEHOLDER for ETH)
- `_outputToken`: Address of output token
- `_totalAmount`: Total amount to trade
- `_chunks`: Number of chunks to split the trade into
- `_timeWindow`: Total time window in seconds
- `_outputReceiver`: Address to receive output tokens

**Returns:**

- `orderId`: Unique identifier for the created order

#### `executeTWAP()`

Executes a TWAP order chunk

```solidity
function executeTWAP(
    uint256 _orderId,
    address _gluexRouter,
    bytes calldata _gluexCalldata
) external returns (bool)
```

**Parameters:**

- `_orderId`: ID of the order to execute
- `_gluexRouter`: Address of the GlueX router for token swaps
- `_gluexCalldata`: Calldata for the router execution

#### `cancelTWAP()`

Cancels an active TWAP order

```solidity
function cancelTWAP(uint256 _orderId) external
```

**Parameters:**

- `_orderId`: ID of the order to cancel

### View Functions

#### `getOrderInfo()`

Returns comprehensive information about a TWAP order

```solidity
function getOrderInfo(uint256 _orderId) external view returns (
    address user,
    address inputToken,
    address outputToken,
    uint256 totalAmount,
    uint256 amountPerChunk,
    uint256 chunksLeft,
    uint256 timeWindow,
    uint256 startTime,
    uint256 endTime,
    uint256 nextExecutionTime,
    address outputReceiver,
    bool isActive
)
```

#### `getExecutableOrders()`

Returns array of order IDs that are ready for execution

```solidity
function getExecutableOrders() external view returns (uint256[] memory)
```

### Admin Functions

#### `updateProtocolFee()`

Updates the protocol fee (owner only)

```solidity
function updateProtocolFee(uint256 _newFeeBps) external onlyOwner
```

#### `setPaused()`

Pauses or unpauses the contract (owner only)

```solidity
function setPaused(bool _paused) external onlyOwner
```

## Events

- `TWAPOrderCreated`: Emitted when a new TWAP order is created
- `TWAPOrderExecuted`: Emitted when a TWAP order chunk is executed
- `TWAPOrderCancelled`: Emitted when a TWAP order is cancelled
- `TWAPOrderCompleted`: Emitted when all chunks of a TWAP order are executed
- `ProtocolFeeUpdated`: Emitted when protocol fee is updated
- `Paused`: Emitted when contract is paused/unpaused

## Usage Examples

### Creating a TWAP Order

```typescript
// Create TWAP order for 1 ETH over 4 chunks in 1 hour
const tx = await twap.createTWAP(
  ETH_PLACEHOLDER, // Input: ETH
  USDC_ADDRESS, // Output: USDC
  ethers.parseEther("1.0"), // 1 ETH
  4, // 4 chunks
  3600, // 1 hour
  userAddress, // Output receiver
  { value: ethers.parseEther("1.0") }
);
```

### Practical Example: 1000 USDC → ETH over 1 hour

```typescript
// Sell 1000 USDC for ETH over 1 hour in 4 chunks
const inputToken = USDC_ADDRESS;
const outputToken = ETH_PLACEHOLDER;
const totalAmount = ethers.parseUnits("1000", 6); // 1000 USDC
const chunks = 4;
const timeWindow = 3600; // 1 hour

// Contract automatically calculates:
// - Latency Buffer: 15s × 4 chunks = 60 seconds
// - Adjusted Time Window: 3600s - 60s = 3540 seconds
// - Chunk Interval: 3540s ÷ 4 = 885 seconds (14:45 minutes)

// Execution Schedule:
// 0:00    → Order Created
// 0:14:45 → Chunk 1: 250 USDC → ETH
// 0:29:30 → Chunk 2: 250 USDC → ETH
// 0:44:15 → Chunk 3: 250 USDC → ETH
// 1:00    → Chunk 4: 250 USDC → ETH → Complete
```

### Executing a TWAP Order

```typescript
// Execute TWAP order chunk
const mockCalldata = "0x"; // GlueX router calldata
await twap.executeTWAP(orderId, gluexRouterAddress, mockCalldata);
```

### Cancelling a TWAP Order

```typescript
// Cancel TWAP order
await twap.cancelTWAP(orderId);
```

## Security Features

- **Reentrancy Protection**: Uses OpenZeppelin's ReentrancyGuard
- **Access Control**: Owner-only functions for admin operations
- **Input Validation**: Comprehensive parameter validation
- **Pause Mechanism**: Emergency pause functionality
- **Safe Token Transfers**: Proper ERC20 approval and transfer handling

## Gas Optimization

- **Efficient Storage**: Optimized struct layout
- **Batch Operations**: Support for multiple order queries
- **Minimal External Calls**: Reduced gas consumption during execution

## Testing

Run the test suite:

```bash
npx hardhat test test/TWAP.test.ts
```

## Deployment

Deploy the contract:

```bash
npx hardhat run scripts/deploy-twap.ts --network <network>
```

## Integration with GlueX

The TWAP contract integrates with GlueX routers for token swaps:

- Approves input tokens to the router before execution
- Executes router calls with proper calldata
- Handles both ETH and ERC20 token transfers
- Supports custom router implementations

## Keeper Bot Latency Considerations

### Why 15-Second Latency Buffer?

In real-world scenarios, keeper bots need time to:

- **Monitor blockchain** for new blocks and events
- **Detect executable orders** by querying contract state
- **Submit transactions** with appropriate gas prices
- **Wait for confirmations** (typically 1-3 blocks)
- **Handle network congestion** and gas price fluctuations

### Latency Buffer Calculation

```solidity
// For each order, the contract reserves time for keeper delays
uint256 latencyBuffer = 15 * chunks;
uint256 adjustedTimeWindow = timeWindow - latencyBuffer;
uint256 chunkInterval = adjustedTimeWindow / chunks;
```

### Example: 1-Hour Order with 4 Chunks

- **Original Time Window**: 3600 seconds (1 hour)
- **Latency Buffer**: 15 × 4 = 60 seconds
- **Adjusted Window**: 3600 - 60 = 3540 seconds
- **Chunk Interval**: 3540 ÷ 4 = 885 seconds (14:45 minutes)

### Dynamic Timing Adjustment

After each execution, the contract recalculates timing:

```solidity
uint256 remainingTime = endTime - currentTime;
uint256 latencyBuffer = 15 * remainingChunks;
uint256 adjustedTime = remainingTime > latencyBuffer ?
    remainingTime - latencyBuffer : 0;
uint256 newInterval = adjustedTime / remainingChunks;
```

This ensures orders complete within the specified time window even with keeper delays.

## Differences from DCA

While similar in structure to the DCA contract, TWAP has key differences:

- **Time-based execution** vs. interval-based execution
- **Dynamic timing** calculation for remaining chunks
- **Fixed time window** vs. open-ended execution
- **Chunk-based** vs. installment-based terminology
- **Completion tracking** with automatic order deactivation

## License

MIT License - see LICENSE file for details.
