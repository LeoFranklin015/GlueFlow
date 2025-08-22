# DCA & TWAP Keeper Backend

A comprehensive backend service for managing DCA (Dollar Cost Averaging), Limit Orders, and TWAP (Time-Weighted Average Price) orders on HyperEVM blockchain.

## 🚀 Features

### **DCA (Dollar Cost Averaging)**

- Automated installment scheduling and execution
- Configurable intervals and amounts
- Concurrent order processing
- Retry mechanism with exponential backoff
- Database persistence and tracking

### **Limit Orders**

- Event-driven order detection
- Database storage and retrieval
- User-specific order management
- Order status tracking

### **TWAP (Time-Weighted Average Price)**

- Chunk-based execution scheduling
- Time-window management
- Parallel chunk processing
- Contract state synchronization

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   EventListener │    │     Scheduler   │    │ ExecutionService│
│                 │    │                 │    │                 │
│ • DCA Events   │───▶│ • DCA Jobs     │───▶│ • DCA Execution│
│ • Limit Events │    │ • TWAP Jobs    │    │ • TWAP Execution│
│ • TWAP Events  │    │ • Job Queuing  │    │ • Transaction   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ DatabaseService │    │ DCAIntegration  │    │   Blockchain    │
│                 │    │     Service     │    │                 │
│ • DCA Orders   │    │ • Order Flow    │    │ • Contract      │
│ • TWAP Orders  │    │ • Event Handling│    │   Interaction  │
│ • Executions   │    │ • Concurrency   │    │ • Transaction   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 📋 Prerequisites

- Node.js 18+
- MongoDB
- HyperEVM RPC access
- Private key for keeper wallet

## 🔧 Environment Variables

```bash
# Blockchain Configuration
RPC_URL=https://rpc.hyperevm.com
HYPEREVM_RPC_URL=https://rpc.hyperevm.com
HYPEREVM_MAINNET_PRIVATE_KEY=your_private_key_here

# Contract Addresses
DCA_CONTRACT_ADDRESS=0x...
LIMIT_ORDER_CONTRACT_ADDRESS=0x...
TWAP_CONTRACT_ADDRESS=0x...

# Database
MONGODB_URI=mongodb://localhost:27017/dca-keeper

# Server
PORT=3001
```

## 🚀 Installation & Setup

1. **Clone and Install Dependencies**

```bash
cd backend
npm install
```

2. **Set Environment Variables**

```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Start the Service**

```bash
npm start
# or
npm run dev
```

## 📡 API Endpoints

### **Health & Status**

- `GET /health` - Service health check
- `GET /` - Service information and available endpoints

### **Automation Control**

- `POST /automation/start` - Start DCA & TWAP automation
- `POST /automation/stop` - Stop automation
- `GET /automation/stats` - Automation statistics
- `GET /automation/jobs` - Active scheduled jobs
- `DELETE /automation/cancel/:orderId` - Cancel specific order

### **DCA Orders**

- `GET /api/orders/:userAddress` - Get user's DCA orders
- `GET /api/orders/:orderId/executions` - Get order executions
- `GET /api/orders/:orderId/installments` - Get order installments
- `GET /api/executions/:userAddress` - Get user's executions

### **Limit Orders**

- `GET /api/limit-orders` - Get all limit orders
- `GET /api/limit-orders/:userAddress` - Get user's limit orders
- `GET /api/limit-orders/:orderId` - Get specific limit order
- `GET /api/limit-orders/stats` - Limit order statistics

### **TWAP Orders**

- `GET /api/twap-orders` - Get all TWAP orders
- `GET /api/twap-orders/:userAddress` - Get user's TWAP orders
- `GET /api/twap-orders/:orderId` - Get specific TWAP order
- `GET /api/twap-orders/stats` - TWAP order statistics

### **Debug & Testing**

- `GET /debug/order/:orderId` - Debug order contract state
- `POST /test/concurrent-orders` - Test concurrent processing

## 🔄 Order Flow

### **DCA Order Processing**

1. **Event Detection**: `EventListener` detects `DCAOrderCreated` event
2. **Order Parsing**: Event data is parsed and validated
3. **Database Storage**: Order is saved to MongoDB
4. **Job Scheduling**: All installments are scheduled using `Scheduler`
5. **Execution**: `ExecutionService` executes installments at scheduled times
6. **Status Updates**: Database is updated with execution results

### **TWAP Order Processing**

1. **Event Detection**: `EventListener` detects `TWAPOrderCreated` event
2. **Order Parsing**: Event data is parsed and contract state is read
3. **Database Storage**: Order is saved to MongoDB with chunk information
4. **Chunk Scheduling**: All chunks are scheduled using `Scheduler`
5. **Execution**: `ExecutionService` executes chunks at scheduled times
6. **Status Updates**: Database is updated with execution results

## ⚡ Performance Features

### **Concurrent Processing**

- Multiple orders processed simultaneously
- Non-blocking job scheduling
- Parallel execution of installments/chunks
- Optimized database operations

### **Smart Scheduling**

- Immediate execution for overdue jobs
- setTimeout for short delays (< 1 minute)
- Cron scheduling for longer delays
- Automatic retry with exponential backoff

### **Resource Management**

- Transaction queuing to prevent conflicts
- Memory-efficient job tracking
- Graceful shutdown handling
- Health monitoring and statistics

## 🗄️ Database Models

### **DCAOrder**

- Order details and configuration
- Installment tracking
- Execution history
- Status management

### **TWAPOrder**

- Order details and time windows
- Chunk tracking
- Execution scheduling
- Status management

### **DCAExecution**

- Individual installment execution records
- Transaction hashes
- Gas usage tracking
- Error handling

## 🧪 Testing

```bash
# Run all tests
npm test

# Run specific test suites
npm run test:dca
npm run test:twap
npm run test:scheduler

# Test concurrent processing
curl -X POST http://localhost:3001/test/concurrent-orders
```

## 📊 Monitoring

### **Health Check**

```bash
curl http://localhost:3001/health
```

### **Statistics**

```bash
curl http://localhost:3001/automation/stats
```

### **Active Jobs**

```bash
curl http://localhost:3001/automation/jobs
```

## 🚨 Error Handling

- **Timing Errors**: Automatic rescheduling with buffer
- **Transaction Failures**: Exponential backoff retry
- **Contract Errors**: Graceful degradation
- **Database Errors**: Retry with logging
- **Network Issues**: Automatic reconnection

## 🔒 Security

- Private key management via environment variables
- Transaction nonce handling
- Input validation and sanitization
- Rate limiting on API endpoints
- Error message sanitization

## 🚀 Deployment

### **Docker**

```bash
docker build -t dca-keeper-backend .
docker run -p 3001:3001 dca-keeper-backend
```

### **PM2**

```bash
pm2 start ecosystem.config.js
pm2 start dca-keeper-backend
```

### **Systemd**

```bash
sudo systemctl enable dca-keeper-backend
sudo systemctl start dca-keeper-backend
```

## 📝 Logging

The service provides comprehensive logging:

- **Event Detection**: Order creation events
- **Job Scheduling**: Installation/chunk scheduling
- **Execution**: Transaction execution details
- **Errors**: Detailed error logging with context
- **Performance**: Timing and resource usage metrics

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:

- Create an issue in the repository
- Check the logs for detailed error information
- Verify environment variable configuration
- Ensure contract addresses are correct

## 🔮 Future Enhancements

- [ ] Advanced order types
- [ ] Multi-chain support
- [ ] WebSocket real-time updates
- [ ] Advanced analytics dashboard
- [ ] Mobile app integration
- [ ] Automated testing suite
- [ ] Performance optimization
- [ ] Advanced error recovery
