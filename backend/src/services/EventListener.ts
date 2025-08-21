import { createPublicClient, http, parseAbiItem, Log, Address } from "viem";
import { DCA_ABI } from "../abis/DCA";
import { LIMIT_ORDER_ABI } from "../abis/LimitOrder";
import { hyperevmMainnet } from "../config/chains";

// DCA Order Created event structure based on the contract
export interface DCAOrderCreatedEvent {
  orderId: bigint;
  user: Address;
  inputToken: Address;
  outputToken: Address;
  totalAmount: bigint;
  installments: bigint;
  intervalSeconds: bigint;
}

// Parsed DCA order data for internal use
export interface ParsedDCAOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerInstallment: string;
  installmentsLeft: number;
  intervalSeconds: number;
  nextExecutionTime: Date;
  status: "active";
  createdAt: Date;
}

// Limit Order Created event structure based on the contract
export interface LimitOrderCreatedEvent {
  orderId: bigint;
  user: Address;
  inputToken: Address;
  outputToken: Address;
  inputAmount: bigint;
  limitPrice: bigint;
  isBuy: boolean;
  minOutputPerSwap: bigint;
}

// Parsed Limit Order data for internal use
export interface ParsedLimitOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  inputAmount: string;
  limitPrice: string;
  isBuy: boolean;
  minOutputPerSwap: string;
  status: "active";
  createdAt: Date;
}

// Callback function type for handling new DCA orders
export type DCAOrderCallback = (parsedOrder: ParsedDCAOrder) => Promise<void>;

// Callback function type for handling new Limit orders
export type LimitOrderCallback = (
  parsedOrder: ParsedLimitOrder
) => Promise<void>;

export class EventListener {
  private client;
  private dcaContractAddress: Address;
  private limitOrderContractAddress: Address;
  private isWatching: boolean = false;
  private unwatch?: () => void;
  private dcaOrderCallback?: DCAOrderCallback;
  private limitOrderCallback?: LimitOrderCallback;

  constructor(
    rpcUrl: string,
    dcaContractAddress: string,
    limitOrderContractAddress: string,
    dcaOrderCallback?: DCAOrderCallback,
    limitOrderCallback?: LimitOrderCallback
  ) {
    this.client = createPublicClient({
      chain: hyperevmMainnet,
      transport: http(rpcUrl),
    });
    this.dcaContractAddress = dcaContractAddress as Address;
    this.dcaOrderCallback = dcaOrderCallback;
    this.limitOrderContractAddress = limitOrderContractAddress as Address;
    this.limitOrderCallback = limitOrderCallback;
  }

  /**
   * Start watching for DCAOrderCreated events from the DCA contract
   */
  async startWatching(): Promise<void> {
    if (this.isWatching) {
      console.log("EventListener is already watching for events");
      return;
    }

    try {
      console.log(
        `Starting to watch DCA contract events at ${this.dcaContractAddress}`,
        `Starting to watch Limit Order contract events at ${this.limitOrderContractAddress}`
      );

      // Define the event ABI for DCAOrderCreated
      const dcaOrderCreatedEvent = parseAbiItem(
        "event DCAOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 totalAmount, uint256 installments, uint256 intervalSeconds)"
      );

      const limitOrderCreatedEvent = parseAbiItem(
        "event LimitOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 inputAmount, uint256 limitPrice, bool isBuy, uint256 minOutputPerSwap)"
      );

      // Start watching for DCA events
      const dcaUnwatch = this.client.watchEvent({
        address: this.dcaContractAddress,
        event: dcaOrderCreatedEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleDCACreated(log);
          });
        },
        onError: (error) => {
          console.error("Error watching DCA events:", error);
        },
      });

      // Start watching for Limit Order events
      const limitOrderUnwatch = this.client.watchEvent({
        address: this.limitOrderContractAddress,
        event: limitOrderCreatedEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleLimitOrderCreated(log);
          });
        },
        onError: (error) => {
          console.error("Error watching Limit Order events:", error);
        },
      });

      // Store both unwatch functions
      this.unwatch = () => {
        dcaUnwatch();
        limitOrderUnwatch();
      };

      this.isWatching = true;
      console.log("✅ EventListener started successfully");
    } catch (error) {
      console.error("Failed to start EventListener:", error);
      throw error;
    }
  }

  /**
   * Stop watching for events
   */
  stopWatching(): void {
    if (this.unwatch) {
      this.unwatch();
      this.unwatch = undefined;
    }
    this.isWatching = false;
    console.log("EventListener stopped");
  }

  /**
   * Set the DCA order callback function
   */
  setDCAOrderCallback(callback: DCAOrderCallback): void {
    this.dcaOrderCallback = callback;
  }

  /**
   * Set the Limit Order callback function
   */
  setLimitOrderCallback(callback: LimitOrderCallback): void {
    this.limitOrderCallback = callback;
  }

  /**
   * Handle DCAOrderCreated event
   */
  private async handleDCACreated(log: Log): Promise<void> {
    try {
      const eventData = this.parseEventData(log);
      console.log("📋 New DCA Order Created:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
        inputToken: eventData.inputToken,
        outputToken: eventData.outputToken,
        totalAmount: eventData.totalAmount.toString(),
        installments: eventData.installments.toString(),
        intervalSeconds: eventData.intervalSeconds.toString(),
      });

      const parsedOrder = await this.extractDCAOrderParameters(eventData);
      console.log("📊 Parsed DCA Order:", parsedOrder);

      // Call the callback function to handle the new DCA order
      if (this.dcaOrderCallback) {
        await this.dcaOrderCallback(parsedOrder);
        console.log("✅ DCA order processed by callback");
      } else {
        console.log(
          "⚠️  No DCA order callback set - order detected but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling DCAOrderCreated event:", error);
    }
  }

  // Handle Limit Order
  private async handleLimitOrderCreated(log: Log): Promise<void> {
    try {
      const eventData = this.parseLimitOrderEventData(log);
      console.log("📋 New Limit Order Created:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
        inputToken: eventData.inputToken,
        outputToken: eventData.outputToken,
        inputAmount: eventData.inputAmount.toString(),
        limitPrice: eventData.limitPrice.toString(),
        isBuy: eventData.isBuy,
        minOutputPerSwap: eventData.minOutputPerSwap.toString(),
      });

      const parsedOrder = await this.extractLimitOrderParameters(eventData);
      console.log("📊 Parsed Limit Order:", parsedOrder);

      // Call the callback function to handle the new Limit order
      if (this.limitOrderCallback) {
        await this.limitOrderCallback(parsedOrder);
        console.log("✅ Limit order processed by callback");
      } else {
        console.log(
          "⚠️  No Limit order callback set - order detected but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling Limit Order Created event:", error);
    }
  }

  /**
   * Parse event data from the log
   */
  private parseEventData(log: Log): DCAOrderCreatedEvent {
    // Cast log to include args property for event logs
    const eventLog = log as Log & { args: any };

    if (!eventLog.args) {
      throw new Error("Event log has no args");
    }

    const args = eventLog.args;

    return {
      orderId: args.orderId,
      user: args.user,
      inputToken: args.inputToken,
      outputToken: args.outputToken,
      totalAmount: args.totalAmount,
      installments: args.installments,
      intervalSeconds: args.intervalSeconds,
    };
  }

  /**
   * Parse Limit Order event data from the log
   */
  private parseLimitOrderEventData(log: Log): LimitOrderCreatedEvent {
    // Cast log to include args property for event logs
    const eventLog = log as Log & { args: any };

    if (!eventLog.args) {
      throw new Error("Event log has no args");
    }

    const args = eventLog.args;

    return {
      orderId: args.orderId,
      user: args.user,
      inputToken: args.inputToken,
      outputToken: args.outputToken,
      inputAmount: args.inputAmount,
      limitPrice: args.limitPrice,
      isBuy: args.isBuy,
      minOutputPerSwap: args.minOutputPerSwap,
    };
  }

  /**
   * Extract and format DCA order parameters for internal use
   */
  private async extractDCAOrderParameters(
    eventData: DCAOrderCreatedEvent
  ): Promise<ParsedDCAOrder> {
    const amountPerInstallment = eventData.totalAmount / eventData.installments;

    // Read the actual nextExecutionTime from the contract
    let nextExecutionTime: Date;
    try {
      const orderData = (await this.client.readContract({
        address: this.dcaContractAddress,
        abi: DCA_ABI,
        functionName: "orders",
        args: [eventData.orderId],
      })) as any[];

      // The contract returns nextExecutionTime as a timestamp (uint256)
      const contractNextExecutionTime = Number(orderData[7]); // nextExecutionTime is at index 7
      nextExecutionTime = new Date(contractNextExecutionTime * 1000);

      console.log(
        `📅 Contract nextExecutionTime for order ${
          eventData.orderId
        }: ${nextExecutionTime.toISOString()}`
      );
    } catch (error) {
      console.error(
        `⚠️  Failed to read nextExecutionTime from contract for order ${eventData.orderId}, using fallback:`,
        error
      );
      // Fallback to calculated time if contract read fails
      nextExecutionTime = new Date(
        Date.now() + Number(eventData.intervalSeconds) * 1000
      );
    }

    return {
      orderId: eventData.orderId.toString(),
      userAddress: eventData.user,
      inputToken: eventData.inputToken,
      outputToken: eventData.outputToken,
      totalAmount: eventData.totalAmount.toString(),
      amountPerInstallment: amountPerInstallment.toString(),
      installmentsLeft: Number(eventData.installments),
      intervalSeconds: Number(eventData.intervalSeconds),
      nextExecutionTime,
      status: "active",
      createdAt: new Date(),
    };
  }

  /**
   * Extract and format Limit Order parameters for internal use
   */
  private async extractLimitOrderParameters(
    eventData: LimitOrderCreatedEvent
  ): Promise<ParsedLimitOrder> {
    return {
      orderId: eventData.orderId.toString(),
      userAddress: eventData.user,
      inputToken: eventData.inputToken,
      outputToken: eventData.outputToken,
      inputAmount: eventData.inputAmount.toString(),
      limitPrice: eventData.limitPrice.toString(),
      isBuy: eventData.isBuy,
      minOutputPerSwap: eventData.minOutputPerSwap.toString(),
      status: "active",
      createdAt: new Date(),
    };
  }

  /**
   * Get the current watching status
   */
  isCurrentlyWatching(): boolean {
    return this.isWatching;
  }

  /**
   * Get the contract address being watched
   */
  getContractAddress(): string {
    return this.dcaContractAddress;
  }
}
