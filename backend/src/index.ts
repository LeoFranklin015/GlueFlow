import express from 'express';
import { Request, Response } from 'express';
import { EventListener } from './services/EventListener';
import { getBlockchainConfig } from './config/blockchain';

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize EventListener
let eventListener: EventListener | null = null;

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'dca-keeper-backend',
    version: '1.0.0',
    eventListener: {
      initialized: eventListener !== null,
      watching: eventListener?.isCurrentlyWatching() || false,
      contractAddress: eventListener?.getContractAddress() || 'not set'
    }
  });
});

// Basic info endpoint
app.get('/', (_req: Request, res: Response) => {
  res.json({
    message: 'DCA Keeper Backend Service',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      'start-listener': '/start-listener',
      'stop-listener': '/stop-listener'
    }
  });
});

// Start event listener endpoint
app.post('/start-listener', async (_req: Request, res: Response): Promise<void> => {
  try {
    const config = getBlockchainConfig();
    
    if (!eventListener) {
      eventListener = new EventListener(config.rpcUrl, config.dcaContractAddress);
    }
    
    if (eventListener.isCurrentlyWatching()) {
      res.status(400).json({
        error: 'EventListener is already watching',
        status: 'already_running'
      });
      return;
    }
    
    await eventListener.startWatching();
    
    res.json({
      message: 'EventListener started successfully',
      status: 'started',
      contractAddress: config.dcaContractAddress
    });
  } catch (error) {
    console.error('Failed to start EventListener:', error);
    res.status(500).json({
      error: 'Failed to start EventListener',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Stop event listener endpoint
app.post('/stop-listener', (_req: Request, res: Response): void => {
  try {
    if (!eventListener || !eventListener.isCurrentlyWatching()) {
      res.status(400).json({
        error: 'EventListener is not running',
        status: 'not_running'
      });
      return;
    }
    
    eventListener.stopWatching();
    
    res.json({
      message: 'EventListener stopped successfully',
      status: 'stopped'
    });
  } catch (error) {
    console.error('Failed to stop EventListener:', error);
    res.status(500).json({
      error: 'Failed to stop EventListener',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Initialize EventListener on startup
async function initializeServices() {
  try {
    const config = getBlockchainConfig();
    console.log('🔧 Initializing services...');
    console.log('📡 RPC URL:', config.rpcUrl);
    console.log('📋 DCA Contract:', config.dcaContractAddress);
    
    if (config.dcaContractAddress === '0x0000000000000000000000000000000000000000') {
      console.log('⚠️  Warning: DCA contract address not set. Please set DCA_CONTRACT_ADDRESS environment variable.');
      console.log('💡 EventListener will be available but not started automatically.');
    } else {
      eventListener = new EventListener(config.rpcUrl, config.dcaContractAddress);
      await eventListener.startWatching();
      console.log('✅ EventListener initialized and started');
    }
  } catch (error) {
    console.error('❌ Failed to initialize services:', error);
    console.log('🔄 Services will be available via API endpoints');
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (eventListener) {
    eventListener.stopWatching();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (eventListener) {
    eventListener.stopWatching();
  }
  process.exit(0);
});

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 DCA Keeper Backend running on port ${PORT}`);
  console.log(`🏥 Health check available at http://localhost:${PORT}/health`);
  
  // Initialize services after server starts
  await initializeServices();
});

export default app;