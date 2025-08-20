# DCA Keeper Backend

A Node.js TypeScript service that automates the execution of Dollar Cost Averaging (DCA) orders by monitoring blockchain events and executing scheduled transactions.

## Setup

### Prerequisites
- Node.js (v18 or higher)
- npm

### Installation

1. Install dependencies:
```bash
npm install
```

2. Build the project:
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

- `GET /` - Service information
- `GET /health` - Health check endpoint

## Dependencies

- **express**: Web framework for Node.js
- **viem**: TypeScript interface for Ethereum
- **node-cron**: Task scheduler for Node.js
- **typescript**: TypeScript compiler and tooling

## Project Structure

```
src/
├── index.ts          # Main server entry point
└── ...               # Additional modules (to be implemented)
```