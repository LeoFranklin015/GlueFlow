import express from "express";
import cors from "cors";
import { Request, Response } from "express";
import { EventListener } from "./services/EventListener";
import { Scheduler, ScheduledDCAJob } from "./services/Scheduler";
import { DCAIntegrationService } from "./services/DCAIntegrationService";
import { ExecutionService } from "./services/ExecutionService";
import { DatabaseService } from "./services/DatabaseService";
import { DatabaseConnection } from "./config/database";
import { getBlockchainConfig } from "./config/blockchain";
import { executeLimitOrders } from "./execute-realprice-limitorder";

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize services
let eventListener: EventListener | null = null;
let scheduler: Scheduler | null = null;
let dcaIntegrationService: DCAIntegrationService | null = null;
let executionService: ExecutionService | null = null;
let dbService: DatabaseService | null = null;
let dbConnection: DatabaseConnection | null = null;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (_req: Request, res: Response) => {
  const integrationStats = dcaIntegrationService?.getIntegrationStats() || {
    eventListener: {
      isWatching: false,
      contractAddress: "not set",
    },
    scheduler: {
      totalJobs: 0,
      activeJobs: 0,
      inactiveJobs: 0,
      uniqueOrders: 0,
    },
  };

  // Get contract addresses for health check
  const contractAddresses = eventListener?.getContractAddresses() || {
    dca: "not set",
    limitOrder: "not set",
    twap: "not set",
  };

  // Get execution service stats
  const executionStats = executionService?.getStats() || {
    isInitialized: false,
    transactionQueueLength: 0,
    isProcessingQueue: false,
  };

  const databaseStats = dbConnection?.getConnectionInfo() || {
    isConnected: false,
    readyState: 0,
  };

  res.status(200).json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "dca-keeper-backend",
    version: "1.0.0",
    integration: {
      initialized: dcaIntegrationService !== null,
      ...integrationStats,
      contracts: contractAddresses,
    },
    execution: executionStats,
    database: databaseStats,
  });
});

// Basic info endpoint
app.get("/", (_req: Request, res: Response) => {
  res.json({
    message: "DCA Keeper Backend Service",
    version: "1.0.0",
    endpoints: {
      health: "/health",
      "start-automation": "/automation/start",
      "stop-automation": "/automation/stop",
      "automation-stats": "/automation/stats",
      "automation-jobs": "/automation/jobs",
      "cancel-order": "/automation/cancel/:orderId",
      "dashboard-stats": "/api/dashboard/stats",
      "recent-activity": "/api/dashboard/activity",
      "user-orders": "/api/orders/:userAddress",
      "order-executions": "/api/orders/:orderId/executions",
      "order-installments": "/api/orders/:orderId/installments",
      "user-executions": "/api/executions/:userAddress",
      "debug-order": "/debug/order/:orderId",
      "test-concurrent": "/test/concurrent-orders",
      "limit-orders": "/api/limit-orders",
      "user-limit-orders": "/api/limit-orders/:userAddress",
      "limit-order": "/api/limit-orders/:orderId",
      "limit-order-stats": "/api/limit-orders/stats",
      "execute-limit-orders": "/api/limit-orders/execute",
      "twap-orders": "/api/twap-orders",
      "user-twap-orders": "/api/twap-orders/:userAddress",
      "twap-order": "/api/twap-orders/:orderId",
      "twap-order-stats": "/api/twap-orders/stats",
      "twap-order-executions": "/api/twap-orders/:orderId/executions",
    },
  });
});

// Start DCA automation endpoint
app.post(
  "/automation/start",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!dcaIntegrationService) {
        res.status(400).json({
          error: "DCA Integration Service not initialized",
          status: "not_initialized",
        });
        return;
      }

      const stats = dcaIntegrationService.getIntegrationStats();
      if (stats.eventListener.isWatching) {
        res.status(400).json({
          error: "DCA automation is already running",
          status: "already_running",
        });
        return;
      }

      await dcaIntegrationService.startAutomation();

      res.json({
        message: "DCA automation started successfully",
        status: "started",
        contractAddress: stats.eventListener.contractAddress,
      });
    } catch (error) {
      console.error("Failed to start DCA automation:", error);
      res.status(500).json({
        error: "Failed to start DCA automation",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Stop DCA automation endpoint
app.post("/automation/stop", (_req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: "DCA Integration Service not initialized",
        status: "not_initialized",
      });
      return;
    }

    const stats = dcaIntegrationService.getIntegrationStats();
    if (!stats.eventListener.isWatching) {
      res.status(400).json({
        error: "DCA automation is not running",
        status: "not_running",
      });
      return;
    }

    dcaIntegrationService.stopAutomation();

    res.json({
      message: "DCA automation stopped successfully",
      status: "stopped",
    });
  } catch (error) {
    console.error("Failed to stop DCA automation:", error);
    res.status(500).json({
      error: "Failed to stop DCA automation",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// DCA automation endpoints
app.get("/automation/stats", (_req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: "DCA Integration Service not initialized",
        status: "not_initialized",
      });
      return;
    }

    const stats = dcaIntegrationService.getIntegrationStats();
    res.json({
      message: "DCA automation statistics",
      stats,
    });
  } catch (error) {
    console.error("Failed to get automation stats:", error);
    res.status(500).json({
      error: "Failed to get automation stats",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

app.get("/automation/jobs", (_req: Request, res: Response): void => {
  try {
    if (!dcaIntegrationService) {
      res.status(400).json({
        error: "DCA Integration Service not initialized",
        status: "not_initialized",
      });
      return;
    }

    const activeJobs = dcaIntegrationService.getActiveJobs();
    res.json({
      message: "Active DCA jobs",
      jobs: activeJobs,
      count: activeJobs.length,
    });
  } catch (error) {
    console.error("Failed to get active jobs:", error);
    res.status(500).json({
      error: "Failed to get active jobs",
      details: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

app.delete(
  "/automation/cancel/:orderId",
  (req: Request, res: Response): void => {
    try {
      if (!dcaIntegrationService) {
        res.status(400).json({
          error: "DCA Integration Service not initialized",
          status: "not_initialized",
        });
        return;
      }

      const { orderId } = req.params;
      const cancelledCount = dcaIntegrationService.cancelDCAOrder(orderId);

      res.json({
        message: `Cancelled DCA order ${orderId}`,
        orderId,
        cancelledJobs: cancelledCount,
      });
    } catch (error) {
      console.error("Failed to cancel DCA order:", error);
      res.status(500).json({
        error: "Failed to cancel DCA order",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Test concurrent processing endpoint
app.post(
  "/test/concurrent-orders",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dcaIntegrationService) {
        res.status(400).json({
          error: "DCA Integration Service not initialized",
          status: "not_initialized",
        });
        return;
      }

      // Create test orders for concurrent processing
      const testOrders = [
        {
          orderId: "test_concurrent_1",
          userAddress: "0x4b4b30e2E7c6463b03CdFFD6c42329D357205334",
          inputToken: "0xD2798F5Cc9E90646F8b0B9c58474b2F62149900d",
          outputToken: "0xFA89d9276c7A325a4d4Df5Fc6bfA2D39018c3cD0",
          totalAmount: "30000000",
          amountPerInstallment: "10000000",
          installmentsLeft: 2,
          intervalSeconds: 30,
          nextExecutionTime: new Date(Date.now() + 5000),
          status: "active" as const,
          createdAt: new Date(),
        },
        {
          orderId: "test_concurrent_2",
          userAddress: "0x4b4b30e2E7c6463b03CdFFD6c42329D357205334",
          inputToken: "0xD2798F5Cc9E90646F8b0B9c58474b2F62149900d",
          outputToken: "0xFA89d9276c7A325a4d4Df5Fc6bfA2D39018c3cD0",
          totalAmount: "30000000",
          amountPerInstallment: "10000000",
          installmentsLeft: 2,
          intervalSeconds: 30,
          nextExecutionTime: new Date(Date.now() + 5000),
          status: "active" as const,
          createdAt: new Date(),
        },
      ];

      console.log("🧪 Testing concurrent order processing...");

      // Process orders concurrently
      await dcaIntegrationService.handleMultipleOrders(testOrders);

      res.status(200).json({
        status: "success",
        message: "Concurrent order processing test completed",
        ordersProcessed: testOrders.length,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        error: "Failed to test concurrent processing",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// API endpoints for frontend
app.get(
  "/api/dashboard/stats",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const stats = await dbService.getDashboardStats();
      res.json(stats);
    } catch (error) {
      console.error("Failed to get dashboard stats:", error);
      res.status(500).json({
        error: "Failed to get dashboard stats",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

app.get(
  "/api/dashboard/activity",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const limit = parseInt(req.query.limit as string) || 20;
      const activity = await dbService.getRecentActivity(limit);
      res.json(activity);
    } catch (error) {
      console.error("Failed to get recent activity:", error);
      res.status(500).json({
        error: "Failed to get recent activity",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

app.get(
  "/api/orders/:userAddress",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { userAddress } = req.params;
      const status = req.query.status as string;

      const orders = await dbService.getUserDCAOrders(userAddress, status);
      res.json(orders);
    } catch (error) {
      console.error("Failed to get user orders:", error);
      res.status(500).json({
        error: "Failed to get user orders",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

app.get(
  "/api/orders/:orderId/executions",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { orderId } = req.params;
      const executions = await dbService.getOrderExecutions(orderId);
      res.json(executions);
    } catch (error) {
      console.error("Failed to get order executions:", error);
      res.status(500).json({
        error: "Failed to get order executions",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

app.get(
  "/api/executions/:userAddress",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { userAddress } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;

      const executions = await dbService.getUserExecutions(userAddress, limit);
      res.json(executions);
    } catch (error) {
      console.error("Failed to get user executions:", error);
      res.status(500).json({
        error: "Failed to get user executions",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

app.get(
  "/api/orders/:orderId/installments",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { orderId } = req.params;
      const installments = await dbService.getOrderInstallments(orderId);

      if (!installments) {
        res.status(404).json({ error: "Order not found" });
        return;
      }

      res.json(installments);
    } catch (error) {
      console.error("Failed to get order installments:", error);
      res.status(500).json({
        error: "Failed to get order installments",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// ===== LIMIT ORDER API ENDPOINTS =====

// Get all limit orders
app.get(
  "/api/limit-orders",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      // For now, return empty array - you can implement pagination later
      res.json({
        message: "Limit Orders endpoint",
        orders: [],
        count: 0,
      });
    } catch (error) {
      console.error("Failed to get limit orders:", error);
      res.status(500).json({
        error: "Failed to get limit orders",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get limit orders for a specific user
app.get(
  "/api/limit-orders/:userAddress",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { userAddress } = req.params;
      const status = req.query.status as string;

      const orders = await dbService.getUserLimitOrders(userAddress, status);
      res.json({
        message: "User Limit Orders",
        userAddress,
        orders,
        count: orders.length,
      });
    } catch (error) {
      console.error("Failed to get user limit orders:", error);
      res.status(500).json({
        error: "Failed to get user limit orders",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get specific limit order by ID
app.get(
  "/api/limit-orders/:orderId",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { orderId } = req.params;
      const order = await dbService.getLimitOrder(orderId);

      if (!order) {
        res.status(404).json({ error: "Limit Order not found" });
        return;
      }

      res.json({
        message: "Limit Order details",
        order,
      });
    } catch (error) {
      console.error("Failed to get limit order:", error);
      res.status(500).json({
        error: "Failed to get limit order",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get limit order statistics
app.get(
  "/api/limit-orders/stats",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const stats = await dbService.getLimitOrderStats();
      res.json({
        message: "Limit Order Statistics",
        stats,
      });
    } catch (error) {
      console.error("Failed to get limit order stats:", error);
      res.status(500).json({
        error: "Failed to get limit order stats",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Execute limit orders endpoint
app.post(
  "/api/limit-orders/execute",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      console.log("🚀 Manual limit order execution requested via API...");

      // Start execution in background with existing database service
      if (dbService) {
        executeLimitOrders(dbService).catch((error) => {
          console.error("❌ Background limit order execution failed:", error);
        });
      } else {
        // Fallback to creating new connection if dbService not available
        executeLimitOrders().catch((error) => {
          console.error("❌ Background limit order execution failed:", error);
        });
      }

      res.json({
        message: "Limit order execution started",
        status: "executing",
        timestamp: new Date().toISOString(),
        note: "Execution is running in the background. Check logs for progress.",
      });
    } catch (error) {
      console.error("Failed to start limit order execution:", error);
      res.status(500).json({
        error: "Failed to start limit order execution",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// ===== TWAP ORDER API ENDPOINTS =====

// Get all TWAP orders
app.get(
  "/api/twap-orders",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      // For now, return empty array - you can implement pagination later
      res.json({
        message: "TWAP Orders endpoint",
        orders: [],
        count: 0,
      });
    } catch (error) {
      console.error("Failed to get TWAP orders:", error);
      res.status(500).json({
        error: "Failed to get TWAP orders",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get TWAP orders for a specific user
app.get(
  "/api/twap-orders/:userAddress",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { userAddress } = req.params;
      const status = req.query.status as string;

      const orders = await dbService.getUserTWAPOrders(userAddress, status);
      res.json({
        message: "User TWAP Orders",
        userAddress,
        orders,
        count: orders.length,
      });
    } catch (error) {
      console.error("Failed to get user TWAP orders:", error);
      res.status(500).json({
        error: "Failed to get user TWAP orders",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get specific TWAP order by ID
app.get(
  "/api/twap-orders/:orderId",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { orderId } = req.params;
      const order = await dbService.getTWAPOrder(orderId);

      if (!order) {
        res.status(404).json({ error: "TWAP Order not found" });
        return;
      }

      res.json({
        message: "TWAP Order details",
        order,
      });
    } catch (error) {
      console.error("Failed to get TWAP order:", error);
      res.status(500).json({
        error: "Failed to get TWAP order",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get TWAP order statistics
app.get(
  "/api/twap-orders/stats",
  async (_req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const stats = await dbService.getTWAPOrderStats();
      res.json({
        message: "TWAP Order Statistics",
        stats,
      });
    } catch (error) {
      console.error("Failed to get TWAP order stats:", error);
      res.status(500).json({
        error: "Failed to get TWAP order stats",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Get TWAP order executions
app.get(
  "/api/twap-orders/:orderId/executions",
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!dbService) {
        res.status(500).json({ error: "Database service not initialized" });
        return;
      }

      const { orderId } = req.params;
      const executions = await dbService.getTWAPOrderExecutions(orderId);

      if (!executions) {
        res.status(404).json({ error: "TWAP Order not found" });
        return;
      }

      res.json({
        message: "TWAP Order Executions",
        orderId,
        executions,
        count: executions.length,
      });
    } catch (error) {
      console.error("Failed to get TWAP order executions:", error);
      res.status(500).json({
        error: "Failed to get TWAP order executions",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Debug endpoint to check contract state
app.get(
  "/debug/order/:orderId",
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { orderId } = req.params;

      if (!executionService) {
        res.status(400).json({
          error: "ExecutionService not initialized",
          status: "not_initialized",
        });
        return;
      }

      const orderDetails = await executionService.getOrderDetails(orderId);

      if (orderDetails) {
        res.status(200).json({
          status: "success",
          order: orderDetails,
        });
      } else {
        res.status(404).json({
          error: "Order not found",
          status: "not_found",
        });
      }
    } catch (error) {
      res.status(500).json({
        error: "Failed to get order details",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }
);

// Execution callback function that delegates to ExecutionService
async function executeJob(job: ScheduledDCAJob | any): Promise<void> {
  if (!executionService) {
    console.error("❌ ExecutionService not initialized");
    throw new Error("ExecutionService not initialized");
  }

  // Check job type and execute accordingly
  if ("installmentNumber" in job) {
    // This is a DCA job
    await executionService.executeDCAOrder(job);
  } else if ("chunkNumber" in job) {
    // This is a TWAP job
    await executionService.executeTWAPOrder(job);
  } else {
    throw new Error(`Unknown job type for job ${job.jobId}`);
  }
}

// Initialize services on startup
async function initializeServices() {
  try {
    const config = getBlockchainConfig();
    console.log("🔧 Initializing services...");
    console.log("📡 RPC URL:", config.rpcUrl);
    console.log("📋 DCA Contract:", config.dcaContractAddress);

    // Initialize Database Connection
    dbConnection = DatabaseConnection.getInstance();
    await dbConnection.connect();

    // Initialize Database Service
    dbService = DatabaseService.getInstance();
    console.log("✅ Database services initialized");

    // Initialize ExecutionService
    executionService = new ExecutionService();
    console.log("✅ ExecutionService initialized");

    // Initialize Scheduler
    scheduler = new Scheduler(executeJob);
    console.log("✅ Scheduler initialized");

    if (
      config.dcaContractAddress === "0x0000000000000000000000000000000000000000"
    ) {
      console.log(
        "⚠️  Warning: DCA contract address not set. Please set DCA_CONTRACT_ADDRESS environment variable."
      );
      console.log(
        "💡 DCA automation will be available but not started automatically."
      );

      // Initialize with placeholder address for API availability
      eventListener = new EventListener(
        config.rpcUrl,
        config.dcaContractAddress,
        config.limitOrderContractAddress,
        config.twapContractAddress
      );

      // Set up LimitOrder callback to save to database
      eventListener.setLimitOrderCallback(async (parsedOrder) => {
        try {
          if (dbService) {
            await dbService.saveLimitOrder(parsedOrder);
            console.log(
              `💾 Limit Order ${parsedOrder.orderId} saved to database`
            );
          }
        } catch (error) {
          console.error(
            `❌ Failed to save Limit Order ${parsedOrder.orderId}:`,
            error
          );
        }
      });

      // Set up cancel event callbacks
      eventListener.setDCAOrderCancelledCallback(
        async (orderId, user, refundAmount) => {
          try {
            if (scheduler) {
              // Cancel all scheduled jobs for this order
              const cancelledCount = scheduler.cancelOrderJobs(orderId);
              console.log(
                `🛑 Cancelled ${cancelledCount} scheduled jobs for DCA Order ${orderId}`
              );
            }
            if (dbService) {
              // Update order status to cancelled in database
              await dbService.updateOrderStatus(orderId, "cancelled");
              console.log(
                `💾 Updated DCA Order ${orderId} status to cancelled in database`
              );
            }
          } catch (error) {
            console.error(
              `❌ Failed to handle DCA order cancellation ${orderId}:`,
              error
            );
          }
        }
      );

      eventListener.setLimitOrderCancelledCallback(async (orderId, user) => {
        try {
          if (dbService) {
            // Update order status to cancelled in database
            await dbService.updateLimitOrderStatus(orderId, "cancelled");
            console.log(
              `💾 Updated Limit Order ${orderId} status to cancelled in database`
            );
          }
        } catch (error) {
          console.error(
            `❌ Failed to handle Limit order cancellation ${orderId}:`,
            error
          );
        }
      });

      eventListener.setTWAPOrderCancelledCallback(
        async (orderId, user, refundAmount) => {
          try {
            if (scheduler) {
              // Cancel all scheduled jobs for this order
              const cancelledCount = scheduler.cancelOrderJobs(orderId);
              console.log(
                `🛑 Cancelled ${cancelledCount} scheduled jobs for TWAP Order ${orderId}`
              );
            }
            if (dbService) {
              // Update order status to cancelled in database
              await dbService.updateOrderStatus(orderId, "cancelled");
              console.log(
                `💾 Updated TWAP Order ${orderId} status to cancelled in database`
              );
            }
          } catch (error) {
            console.error(
              `❌ Failed to handle TWAP order cancellation ${orderId}:`,
              error
            );
          }
        }
      );

      dcaIntegrationService = new DCAIntegrationService(
        eventListener,
        scheduler
      );
      console.log(
        "✅ DCA & TWAP Integration Service initialized (contract address not set)"
      );
    } else {
      // Initialize EventListener
      eventListener = new EventListener(
        config.rpcUrl,
        config.dcaContractAddress,
        config.limitOrderContractAddress,
        config.twapContractAddress
      );
      console.log("✅ EventListener initialized");

      // Set up LimitOrder callback to save to database
      eventListener.setLimitOrderCallback(async (parsedOrder) => {
        try {
          if (dbService) {
            await dbService.saveLimitOrder(parsedOrder);
            console.log(
              `💾 Limit Order ${parsedOrder.orderId} saved to database`
            );
          }
        } catch (error) {
          console.error(
            `❌ Failed to save Limit Order ${parsedOrder.orderId}:`,
            error
          );
        }
      });

      // Set up cancel event callbacks
      eventListener.setDCAOrderCancelledCallback(
        async (orderId, user, refundAmount) => {
          try {
            if (scheduler) {
              // Cancel all scheduled jobs for this order
              const cancelledCount = scheduler.cancelOrderJobs(orderId);
              console.log(
                `🛑 Cancelled ${cancelledCount} scheduled jobs for DCA Order ${orderId}`
              );
            }
            if (dbService) {
              // Update order status to cancelled in database
              await dbService.updateOrderStatus(orderId, "cancelled");
              console.log(
                `💾 Updated DCA Order ${orderId} status to cancelled in database`
              );
            }
          } catch (error) {
            console.error(
              `❌ Failed to handle DCA order cancellation ${orderId}:`,
              error
            );
          }
        }
      );

      eventListener.setLimitOrderCancelledCallback(async (orderId, user) => {
        try {
          if (dbService) {
            // Update order status to cancelled in database
            await dbService.updateLimitOrderStatus(orderId, "cancelled");
            console.log(
              `💾 Updated Limit Order ${orderId} status to cancelled in database`
            );
          }
        } catch (error) {
          console.error(
            `❌ Failed to handle Limit order cancellation ${orderId}:`,
            error
          );
        }
      });

      eventListener.setTWAPOrderCancelledCallback(
        async (orderId, user, refundAmount) => {
          try {
            if (scheduler) {
              // Cancel all scheduled jobs for this order
              const cancelledCount = scheduler.cancelOrderJobs(orderId);
              console.log(
                `🛑 Cancelled ${cancelledCount} scheduled jobs for TWAP Order ${orderId}`
              );
            }
            if (dbService) {
              // Update order status to cancelled in database
              await dbService.updateOrderStatus(orderId, "cancelled");
              console.log(
                `💾 Updated TWAP Order ${orderId} status to cancelled in database`
              );
            }
          } catch (error) {
            console.error(
              `❌ Failed to handle TWAP order cancellation ${orderId}:`,
              error
            );
          }
        }
      );

      // Initialize DCA Integration Service
      dcaIntegrationService = new DCAIntegrationService(
        eventListener,
        scheduler
      );
      console.log("✅ DCA & TWAP Integration Service initialized");

      // Start the complete automation system
      await dcaIntegrationService.startAutomation();
      console.log("✅ DCA & TWAP automation system started");
    }
  } catch (error) {
    console.error("❌ Failed to initialize services:", error);
    console.log("🔄 Services will be available via API endpoints");
  }
}

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("\n🛑 Shutting down gracefully...");
  if (dcaIntegrationService) {
    dcaIntegrationService.stopAutomation();
  }
  if (executionService) {
    executionService.cleanup();
  }
  if (dbConnection) {
    await dbConnection.disconnect();
  }
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\n🛑 Shutting down gracefully...");
  if (dcaIntegrationService) {
    dcaIntegrationService.stopAutomation();
  }
  if (executionService) {
    executionService.cleanup();
  }
  if (dbConnection) {
    await dbConnection.disconnect();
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
