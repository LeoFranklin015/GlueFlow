# EventListener Service

The EventListener service monitors the DCA contract for `DCAOrderCreated` events using Viem watchers and processes them for the keeper system.

## Features

- ✅ Connects to Arbitrum Sepolia blockchain via RPC
- ✅ Watches for DCAOrderCreated events from the DCA contract
- ✅ Parses event data and extracts DCA order parameters
- ✅ Provides start/stop functionality for event watching
- ✅ Handles errors gracefully with logging
- ✅ Integrates with Express server via API endpoints

## Usage

### Basic Usage

```typescript
import { EventListener } from './services/EventListener';

const eventListener = new EventListener(
  'https://arb-sepolia.g.alchemy.com/v2/your-api-key',
  '0xYourDCAContractAddress'
);

// Start watching for events
await eventListener.startWatching();

// Check if watching
console.log(eventListener.isCurrentlyWatching()); // true

// Stop watching
eventListener.stopWatching();
```

### API Endpoints

The EventListener is integrated with the Express server and provides these endpoints:

- `GET /health` - Check service status including EventListener state
- `POST /start-listener` - Start watching for DCA events
- `POST /stop-listener` - Stop watching for DCA events

### Configuration

Set these environment variables:

```bash
# Required: RPC endpoint for blockchain connection
RPC_URL=https://arb-sepolia.g.alchemy.com/v2/your-api-key

# Required: DCA contract address to watch
DCA_CONTRACT_ADDRESS=0xYourDeployedDCAContractAddress

# Optional: Server port
PORT=3001
```

## Event Structure

The EventListener processes `DCAOrderCreated` events with this structure:

```solidity
event DCAOrderCreated(
    uint256 indexed orderId,
    address indexed user,
    address inputToken,
    address outputToken,
    uint256 totalAmount,
    uint256 installments,
    uint256 intervalSeconds
);
```

## Parsed Output

Events are parsed into this internal format:

```typescript
interface ParsedDCAOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerInstallment: string;
  installmentsLeft: number;
  intervalSeconds: number;
  nextExecutionTime: Date;
  status: 'active';
  createdAt: Date;
}
```

## Error Handling

- Connection errors are logged and watching stops
- Event parsing errors are logged but don't stop the watcher
- Invalid contract addresses are handled gracefully
- Network issues trigger automatic reconnection attempts

## Testing

Run the basic test:

```bash
npx ts-node src/test/EventListener.test.ts
```

## Next Steps

This EventListener is ready for integration with:
- Database storage (Task 4)
- Scheduler service (Task 3)
- Transaction execution (Task 5)

The parsed DCA orders will be stored in the database and scheduled for execution in future tasks.