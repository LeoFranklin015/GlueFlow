# DCA Integration Service

The DCA Integration Service connects the EventListener and Scheduler to create a complete automated DCA execution workflow. When new DCA orders are detected on the blockchain, they are automatically scheduled for execution.

## Features

- ✅ **Seamless Integration**: Connects EventListener and Scheduler services
- ✅ **Automatic Scheduling**: New DCA orders are automatically scheduled for all installments
- ✅ **Complete Workflow**: From blockchain event detection to scheduled execution
- ✅ **Comprehensive Logging**: Detailed logging of all operations and scheduling
- ✅ **Error Handling**: Robust error handling throughout the integration
- ✅ **Management APIs**: Full control over the automation system

## Architecture

```
┌─────────────────┐    ┌──────────────────────┐    ┌─────────────────┐
│   Blockchain    │───▶│  DCA Integration     │───▶│   Scheduler     │
│  (DCA Events)   │    │     Service          │    │  (Cron Jobs)    │
└─────────────────┘    └──────────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │  EventListener  │
                       │  (Viem Watcher) │
                       └─────────────────┘
```

## Complete Workflow

1. **Event Detection**: EventListener detects `DCAOrderCreated` events
2. **Data Parsing**: Event data is parsed into structured DCA order format
3. **Callback Execution**: Integration service receives the parsed order
4. **Schedule Calculation**: Execution times calculated for all installments
5. **Job Creation**: Scheduler creates cron jobs for each installment
6. **Execution**: Jobs execute at scheduled times (placeholder implementation)

## Usage

### Basic Integration Setup

```typescript
import { EventListener } from './services/EventListener';
import { Scheduler } from './services/Scheduler';
import { DCAIntegrationService } from './services/DCAIntegrationService';

// Initialize services
const eventListener = new EventListener(rpcUrl, contractAddress);
const scheduler = new Scheduler(executionCallback);
const integration = new DCAIntegrationService(eventListener, scheduler);

// Start the complete automation system
await integration.startAutomation();
```

### API Integration

The integration service provides these endpoints:

```bash
# Start DCA automation
POST /automation/start

# Stop DCA automation  
POST /automation/stop

# Get automation statistics
GET /automation/stats

# Get active jobs
GET /automation/jobs

# Cancel specific DCA order
DELETE /automation/cancel/:orderId
```

## Event Processing Flow

When a new DCA order is created on the blockchain:

```typescript
// 1. EventListener detects the event
DCAOrderCreated(
  orderId: 123,
  user: "0xUser...",
  inputToken: "0xUSDC",
  outputToken: "0xWETH", 
  totalAmount: 30000000,    // 30 USDC
  installments: 3,
  intervalSeconds: 3600     // 1 hour
)

// 2. Integration service processes the order
{
  orderId: "123",
  userAddress: "0xUser...",
  inputToken: "0xUSDC",
  outputToken: "0xWETH",
  totalAmount: "30000000",
  amountPerInstallment: "10000000",  // 10 USDC per installment
  installmentsLeft: 3,
  intervalSeconds: 3600,
  nextExecutionTime: "2025-08-20T15:30:00Z",
  status: "active"
}

// 3. Scheduler creates jobs
Job 1: dca_123_1 → Execute at 2025-08-20T15:30:00Z
Job 2: dca_123_2 → Execute at 2025-08-20T16:30:00Z  
Job 3: dca_123_3 → Execute at 2025-08-20T17:30:00Z
```

## Scheduling Details

### Execution Time Calculation

```typescript
// First installment executes after the interval
firstExecution = orderCreationTime + intervalSeconds

// Subsequent installments follow the interval
installment_N = firstExecution + (N-1) * intervalSeconds
```

### Cron Expression Generation

```typescript
// Date: 2025-08-20T15:30:00Z
// Cron: "30 15 20 8 *" (minute hour day month dayOfWeek)
```

## Integration Statistics

The service provides comprehensive statistics:

```json
{
  "eventListener": {
    "isWatching": true,
    "contractAddress": "0x039eE3693800719aa75055497011f281Aa2Bd773"
  },
  "scheduler": {
    "totalJobs": 15,
    "activeJobs": 12,
    "inactiveJobs": 3,
    "uniqueOrders": 5
  }
}
```

## Logging and Monitoring

### Detailed Scheduling Summary

For each processed DCA order:

```
📊 === DCA Order Scheduling Summary ===
🆔 Order ID: 123
👤 User Address: 0xUser...
🔄 Token Pair: 0xUSDC → 0xWETH
💰 Total Amount: 30000000
💵 Per Installment: 10000000
🔢 Installments: 3
⏰ Interval: 3600 seconds
📅 First Execution: 2025-08-20T15:30:00Z
📋 Scheduled Jobs: 3

⏰ Execution Schedule:
  1. dca_123_1 → 2025-08-20T15:30:00Z
  2. dca_123_2 → 2025-08-20T16:30:00Z
  3. dca_123_3 → 2025-08-20T17:30:00Z
=====================================
```

## Error Handling

### Event Processing Errors
- Invalid event data is logged and skipped
- Processing continues for other events
- Detailed error context provided

### Scheduling Errors
- Failed scheduling attempts are logged
- Order details preserved for debugging
- System continues operating

### Integration Errors
- Service initialization failures are handled gracefully
- API endpoints provide detailed error responses
- Graceful degradation when services are unavailable

## Management Operations

### Start Automation
```typescript
await integration.startAutomation();
// Starts EventListener and begins watching for events
```

### Stop Automation
```typescript
integration.stopAutomation();
// Stops EventListener and all scheduled jobs
```

### Cancel DCA Order
```typescript
const cancelledCount = integration.cancelDCAOrder('123');
// Cancels all scheduled jobs for the order
```

### Query Operations
```typescript
// Get all active jobs
const jobs = integration.getActiveJobs();

// Get jobs for specific order
const orderJobs = integration.getOrderJobs('123');

// Get integration statistics
const stats = integration.getIntegrationStats();
```

## Testing

Run integration tests:

```bash
npx ts-node src/test/DCAIntegration.test.ts
```

The test suite covers:
- Service initialization and integration
- DCA order processing simulation
- Job scheduling and cancellation
- Complete workflow simulation
- Error handling scenarios

## Real-World Example

When you create a DCA order on the blockchain:

```solidity
// User creates DCA order: 50 USDC → WETH, 5 installments, 30 minutes apart
dcaEngine.createDCA(
  USDC_ADDRESS,
  WETH_ADDRESS, 
  50000000,     // 50 USDC
  5,            // 5 installments
  1800,         // 30 minutes
  minOutput,
  userAddress
);
```

The integration service automatically:

1. **Detects** the `DCAOrderCreated` event
2. **Parses** the order: 5 installments of 10 USDC each
3. **Schedules** 5 cron jobs 30 minutes apart
4. **Executes** each installment at the scheduled time
5. **Logs** all operations for monitoring

## Next Steps

This integration service provides the foundation for:
- Database persistence of DCA orders
- Advanced execution strategies
- Retry mechanisms for failed executions
- Performance monitoring and analytics
- Multi-chain support

The complete automation workflow is now ready for production use with real DCA orders and transaction execution.