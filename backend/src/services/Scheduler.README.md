# Scheduler Service

The Scheduler service manages the timing and execution of DCA (Dollar Cost Averaging) installments using node-cron for precise scheduling.

## Features

- ✅ Schedule individual DCA executions with precise timing
- ✅ Schedule multiple installments for complete DCA orders
- ✅ Cancel individual jobs or all jobs for a specific order
- ✅ Update job schedules dynamically
- ✅ Track job statistics and status
- ✅ Graceful shutdown with cleanup
- ✅ Comprehensive error handling and logging

## Core Functionality

### Scheduling DCA Executions

```typescript
import { Scheduler } from './services/Scheduler';

const scheduler = new Scheduler(executionCallback);

// Schedule a single DCA execution
const jobId = scheduler.scheduleDCAExecution(
  'order_123',           // Order ID
  '0xUserAddress',       // User address
  '0xUSDC',             // Input token
  '0xWETH',             // Output token
  '1000000',            // Amount per installment (1 USDC with 6 decimals)
  1,                    // Installment number
  5,                    // Total installments
  new Date('2025-08-20T15:30:00Z') // Execution time
);

// Schedule all installments for a DCA order
const jobIds = scheduler.scheduleMultipleDCAInstallments(
  'order_456',           // Order ID
  '0xUserAddress',       // User address
  '0xUSDC',             // Input token
  '0xWETH',             // Output token
  '2000000',            // Amount per installment (2 USDC)
  3,                    // Total installments
  3600,                 // Interval in seconds (1 hour)
  new Date('2025-08-20T16:00:00Z') // First execution time
);
```

### Job Management

```typescript
// Cancel a specific job
scheduler.cancelJob('dca_order_123_1');

// Cancel all jobs for an order
scheduler.cancelOrderJobs('order_123');

// Update a job's schedule
scheduler.updateJobSchedule('dca_order_123_2', new Date('2025-08-20T17:00:00Z'));

// Get active jobs
const activeJobs = scheduler.getActiveJobs();

// Get jobs for a specific order
const orderJobs = scheduler.getOrderJobs('order_123');

// Get scheduler statistics
const stats = scheduler.getStats();
```

## Data Structures

### ScheduledDCAJob Interface

```typescript
interface ScheduledDCAJob {
  jobId: string;                    // Unique job identifier
  orderId: string;                  // DCA order ID
  userAddress: string;              // User's wallet address
  inputToken: string;               // Token to swap from
  outputToken: string;              // Token to swap to
  amountPerInstallment: string;     // Amount to swap (in token units)
  installmentNumber: number;        // Current installment (1-based)
  totalInstallments: number;        // Total number of installments
  nextExecutionTime: Date;          // When this job should execute
  cronExpression: string;           // Cron expression for scheduling
  isActive: boolean;                // Whether the job is active
  createdAt: Date;                  // When the job was created
}
```

### Execution Callback

```typescript
type ExecutionCallback = (job: ScheduledDCAJob) => Promise<void>;

// Example execution callback
async function executeDCAJob(job: ScheduledDCAJob): Promise<void> {
  console.log(`Executing DCA job: ${job.jobId}`);
  
  // Your execution logic here:
  // 1. Validate the order is still active
  // 2. Execute the swap transaction
  // 3. Update order status
  // 4. Handle errors and retries
  
  console.log(`Completed DCA job: ${job.jobId}`);
}
```

## API Integration

The Scheduler integrates with the Express server providing these endpoints:

- `GET /scheduler/stats` - Get scheduler statistics
- `GET /scheduler/jobs` - Get all active scheduled jobs
- `DELETE /scheduler/cancel/:orderId` - Cancel all jobs for an order

### Example API Responses

```json
// GET /scheduler/stats
{
  "message": "Scheduler statistics",
  "stats": {
    "totalJobs": 15,
    "activeJobs": 12,
    "inactiveJobs": 3,
    "uniqueOrders": 5
  }
}

// GET /scheduler/jobs
{
  "message": "Active scheduled jobs",
  "jobs": [
    {
      "jobId": "dca_order_123_1",
      "orderId": "order_123",
      "userAddress": "0x...",
      "inputToken": "0xUSDC",
      "outputToken": "0xWETH",
      "amountPerInstallment": "1000000",
      "installmentNumber": 1,
      "totalInstallments": 5,
      "nextExecutionTime": "2025-08-20T15:30:00.000Z",
      "cronExpression": "30 15 20 8 *",
      "isActive": true,
      "createdAt": "2025-08-20T14:00:00.000Z"
    }
  ],
  "count": 1
}
```

## Cron Expression Generation

The Scheduler automatically converts execution times to cron expressions:

```typescript
// Date: 2025-08-20T15:30:00Z
// Cron: "30 15 20 8 *" (minute hour day month dayOfWeek)
```

## Error Handling

- **Job Execution Errors**: Jobs are marked inactive and removed from scheduling
- **Scheduling Errors**: Detailed error logging with job context
- **Cancellation Errors**: Graceful handling of non-existent jobs
- **Shutdown Errors**: Safe cleanup of all scheduled jobs

## Testing

Run the Scheduler tests:

```bash
npx ts-node src/test/Scheduler.test.ts
```

The test suite covers:
- Job scheduling and cancellation
- Multiple installment scheduling
- Statistics and job retrieval
- Cron expression generation
- Error handling scenarios

## Integration with EventListener

The Scheduler is designed to work seamlessly with the EventListener:

1. EventListener detects `DCAOrderCreated` events
2. EventListener passes order data to Scheduler
3. Scheduler creates jobs for all installments
4. Jobs execute at scheduled times
5. Execution callback handles the actual swap

## Performance Considerations

- **Memory Usage**: Jobs are stored in memory for fast access
- **Cleanup**: Completed jobs are automatically removed
- **Scalability**: Designed for hundreds of concurrent DCA orders
- **Precision**: Uses UTC timestamps for consistent scheduling

## Next Steps

The Scheduler is ready for integration with:
- Database persistence for job recovery
- Transaction execution service
- Retry mechanisms for failed executions
- Advanced scheduling strategies

This service provides the foundation for reliable, automated DCA execution timing.