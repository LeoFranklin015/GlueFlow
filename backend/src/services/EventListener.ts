import { createPublicClient, http, parseAbiItem, Log, Address } from "viem";
import { DCA_ABI } from "../abis/DCA";
import { LIMIT_ORDER_ABI } from "../abis/LimitOrder";
import { TWAP_ABI } from "../abis/Twap";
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

// DCA Order Cancelled event structure
export interface DCAOrderCancelledEvent {
  orderId: bigint;
  user: Address;
  refundAmount: bigint;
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
}

// Limit Order Cancelled event structure
export interface LimitOrderCancelledEvent {
  orderId: bigint;
  user: Address;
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
  status: "active";
  createdAt: Date;
}

// TWAP Order Created event structure based on the contract
export interface TWAPOrderCreatedEvent {
  orderId: bigint;
  user: Address;
  inputToken: Address;
  outputToken: Address;
  totalAmount: bigint;
  chunks: bigint;
  timeWindow: bigint;
}

// TWAP Order Cancelled event structure
export interface TWAPOrderCancelledEvent {
  orderId: bigint;
  user: Address;
  refundAmount: bigint;
}

// TWAP Order Completed event structure
export interface TWAPOrderCompletedEvent {
  orderId: bigint;
  user: Address;
}

// Parsed TWAP Order data for internal use
export interface ParsedTWAPOrder {
  orderId: string;
  userAddress: string;
  inputToken: string;
  outputToken: string;
  totalAmount: string;
  amountPerChunk: string;
  chunksLeft: number;
  totalChunks: number;
  timeWindow: number;
  startTime: Date;
  endTime: Date;
  nextExecutionTime: Date;
  outputReceiver: string;
  status: "active";
  createdAt: Date;
}

// Callback function types
export type DCAOrderCallback = (order: ParsedDCAOrder) => Promise<void>;
export type DCAOrderCancelledCallback = (
  orderId: string,
  user: string,
  refundAmount: string
) => Promise<void>;
export type LimitOrderCallback = (order: ParsedLimitOrder) => Promise<void>;
export type LimitOrderCancelledCallback = (
  orderId: string,
  user: string
) => Promise<void>;
export type TWAPOrderCallback = (order: ParsedTWAPOrder) => Promise<void>;
export type TWAPOrderCancelledCallback = (
  orderId: string,
  user: string,
  refundAmount: string
) => Promise<void>;
export type TWAPOrderCompletedCallback = (
  orderId: string,
  user: string
) => Promise<void>;

export class EventListener {
  private client;
  private dcaContractAddress: Address;
  private limitOrderContractAddress: Address;
  private twapContractAddress: Address;
  private isWatching: boolean = false;
  private unwatch?: () => void;
  private dcaOrderCallback?: DCAOrderCallback;
  private dcaOrderCancelledCallback?: DCAOrderCancelledCallback;
  private limitOrderCallback?: LimitOrderCallback;
  private limitOrderCancelledCallback?: LimitOrderCancelledCallback;
  private twapOrderCallback?: TWAPOrderCallback;
  private twapOrderCancelledCallback?: TWAPOrderCancelledCallback;
  private twapOrderCompletedCallback?: TWAPOrderCompletedCallback;

  constructor(
    rpcUrl: string,
    dcaContractAddress: string,
    limitOrderContractAddress: string,
    twapContractAddress: string,
    dcaOrderCallback?: DCAOrderCallback,
    dcaOrderCancelledCallback?: DCAOrderCancelledCallback,
    limitOrderCallback?: LimitOrderCallback,
    limitOrderCancelledCallback?: LimitOrderCancelledCallback,
    twapOrderCallback?: TWAPOrderCallback,
    twapOrderCancelledCallback?: TWAPOrderCancelledCallback
  ) {
    this.client = createPublicClient({
      chain: hyperevmMainnet,
      transport: http(rpcUrl),
    });
    this.dcaContractAddress = dcaContractAddress as Address;
    this.dcaOrderCallback = dcaOrderCallback;
    this.dcaOrderCancelledCallback = dcaOrderCancelledCallback;
    this.limitOrderContractAddress = limitOrderContractAddress as Address;
    this.limitOrderCallback = limitOrderCallback;
    this.limitOrderCancelledCallback = limitOrderCancelledCallback;
    this.twapContractAddress = twapContractAddress as Address;
    this.twapOrderCallback = twapOrderCallback;
    this.twapOrderCancelledCallback = twapOrderCancelledCallback;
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
        `Starting to watch Limit Order contract events at ${this.limitOrderContractAddress}`,
        `Starting to watch TWAP contract events at ${this.twapContractAddress}`
      );

      // Define the event ABI for DCAOrderCreated
      const dcaOrderCreatedEvent = parseAbiItem(
        "event DCAOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 totalAmount, uint256 installments, uint256 intervalSeconds)"
      );

      // Define the event ABI for DCAOrderCancelled
      const dcaOrderCancelledEvent = parseAbiItem(
        "event DCAOrderCancelled(uint256 indexed orderId, address indexed user, uint256 refundAmount)"
      );

      const limitOrderCreatedEvent = parseAbiItem(
        "event LimitOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 inputAmount, uint256 limitPrice, bool isBuy)"
      );

      // Define the event ABI for LimitOrderCancelled
      const limitOrderCancelledEvent = parseAbiItem(
        "event LimitOrderCancelled(uint256 indexed orderId, address indexed user)"
      );

      const twapOrderCreatedEvent = parseAbiItem(
        "event TWAPOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 totalAmount, uint256 chunks, uint256 timeWindow)"
      );

      // Define the event ABI for TWAPOrderCancelled
      const twapOrderCancelledEvent = parseAbiItem(
        "event TWAPOrderCancelled(uint256 indexed orderId, address indexed user, uint256 refundAmount)"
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

      // Start watching for DCA cancelled events
      const dcaCancelledUnwatch = this.client.watchEvent({
        address: this.dcaContractAddress,
        event: dcaOrderCancelledEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleDCACancelled(log);
          });
        },
        onError: (error) => {
          console.error("Error watching DCA cancelled events:", error);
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

      // Start watching for Limit Order cancelled events
      const limitOrderCancelledUnwatch = this.client.watchEvent({
        address: this.limitOrderContractAddress,
        event: limitOrderCancelledEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleLimitOrderCancelled(log);
          });
        },
        onError: (error) => {
          console.error("Error watching Limit Order cancelled events:", error);
        },
      });

      // Start watching for TWAP events
      const twapUnwatch = this.client.watchEvent({
        address: this.twapContractAddress,
        event: twapOrderCreatedEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleTWAPCreated(log);
          });
        },
        onError: (error) => {
          console.error("Error watching TWAP events:", error);
        },
      });

      // Start watching for TWAP cancelled events
      const twapCancelledUnwatch = this.client.watchEvent({
        address: this.twapContractAddress,
        event: twapOrderCancelledEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleTWAPCancelled(log);
          });
        },
        onError: (error) => {
          console.error("Error watching TWAP cancelled events:", error);
        },
      });

      // Start watching for TWAP completed events
      const twapCompletedEvent = parseAbiItem(
        "event TWAPOrderCompleted(uint256 indexed orderId, address indexed user)"
      );
      const twapCompletedUnwatch = this.client.watchEvent({
        address: this.twapContractAddress,
        event: twapCompletedEvent,
        onLogs: (logs) => {
          logs.forEach(async (log) => {
            await this.handleTWAPCompleted(log);
          });
        },
        onError: (error) => {
          console.error("Error watching TWAP completed events:", error);
        },
      });

      // Store all unwatch functions
      this.unwatch = () => {
        dcaUnwatch();
        dcaCancelledUnwatch();
        limitOrderUnwatch();
        limitOrderCancelledUnwatch();
        twapUnwatch();
        twapCancelledUnwatch();
        twapCompletedUnwatch();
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
   * Set the DCA order cancelled callback function
   */
  setDCAOrderCancelledCallback(callback: DCAOrderCancelledCallback): void {
    this.dcaOrderCancelledCallback = callback;
  }

  /**
   * Set the Limit Order callback function
   */
  setLimitOrderCallback(callback: LimitOrderCallback): void {
    this.limitOrderCallback = callback;
  }

  /**
   * Set the Limit Order cancelled callback function
   */
  setLimitOrderCancelledCallback(callback: LimitOrderCancelledCallback): void {
    this.limitOrderCancelledCallback = callback;
  }

  /**
   * Set the TWAP Order callback function
   */
  setTWAPOrderCallback(callback: TWAPOrderCallback): void {
    this.twapOrderCallback = callback;
  }

  /**
   * Set the TWAP Order cancelled callback function
   */
  setTWAPOrderCancelledCallback(callback: TWAPOrderCancelledCallback): void {
    this.twapOrderCancelledCallback = callback;
  }

  /**
   * Set the TWAP Order completed callback function
   */
  setTWAPOrderCompletedCallback(callback: TWAPOrderCompletedCallback): void {
    this.twapOrderCompletedCallback = callback;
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

  // Handle DCAOrderCancelled event
  private async handleDCACancelled(log: Log): Promise<void> {
    try {
      const eventData = this.parseDCACancelledEventData(log);
      console.log("📋 DCA Order Cancelled:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
        refundAmount: eventData.refundAmount.toString(),
      });

      if (this.dcaOrderCancelledCallback) {
        await this.dcaOrderCancelledCallback(
          eventData.orderId.toString(),
          eventData.user,
          eventData.refundAmount.toString()
        );
        console.log("✅ DCA order cancelled processed by callback");
      } else {
        console.log(
          "⚠️  No DCA order cancelled callback set - order cancelled but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling DCAOrderCancelled event:", error);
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

  // Handle Limit Order Cancelled event
  private async handleLimitOrderCancelled(log: Log): Promise<void> {
    try {
      const eventData = this.parseLimitOrderCancelledEventData(log);
      console.log("📋 Limit Order Cancelled:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
      });

      if (this.limitOrderCancelledCallback) {
        await this.limitOrderCancelledCallback(
          eventData.orderId.toString(),
          eventData.user
        );
        console.log("✅ Limit order cancelled processed by callback");
      } else {
        console.log(
          "⚠️  No Limit order cancelled callback set - order cancelled but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling Limit Order Cancelled event:", error);
    }
  }

  // Handle TWAP Order
  private async handleTWAPCreated(log: Log): Promise<void> {
    try {
      const eventData = this.parseTWAPEventData(log);
      console.log("📋 New TWAP Order Created:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
        inputToken: eventData.inputToken,
        outputToken: eventData.outputToken,
        totalAmount: eventData.totalAmount.toString(),
        chunks: eventData.chunks.toString(),
        timeWindow: eventData.timeWindow.toString(),
      });

      const parsedOrder = await this.extractTWAPParameters(eventData);
      console.log("📊 Parsed TWAP Order:", parsedOrder);

      // Call the callback function to handle the new TWAP order
      if (this.twapOrderCallback) {
        await this.twapOrderCallback(parsedOrder);
        console.log("✅ TWAP order processed by callback");
      } else {
        console.log(
          "⚠️  No TWAP order callback set - order detected but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling TWAP Order Created event:", error);
    }
  }

  // Handle TWAP Order Cancelled event
  private async handleTWAPCancelled(log: Log): Promise<void> {
    try {
      const eventData = this.parseTWAPCancelledEventData(log);
      console.log("📋 TWAP Order Cancelled:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
        refundAmount: eventData.refundAmount.toString(),
      });

      if (this.twapOrderCancelledCallback) {
        await this.twapOrderCancelledCallback(
          eventData.orderId.toString(),
          eventData.user,
          eventData.refundAmount.toString()
        );
        console.log("✅ TWAP order cancelled processed by callback");
      } else {
        console.log(
          "⚠️  No TWAP order cancelled callback set - order cancelled but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling TWAP Order Cancelled event:", error);
    }
  }

  // Handle TWAP Order Completed event
  private async handleTWAPCompleted(log: Log): Promise<void> {
    try {
      const eventData = this.parseTWAPCompletedEventData(log);
      console.log("📋 TWAP Order Completed:", {
        orderId: eventData.orderId.toString(),
        user: eventData.user,
      });

      if (this.twapOrderCompletedCallback) {
        await this.twapOrderCompletedCallback(
          eventData.orderId.toString(),
          eventData.user
        );
        console.log("✅ TWAP order completed processed by callback");
      } else {
        console.log(
          "⚠️  No TWAP order completed callback set - order completed but not processed"
        );
      }
    } catch (error) {
      console.error("Error handling TWAP Order Completed event:", error);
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

  // Parse DCAOrderCancelled event data
  private parseDCACancelledEventData(log: Log): DCAOrderCancelledEvent {
    // Cast log to include args property for event logs
    const eventLog = log as Log & { args: any };

    if (!eventLog.args) {
      throw new Error("Event log has no args");
    }

    const args = eventLog.args;

    return {
      orderId: args.orderId,
      user: args.user,
      refundAmount: args.refundAmount,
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
    };
  }

  // Parse LimitOrderCancelled event data
  private parseLimitOrderCancelledEventData(
    log: Log
  ): LimitOrderCancelledEvent {
    // Cast log to include args property for event logs
    const eventLog = log as Log & { args: any };

    if (!eventLog.args) {
      throw new Error("Event log has no args");
    }

    const args = eventLog.args;

    return {
      orderId: args.orderId,
      user: args.user,
    };
  }

  /**
   * Parse TWAP event data from the log
   */
  private parseTWAPEventData(log: Log): TWAPOrderCreatedEvent {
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
      chunks: args.chunks,
      timeWindow: args.timeWindow,
    };
  }

  // Parse TWAPOrderCancelled event data
  private parseTWAPCancelledEventData(log: Log): TWAPOrderCancelledEvent {
    // Cast log to include args property for event logs
    const eventLog = log as Log & { args: any };

    if (!eventLog.args) {
      throw new Error("Event log has no args");
    }

    const args = eventLog.args;

    return {
      orderId: args.orderId,
      user: args.user,
      refundAmount: args.refundAmount,
    };
  }

  // Parse TWAPOrderCompleted event data
  private parseTWAPCompletedEventData(log: Log): TWAPOrderCompletedEvent {
    // Cast log to include args property for event logs
    const eventLog = log as Log & { args: any };

    if (!eventLog.args) {
      throw new Error("Event log has no args");
    }

    const args = eventLog.args;

    return {
      orderId: args.orderId,
      user: args.user,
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
      status: "active",
      createdAt: new Date(),
    };
  }

  /**
   * Extract and format TWAP Order parameters for internal use
   */
  private async extractTWAPParameters(
    eventData: TWAPOrderCreatedEvent
  ): Promise<ParsedTWAPOrder> {
    const amountPerChunk = eventData.totalAmount / eventData.chunks;

    // Read the actual order details from the contract
    let startTime: Date;
    let endTime: Date;
    let nextExecutionTime: Date;
    let outputReceiver: string;

    // Initialize with fallback values
    const now = new Date();
    startTime = now;
    endTime = new Date(now.getTime() + Number(eventData.timeWindow) * 1000);
    nextExecutionTime = new Date(
      now.getTime() +
        (Number(eventData.timeWindow) / Number(eventData.chunks)) * 1000
    );
    outputReceiver = eventData.user; // Use user as fallback receiver

    try {
      const orderDetails = (await this.client.readContract({
        address: this.twapContractAddress,
        abi: TWAP_ABI,
        functionName: "getOrderInfo",
        args: [eventData.orderId],
      })) as any[];

      // The contract returns: [user, inputToken, outputToken, totalAmount, amountPerChunk, chunksLeft, totalChunks, timeWindow, startTime, endTime, nextExecutionTime, outputReceiver, isActive]
      startTime = new Date(Number(orderDetails[8]) * 1000);
      endTime = new Date(Number(orderDetails[9]) * 1000);
      nextExecutionTime = new Date(Number(orderDetails[10]) * 1000);
      outputReceiver = orderDetails[11];

      console.log(
        `📅 Contract details for TWAP order ${eventData.orderId}:`,
        `startTime: ${startTime.toISOString()}`,
        `endTime: ${endTime.toISOString()}`,
        `nextExecutionTime: ${nextExecutionTime.toISOString()}`,
        `outputReceiver: ${outputReceiver}`
      );
    } catch (error) {
      console.error(
        `⚠️  Failed to read order details from contract for TWAP order ${eventData.orderId}, using fallback:`,
        error
      );
      // Fallback to calculated times if contract read fails
      const now = new Date();
      startTime = now;
      endTime = new Date(now.getTime() + Number(eventData.timeWindow) * 1000);
      nextExecutionTime = new Date(
        now.getTime() +
          (Number(eventData.timeWindow) / Number(eventData.chunks)) * 1000
      );
      outputReceiver = eventData.user; // Use user as fallback receiver
    }

    return {
      orderId: eventData.orderId.toString(),
      userAddress: eventData.user,
      inputToken: eventData.inputToken,
      outputToken: eventData.outputToken,
      totalAmount: eventData.totalAmount.toString(),
      amountPerChunk: amountPerChunk.toString(),
      chunksLeft: Number(eventData.chunks),
      totalChunks: Number(eventData.chunks),
      timeWindow: Number(eventData.timeWindow),
      startTime,
      endTime,
      nextExecutionTime,
      outputReceiver,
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
   * Get the contract addresses being watched
   */
  getContractAddresses(): {
    dca: string;
    limitOrder: string;
    twap: string;
  } {
    return {
      dca: this.dcaContractAddress,
      limitOrder: this.limitOrderContractAddress,
      twap: this.twapContractAddress,
    };
  }
}
