import { createPublicClient, http, parseAbiItem, Log, Address } from 'viem';
import { arbitrumSepolia } from 'viem/chains';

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
    status: 'active';
    createdAt: Date;
}

export class EventListener {
    private client;
    private dcaContractAddress: Address;
    private isWatching: boolean = false;
    private unwatch?: () => void;

    constructor(rpcUrl: string, dcaContractAddress: string) {
        this.client = createPublicClient({
            chain: arbitrumSepolia,
            transport: http(rpcUrl)
        });
        this.dcaContractAddress = dcaContractAddress as Address;
    }

    /**
     * Start watching for DCAOrderCreated events from the DCA contract
     */
    async startWatching(): Promise<void> {
        if (this.isWatching) {
            console.log('EventListener is already watching for events');
            return;
        }

        try {
            console.log(`Starting to watch DCA contract events at ${this.dcaContractAddress}`);

            // Define the event ABI for DCAOrderCreated
            const dcaOrderCreatedEvent = parseAbiItem(
                'event DCAOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 totalAmount, uint256 installments, uint256 intervalSeconds)'
            );

            // Start watching for events
            this.unwatch = this.client.watchEvent({
                address: this.dcaContractAddress,
                event: dcaOrderCreatedEvent,
                onLogs: (logs) => {
                    logs.forEach((log) => {
                        this.handleDCACreated(log);
                    });
                },
                onError: (error) => {
                    console.error('Error watching DCA events:', error);
                    this.isWatching = false;
                }
            });

            this.isWatching = true;
            console.log('✅ EventListener started successfully');
        } catch (error) {
            console.error('Failed to start EventListener:', error);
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
        console.log('EventListener stopped');
    }

    /**
     * Handle DCAOrderCreated event
     */
    private handleDCACreated(log: Log): void {
        try {
            const eventData = this.parseEventData(log);
            console.log('📋 New DCA Order Created:', {
                orderId: eventData.orderId.toString(),
                user: eventData.user,
                inputToken: eventData.inputToken,
                outputToken: eventData.outputToken,
                totalAmount: eventData.totalAmount.toString(),
                installments: eventData.installments.toString(),
                intervalSeconds: eventData.intervalSeconds.toString()
            });

            const parsedOrder = this.extractDCAOrderParameters(eventData);
            console.log('📊 Parsed DCA Order:', parsedOrder);

            // TODO: In future tasks, this will store the order in the database
            // and schedule the first execution

        } catch (error) {
            console.error('Error handling DCAOrderCreated event:', error);
        }
    }

    /**
     * Parse event data from the log
     */
    private parseEventData(log: Log): DCAOrderCreatedEvent {
        // Cast log to include args property for event logs
        const eventLog = log as Log & { args: any };

        if (!eventLog.args) {
            throw new Error('Event log has no args');
        }

        const args = eventLog.args;

        return {
            orderId: args.orderId,
            user: args.user,
            inputToken: args.inputToken,
            outputToken: args.outputToken,
            totalAmount: args.totalAmount,
            installments: args.installments,
            intervalSeconds: args.intervalSeconds
        };
    }

    /**
     * Extract and format DCA order parameters for internal use
     */
    private extractDCAOrderParameters(eventData: DCAOrderCreatedEvent): ParsedDCAOrder {
        const amountPerInstallment = eventData.totalAmount / eventData.installments;
        const nextExecutionTime = new Date(Date.now() + Number(eventData.intervalSeconds) * 1000);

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
            status: 'active',
            createdAt: new Date()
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