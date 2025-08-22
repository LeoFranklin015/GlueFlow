import { expect } from "chai";
import { ethers } from "hardhat";
import { TWAPEngine } from "../typechain-types";

describe("TWAPEngine", function () {
  let twap: TWAPEngine;
  let owner: any;
  let user1: any;
  let user2: any;
  let mockERC20: any;
  let mockRouter: any;

  const ETH_PLACEHOLDER = "0x2222222222222222222222222222222222222222";
  const TOTAL_AMOUNT = ethers.parseEther("1.0");
  const CHUNKS = 4;
  const TIME_WINDOW = 3600; // 1 hour

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // Deploy TWAP contract
    const TWAPEngine = await ethers.getContractFactory("TWAPEngine");
    twap = await TWAPEngine.deploy();

    // Deploy mock ERC20 token
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockERC20 = await MockERC20.deploy("Mock Token", "MTK");

    // Deploy mock router
    const MockRouter = await ethers.getContractFactory("MockRouter");
    mockRouter = await MockRouter.deploy();

    // Mint tokens to user1
    await mockERC20.mint(user1.address, TOTAL_AMOUNT);
  });

  describe("Deployment", function () {
    it("Should deploy with correct initial state", async function () {
      expect(await twap.owner()).to.equal(owner.address);
      expect(await twap.orderCount()).to.equal(0);
      expect(await twap.paused()).to.equal(false);
      expect(await twap.protocolFeeBps()).to.equal(0);
    });
  });

  describe("createTWAP", function () {
    it("Should create TWAP order with ETH", async function () {
      const outputReceiver = user2.address;
      
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          TIME_WINDOW,
          outputReceiver,
          { value: TOTAL_AMOUNT }
        )
      ).to.emit(twap, "TWAPOrderCreated");

      const order = await twap.orders(0);
      expect(order.user).to.equal(user1.address);
      expect(order.inputToken).to.equal(ETH_PLACEHOLDER);
      expect(order.totalAmount).to.equal(TOTAL_AMOUNT);
      expect(order.chunksLeft).to.equal(CHUNKS);
      expect(order.timeWindow).to.equal(TIME_WINDOW);
      expect(order.isActive).to.equal(true);
    });

    it("Should create TWAP order with ERC20 token", async function () {
      const outputReceiver = user2.address;
      
      await mockERC20.connect(user1).approve(twap.address, TOTAL_AMOUNT);
      
      await expect(
        twap.connect(user1).createTWAP(
          mockERC20.address,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          TIME_WINDOW,
          outputReceiver
        )
      ).to.emit(twap, "TWAPOrderCreated");

      const order = await twap.orders(0);
      expect(order.user).to.equal(user1.address);
      expect(order.inputToken).to.equal(mockERC20.address);
    });

    it("Should fail with invalid parameters", async function () {
      const outputReceiver = user2.address;
      
      // Zero amount
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          0,
          CHUNKS,
          TIME_WINDOW,
          outputReceiver,
          { value: 0 }
        )
      ).to.be.revertedWith("Invalid amount");

      // Zero chunks
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          0,
          TIME_WINDOW,
          outputReceiver,
          { value: TOTAL_AMOUNT }
        )
      ).to.be.revertedWith("Invalid chunks");

      // Zero time window
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          0,
          outputReceiver,
          { value: TOTAL_AMOUNT }
        )
      ).to.be.revertedWith("Invalid time window");

      // Same input and output token
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          TIME_WINDOW,
          ETH_PLACEHOLDER,
          { value: TOTAL_AMOUNT }
        )
      ).to.be.revertedWith("Invalid token pair");

      // Zero receiver
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          TIME_WINDOW,
          ethers.ZeroAddress,
          { value: TOTAL_AMOUNT }
        )
      ).to.be.revertedWith("Invalid receiver");

      // Time window < chunks
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          CHUNKS - 1,
          outputReceiver,
          { value: TOTAL_AMOUNT }
        )
      ).to.be.revertedWith("Time window must be >= chunks");
    });

    it("Should fail when paused", async function () {
      await twap.setPaused(true);
      
      await expect(
        twap.connect(user1).createTWAP(
          ETH_PLACEHOLDER,
          ETH_PLACEHOLDER,
          TOTAL_AMOUNT,
          CHUNKS,
          TIME_WINDOW,
          user2.address,
          { value: TOTAL_AMOUNT }
        )
      ).to.be.revertedWith("Contract paused");
    });
  });

  describe("executeTWAP", function () {
    let orderId: number;

    beforeEach(async function () {
      // Create a TWAP order first
      const tx = await twap.connect(user1).createTWAP(
        ETH_PLACEHOLDER,
        ETH_PLACEHOLDER,
        TOTAL_AMOUNT,
        CHUNKS,
        TIME_WINDOW,
        user2.address,
        { value: TOTAL_AMOUNT }
      );
      const receipt = await tx.wait();
      orderId = 0; // First order
    });

    it("Should execute TWAP order successfully", async function () {
      // Fast forward time to allow execution
      await ethers.provider.send("evm_increaseTime", [TIME_WINDOW / CHUNKS]);
      await ethers.provider.send("evm_mine", []);

      const mockCalldata = "0x";
      
      await expect(
        twap.connect(user1).executeTWAP(orderId, mockRouter.address, mockCalldata)
      ).to.emit(twap, "TWAPOrderExecuted");

      const order = await twap.orders(orderId);
      expect(order.chunksLeft).to.equal(CHUNKS - 1);
      expect(order.totalAmount).to.equal(TOTAL_AMOUNT - (TOTAL_AMOUNT / CHUNKS));
    });

    it("Should fail when too early", async function () {
      const mockCalldata = "0x";
      
      await expect(
        twap.connect(user1).executeTWAP(orderId, mockRouter.address, mockCalldata)
      ).to.be.revertedWith("Too early");
    });

    it("Should fail when order completed", async function () {
      // Execute all chunks
      for (let i = 0; i < CHUNKS; i++) {
        await ethers.provider.send("evm_increaseTime", [TIME_WINDOW / CHUNKS]);
        await ethers.provider.send("evm_mine", []);
        
        const mockCalldata = "0x";
        await twap.connect(user1).executeTWAP(orderId, mockRouter.address, mockCalldata);
      }

      // Try to execute again
      const mockCalldata = "0x";
      await expect(
        twap.connect(user1).executeTWAP(orderId, mockRouter.address, mockCalldata)
      ).to.be.revertedWith("Order completed");
    });

    it("Should fail when paused", async function () {
      await twap.setPaused(true);
      
      await ethers.provider.send("evm_increaseTime", [TIME_WINDOW / CHUNKS]);
      await ethers.provider.send("evm_mine", []);

      const mockCalldata = "0x";
      
      await expect(
        twap.connect(user1).executeTWAP(orderId, mockRouter.address, mockCalldata)
      ).to.be.revertedWith("Contract paused");
    });
  });

  describe("cancelTWAP", function () {
    let orderId: number;

    beforeEach(async function () {
      // Create a TWAP order first
      const tx = await twap.connect(user1).createTWAP(
        ETH_PLACEHOLDER,
        ETH_PLACEHOLDER,
        TOTAL_AMOUNT,
        CHUNKS,
        TIME_WINDOW,
        user2.address,
        { value: TOTAL_AMOUNT }
      );
      const receipt = await tx.wait();
      orderId = 0; // First order
    });

    it("Should cancel TWAP order successfully", async function () {
      const initialBalance = await ethers.provider.getBalance(user1.address);
      
      await expect(
        twap.connect(user1).cancelTWAP(orderId)
      ).to.emit(twap, "TWAPOrderCancelled");

      const order = await twap.orders(orderId);
      expect(order.isActive).to.equal(false);
      expect(order.chunksLeft).to.equal(0);
      expect(order.totalAmount).to.equal(0);

      // Check refund
      const finalBalance = await ethers.provider.getBalance(user1.address);
      expect(finalBalance).to.be.gt(initialBalance);
    });

    it("Should fail when not owner", async function () {
      await expect(
        twap.connect(user2).cancelTWAP(orderId)
      ).to.be.revertedWith("Not owner");
    });

    it("Should fail when order completed", async function () {
      // Execute all chunks
      for (let i = 0; i < CHUNKS; i++) {
        await ethers.provider.send("evm_increaseTime", [TIME_WINDOW / CHUNKS]);
        await ethers.provider.send("evm_mine", []);
        
        const mockCalldata = "0x";
        await twap.connect(user1).executeTWAP(orderId, mockRouter.address, mockCalldata);
      }

      // Try to cancel
      await expect(
        twap.connect(user1).cancelTWAP(orderId)
      ).to.be.revertedWith("Order completed");
    });
  });

  describe("View functions", function () {
    let orderId: number;

    beforeEach(async function () {
      // Create a TWAP order first
      const tx = await twap.connect(user1).createTWAP(
        ETH_PLACEHOLDER,
        ETH_PLACEHOLDER,
        TOTAL_AMOUNT,
        CHUNKS,
        TIME_WINDOW,
        user2.address,
        { value: TOTAL_AMOUNT }
      );
      const receipt = await tx.wait();
      orderId = 0; // First order
    });

    it("Should return correct order info", async function () {
      const orderInfo = await twap.getOrderInfo(orderId);
      
      expect(orderInfo[0]).to.equal(user1.address); // user
      expect(orderInfo[1]).to.equal(ETH_PLACEHOLDER); // inputToken
      expect(orderInfo[2]).to.equal(ETH_PLACEHOLDER); // outputToken
      expect(orderInfo[3]).to.equal(TOTAL_AMOUNT); // totalAmount
      expect(orderInfo[4]).to.equal(TOTAL_AMOUNT / CHUNKS); // amountPerChunk
      expect(orderInfo[5]).to.equal(CHUNKS); // chunksLeft
      expect(orderInfo[6]).to.equal(TIME_WINDOW); // timeWindow
      expect(orderInfo[11]).to.equal(true); // isActive
    });

    it("Should return executable orders", async function () {
      // Fast forward time to allow execution
      await ethers.provider.send("evm_increaseTime", [TIME_WINDOW / CHUNKS]);
      await ethers.provider.send("evm_mine", []);

      const executableOrders = await twap.getExecutableOrders();
      expect(executableOrders).to.include(orderId);
    });
  });

  describe("Admin functions", function () {
    it("Should allow owner to update protocol fee", async function () {
      const newFee = 25; // 0.25%
      
      await expect(
        twap.updateProtocolFee(newFee)
      ).to.emit(twap, "ProtocolFeeUpdated").withArgs(newFee);
      
      expect(await twap.protocolFeeBps()).to.equal(newFee);
    });

    it("Should fail when non-owner tries to update fee", async function () {
      await expect(
        twap.connect(user1).updateProtocolFee(25)
      ).to.be.revertedWithCustomError(twap, "OwnableUnauthorizedAccount");
    });

    it("Should fail when fee is too high", async function () {
      await expect(
        twap.updateProtocolFee(51)
      ).to.be.revertedWith("Fee too high");
    });

    it("Should allow owner to pause/unpause", async function () {
      await expect(
        twap.setPaused(true)
      ).to.emit(twap, "Paused").withArgs(true);
      
      expect(await twap.paused()).to.equal(true);

      await expect(
        twap.setPaused(false)
      ).to.emit(twap, "Paused").withArgs(false);
      
      expect(await twap.paused()).to.equal(false);
    });

    it("Should fail when non-owner tries to pause", async function () {
      await expect(
        twap.connect(user1).setPaused(true)
      ).to.be.revertedWithCustomError(twap, "OwnableUnauthorizedAccount");
    });
  });
});

// Mock Router contract for testing
contract MockRouter {
    fallback() external payable {
        // Mock successful execution
    }
}
