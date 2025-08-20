# DCA Keeper Backend

A Node.js TypeScript service that automates the execution of Dollar Cost Averaging (DCA) orders by monitoring blockchain events and executing scheduled transactions.

## Features

- ✅ Express.js server with TypeScript
- ✅ EventListener service using Viem for blockchain event monitoring
- ✅ DCA contract event parsing and processing
- ✅ Health check and service management endpoints
- ✅ Graceful shutdown handling
- 🔄 Ready for database integration and scheduling

## Setup

### Prerequisites
- Node.js (v18 or higher)
- npm

### Installation

1. Install dependencies:
```bash
npm install
```

2. Create environment file:
```bash
cp .env.example .env
```

3. Configure your environment variables:
```bash
# .env
PORT=3001
RPC_URL=https://arb-sepolia.g.alchemy.com/v2/your-api-key
DCA_CONTRACT_ADDRESS=0xYourDeployedDCAContractAddress
```

4. Build the project:
```bash
npm run build
```

### Development

Run in development mode with hot reload:
```bash
npm run dev
```

Run in watch mode:
```bash
npm run watch
```

### Production

Build and start:
```bash
npm run build
npm start
```

## API Endpoints

### Service Management
- `GET /` - Service information
- `GET /health` - Health check with EventListener status

### EventListener Control
- `POST /start-listener` - Start watching for DCA events
- `POST /stop-listener` - Stop watching for DCA events

## EventListener Service

The EventListener monitors the DCA contract for `DCAOrderCreated` events and processes them for automation. See `src/services/README.md` for detailed documentation.

### Key Features:
- Connects to Arbitrum Sepolia blockchain
- Watches DCA contract events using Viem
- Parses event data into structured format
- Handles errors and reconnections gracefully

## Testing

Run basic tests:
```bash
# Test EventListener functionality
npx ts-node src/test/EventListener.test.ts

# Test server startup
npm run dev
```

## Dependencies

- **express**: Web framework for Node.js
- **viem**: TypeScript interface for Ethereum
- **node-cron**: Task scheduler for Node.js
- **typescript**: TypeScript compiler and tooling

## Project Structure

```
src/
├── config/           # Configuration management
│   └── blockchain.ts # Blockchain connection config
├── services/         # Core services
│   ├── EventListener.ts # DCA event monitoring
│   └── README.md     # Service documentation
├── test/            # Test files
│   ├── EventListener.test.ts
│   └── integration.test.ts
└── index.ts         # Main server entry point
```

## Next Steps

This implementation provides the foundation for:
- Database integration for storing DCA orders
- Scheduler service for timing-based execution
- Transaction execution service
- Complete DCA automation workflow