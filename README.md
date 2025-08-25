# GlueFlow - Permissionless On-Chain Automation

A fully permissionless, decentralized automation platform for Dollar Cost Averaging (DCA), Limit Orders, and Time-Weighted Average Price (TWAP) trading on HyperEVM blockchain.

GlueFLow is a revolutionary automation platform that brings institutional-grade trading strategies to the masses through **permissionless smart contracts**. No intermediaries, no intermediary approvals needed - just pure, trustless automation powered by blockchain technology.

### Overview

In the past, automating DeFi strategies with GlueX’s Web2 APIs meant relying on centralized servers, managing private keys, and handling multiple approvals and signings—especially challenging for ongoing automation beyond single transactions. With GlueFlow, that’s a thing of the past. By harnessing GlueX’s highly optimized Router API and Price API, we’ve created permissionless DeFi smart contracts. This decentralized approach eliminates the need for centralized infrastructure, removing manual steps and enabling seamless, trustless automation for strategies like DCA, TWAP, and Limit Orders.

### ✨ Key Features

- **🔓 Fully Permissionless**: Anyone can create and execute automated trading strategies
- **🤖 Zero Human Intervention**: Once deployed, strategies run autonomously
- **🔒 Trustless Execution**: Smart contracts ensure strategy integrity
- **⚡ HyperEVM Native**: Built for high-performance blockchain execution
- **🎯 Professional Strategies**: DCA, Limit Orders, and TWAP for sophisticated trading

## 🎯 Trading Strategies

### 📈 DCA (Dollar Cost Averaging)

Automate your investment strategy with scheduled, recurring purchases that reduce market timing risk and build wealth over time.

**How it works:**

- Set your investment amount and frequency
- Smart contract automatically executes purchases
- No need to remember or manually place orders
- Perfect for long-term investors

### 🎯 Limit Orders

Place conditional orders that execute automatically when market conditions are met, without constant monitoring.

**How it works:**

- Set your target price and order size
- Order executes automatically when conditions are met
- No missed opportunities due to market timing
- Ideal for precise entry/exit points

### ⏱️ TWAP (Time-Weighted Average Price)

Execute large orders over time to minimize market impact and achieve better average prices.

**How it works:**

- Break large orders into smaller chunks
- Execute over specified time windows
- Reduce market impact and slippage
- Perfect for institutional-sized trades

## 🏗️ Architecture

```mermaid
sequenceDiagram
    participant U as User
    participant C as Contract
    participant KB as KeeperBot (Backend)
    participant DB as Database
    participant GX as GlueX

    %% User creates order
    U->>C: Create DCA/Limit/TWAP Order
    C->>C: Emit OrderCreated Event
    C->>KB: Event Listener captures event
    KB->>DB: Save order details
    KB->>KB: Schedule execution jobs
    KB-->>U: Order confirmed (via blockchain)

    %% Automated execution flow
    loop Scheduled Execution
        KB->>KB: Scheduler triggers job
        KB->>KB: Check order validity
        KB->>GX: Get Quote from GlueX
        GX-->>KB: Return quote data
        alt Quote condition met
            KB->>C: Execute order
            C->>C: Process transaction
            C->>KB: Transaction success
            KB->>DB: Update execution status
            KB->>DB: Record transaction hash
        else Quote condition not met
            KB->>KB: Reschedule for later
        end
    end

    %% User cancels order
    U->>C: Cancel Order
    C->>C: Emit OrderCancelled Event
    C->>KB: Event Listener captures cancellation
    KB->>KB: Cancel scheduled jobs
    KB->>DB: Update order status
    KB-->>U: Order cancelled (via blockchain)

    %% User queries status
    U->>KB: Query order status
    KB->>DB: Fetch order data
    DB-->>KB: Return order details
    KB-->>U: Return order status & history

    %% Health monitoring
    loop Continuous Monitoring
        KB->>C: Check contract state
        KB->>DB: Verify data consistency
        KB->>KB: Update health status
    end
```

---

**GlueFlow** - Where automation meets permissionless innovation. 🚀

_Built with ❤️ for the decentralized future._
