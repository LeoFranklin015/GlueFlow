import express from 'express';
import { Request, Response } from 'express';
import { EventListener } from './services/EventListener';
import { Scheduler, ScheduledDCAJob } from './services/Scheduler';
import { DCAIntegrationService } from './services/DCAIntegrationService';
import { ExecutionService } from './services/ExecutionService';
import { getBlockchainConfig } from './config/blockchain';

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize services
let eventListener: EventListener | null = null;
let scheduler: Scheduler | null = null;
let dcaIntegrationService: DCAIntegrationService | null = null;
let executionService: ExecutionService | null = null;

// Middleware
app.use(express.json());

// Health check endpoint
app.get('/health', (_req: Request, res: Response) => {
  const integrationStats = dcaIntegrationService?.getIntegrationStats() || {
    eventListener: {
      isWatching: false,
      contractAddress: 'not set'
    },
    scheduler: {
      totalJobs: 0,
      activeJobs: 0,
      inactiveJobs: 0,
      uniqueOrders: 0
    }
  };

  const executionStats = executionService?.getStatus() || {
    initialized: false,
    ready: false
  };

  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'dca-keeper-backend',
    version: '1.0.0',
    integration: {
      initialized: dcaIntegrationService !== null,
      ...integrationStats
    },
    execution: executionStats
  });
});

// Basic info endpoint
app.get('/', (_req: Request, res: Response) => {
  res.json({
    message: 'DCA Keeper Backend Service',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      'start-automation': '/automation/start',
      'stop-automation': '/automation/stop',
      'automation-stats': '/automation/stats',
      'automation-jobs': '/automation/jobs',
      'cancel-order': '/automation/cancel/:orderId'
    }
  });
});

// Start DCA automation endpoint
app.post('/automation/start', async (_req: Request, res: Response): Promise<void> => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: 'DCA Integration Service not initialized',
        status: 'not_initialized'
      });
      return;
    }
    
    const stats = dcaIntegrationService.getIntegrationStats();
    if (stats.eventListener.isWatching) {
      res.status(400).json({
        error: 'DCA automation is already running',
        status: 'already_running'
      });
      return;
    }
    
    await dcaIntegrationService.startAutomation();
    
    res.json({
      message: 'DCA automation started successfully',
      status: 'started',
      contractAddress: stats.eventListener.contractAddress
    });
  } catch (error) {
    console.error('Failed to start DCA automation:', error);
    res.status(500).json({
      error: 'Failed to start DCA automation',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Stop DCA automation endpoint
app.post('/automation/stop', (_req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: 'DCA Integration Service not initialized',
        status: 'not_initialized'
      });
      return;
    }
    
    const stats = dcaIntegrationService.getIntegrationStats();
    if (!stats.eventListener.isWatching) {
      res.status(400).json({
        error: 'DCA automation is not running',
        status: 'not_running'
      });
      return;
    }
    
    dcaIntegrationService.stopAutomation();
    
    res.json({
      message: 'DCA automation stopped successfully',
      status: 'stopped'
    });
  } catch (error) {
    console.error('Failed to stop DCA automation:', error);
    res.status(500).json({
      error: 'Failed to stop DCA automation',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// DCA automation endpoints
app.get('/automation/stats', (_req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: 'DCA Integration Service not initialized',
        status: 'not_initialized'
      });
      return;
    }

    const stats = dcaIntegrationService.getIntegrationStats();
    res.json({
      message: 'DCA automation statistics',
      stats
    });
  } catch (error) {
    console.error('Failed to get automation stats:', error);
    res.status(500).json({
      error: 'Failed to get automation stats',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.get('/automation/jobs', (_req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: 'DCA Integration Service not initialized',
        status: 'not_initialized'
      });
      return;
    }

    const activeJobs = dcaIntegrationService.getActiveJobs();
    res.json({
      message: 'Active DCA jobs',
      jobs: activeJobs,
      count: activeJobs.length
    });
  } catch (error) {
    console.error('Failed to get active jobs:', error);
    res.status(500).json({
      error: 'Failed to get active jobs',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

app.delete('/automation/cancel/:orderId', (req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: 'DCA Integration Service not initialized',
        status: 'not_initialized'
      });
      return;
    }

    const { orderId } = req.params;
    const cancelledCount = dcaIntegrationService.cancelDCAOrder(orderId);
    
    res.json({
      message: `Cancelled DCA order ${orderId}`,
      orderId,
      cancelledJobs: cancelledCount
    });
  } catch (error) {
    console.error('Failed to cancel DCA order:', error);
    res.status(500).json({
      error: 'Failed to cancel DCA order',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Execution callback function that delegates to ExecutionService
async function executeDCAJob(job: ScheduledDCAJob): Promise<void> {
  if (!executionService) {
    console.error('❌ ExecutionService not initialized');
    throw new Error('ExecutionService not initialized');
  }
  
  await executionService.executeDCAOrder(job);
}

// Initialize services on startup
async function initializeServices() {
  try {
    const config = getBlockchainConfig();
    console.log('🔧 Initializing services...');
    console.log('📡 RPC URL:', config.rpcUrl);
    console.log('📋 DCA Contract:', config.dcaContractAddress);
    
    // Initialize ExecutionService
    executionService = new ExecutionService();
    console.log('✅ ExecutionService initialized');
    
    // Initialize Scheduler
    scheduler = new Scheduler(executeDCAJob);
    console.log('✅ Scheduler initialized');
    
    if (config.dcaContractAddress === '0x0000000000000000000000000000000000000000') {
      console.log('⚠️  Warning: DCA contract address not set. Please set DCA_CONTRACT_ADDRESS environment variable.');
      console.log('💡 DCA automation will be available but not started automatically.');
      
      // Initialize with placeholder address for API availability
      eventListener = new EventListener(config.rpcUrl, config.dcaContractAddress);
      dcaIntegrationService = new DCAIntegrationService(eventListener, scheduler);
      console.log('✅ DCA Integration Service initialized (contract address not set)');
    } else {
      // Initialize EventListener
      eventListener = new EventListener(config.rpcUrl, config.dcaContractAddress);
      console.log('✅ EventListener initialized');
      
      // Initialize DCA Integration Service
      dcaIntegrationService = new DCAIntegrationService(eventListener, scheduler);
      console.log('✅ DCA Integration Service initialized');
      
      // Start the complete automation system
      await dcaIntegrationService.startAutomation();
      console.log('✅ DCA automation system started');
    }
  } catch (error) {
    console.error('❌ Failed to initialize services:', error);
    console.log('🔄 Services will be available via API endpoints');
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (dcaIntegrationService) {
    dcaIntegrationService.stopAutomation();
  }
  if (executionService) {
    executionService.cleanup();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (dcaIntegrationService) {
    dcaIntegrationService.stopAutomation();
  }
  if (executionService) {
    executionService.cleanup();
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