// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract LimitOrderEngine is ReentrancyGuard, Ownable {
    struct LimitOrder {
        address user;
        address inputToken;
        address outputToken;
        uint256 inputAmount;
        uint256 limitPrice; // Scaled, e.g., USDC/ETH * 1e18
        bool isBuy;
        uint256 expiryBlock;
        uint256 minOutputPerSwap;
        bool executed;
    }

    mapping(uint256 => LimitOrder) public orders;
    uint256 public orderCount;
    mapping(address => bool) public whitelistedRouters;
    address public immutable treasury;
    bool public paused;
    uint256 public constant MAX_FEE_BPS = 50; // 0.5%
    uint256 public protocolFeeBps = 0;

    event LimitOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 inputAmount, uint256 limitPrice, bool isBuy);
    event LimitOrderExecuted(uint256 indexed orderId, address indexed keeper, uint256 outputAmount, uint256 price);
    event LimitOrderCancelled(uint256 indexed orderId, address indexed user);
    event RouterUpdated(address indexed router, bool enabled);
    event TestLimitExecution(uint256 indexed orderId, address indexed keeper, uint256 inputAmount, uint256 price, string message);
    event ProtocolFeeUpdated(uint256 newFeeBps);
    event Paused(bool paused);

    constructor(address _treasury, address _initialRouter) Ownable(msg.sender) {
        treasury = _treasury;
        whitelistedRouters[_initialRouter] = true;
    }

    function createLimitOrder(
        address _inputToken,
        address _outputToken,
        uint256 _inputAmount,
        uint256 _limitPrice,
        bool _isBuy,
        uint256 _expiryBlock,
        uint256 _minOutputPerSwap
    ) external payable nonReentrant returns (uint256 orderId) {
        require(!paused, "Contract paused");
        require(_inputAmount > 0, "Invalid amount");
        require(_limitPrice > 0, "Invalid price");
        require(_expiryBlock > block.number, "Invalid expiry");
        require(_inputToken != _outputToken, "Invalid token pair");
        require(_minOutputPerSwap > 0, "Invalid min output");

        if (_inputToken == address(0)) {
            require(msg.value == _inputAmount, "Incorrect ETH value");
        } else {
            require(IERC20(_inputToken).transferFrom(msg.sender, address(this), _inputAmount), "Transfer failed");
        }

        orderId = orderCount++;
        orders[orderId] = LimitOrder({
            user: msg.sender,
            inputToken: _inputToken,
            outputToken: _outputToken,
            inputAmount: _inputAmount,
            limitPrice: _limitPrice,
            isBuy: _isBuy,
            expiryBlock: _expiryBlock,
            minOutputPerSwap: _minOutputPerSwap,
            executed: false
        });

        emit LimitOrderCreated(orderId, msg.sender, _inputToken, _outputToken, _inputAmount, _limitPrice, _isBuy);
        return orderId;
    }

    function executeLimit(uint256 _orderId, address _gluexRouter, bytes calldata _gluexCalldata, uint256 _price)
        external nonReentrant returns (bool) {
        require(!paused, "Contract paused");
        require(_price > 0, "Invalid price");
        LimitOrder storage order = orders[_orderId];
        require(!order.executed, "Order executed");
        require(block.number <= order.expiryBlock, "Order expired");
        require(whitelistedRouters[_gluexRouter], "Invalid router");
        require(order.inputAmount > 0, "No funds");

        if (order.isBuy) {
            require(_price <= order.limitPrice, "Price above limit");
        } else {
            require(_price >= order.limitPrice, "Price below limit");
        }

        // TESTNET MODE: Comment out router call for testing
        // uint256 balanceBefore = order.outputToken == address(0)
        //     ? address(this).balance
        //     : IERC20(order.outputToken).balanceOf(address(this));

        // if (order.inputToken != address(0)) {
        //     require(IERC20(order.inputToken).approve(_gluexRouter, order.inputAmount), "Approval failed");
        // }

        // (bool success, ) = _gluexRouter.call{value: order.inputToken == address(0) ? order.inputAmount : 0}(_gluexCalldata);
        // require(success, "Swap failed");

        // uint256 balanceAfter = order.outputToken == address(0)
        //     ? address(this).balance
        //     : IERC20(order.outputToken).balanceOf(address(this));
        // uint256 outputAmount = balanceAfter - balanceBefore;
        // require(outputAmount >= order.minOutputPerSwap, "Insufficient output");

        // TESTNET MODE: Simulate successful swap
        uint256 outputAmount = order.minOutputPerSwap; // Use minimum output as simulated result
        
        // Emit test event to show execution is working
        emit TestLimitExecution(_orderId, msg.sender, order.inputAmount, _price, "Testnet execution - router call skipped");

        // TESTNET MODE: Skip bounty and fee logic, just simulate
        // uint256 bounty = (order.inputAmount * keeperBountyBps) / 10000;
        // uint256 protocolFee = (outputAmount * protocolFeeBps) / 10000;
        // uint256 outputToUser = outputAmount - protocolFee;

        // if (protocolFee > 0 && treasury != address(0)) {
        //     if (order.outputToken == address(0)) {
        //         (bool sent, ) = treasury.call{value: protocolFee, gas: 2300}("");
        //         require(sent, "Fee transfer failed");
        //     } else {
        //         require(IERC20(order.outputToken).transfer(treasury, protocolFee), "Fee transfer failed");
        //     }
        // }

        // if (bounty > 0) {
        //     if (order.inputToken == address(0)) {
        //         (bool sent, ) = msg.sender.call{value: bounty, gas: 2300}("");
        //         require(sent, "Bounty transfer failed");
        //     } else {
        //         require(IERC20(order.inputToken).transfer(msg.sender, bounty), "Bounty transfer failed");
        //     }
        // }

        // if (order.outputToken == address(0)) {
        //     (bool sent, ) = order.user.call{value: outputToUser, gas: 2300}("");
        //     require(sent, "Output transfer failed");
        // } else {
        //     require(IERC20(order.outputToken).transfer(order.user, outputToUser), "Output transfer failed");
        // }

        order.executed = true;
        emit LimitOrderExecuted(_orderId, msg.sender, outputAmount, _price);
        return true;
    }

    function cancelLimitOrder(uint256 _orderId) external nonReentrant {
        LimitOrder storage order = orders[_orderId];
        require(msg.sender == order.user, "Not owner");
        require(!order.executed, "Order executed");

        if (order.inputToken == address(0)) {
            (bool sent, ) = msg.sender.call{value: order.inputAmount, gas: 2300}("");
            require(sent, "Refund failed");
        } else {
            require(IERC20(order.inputToken).transfer(msg.sender, order.inputAmount), "Refund failed");
        }

        order.executed = true;
        emit LimitOrderCancelled(_orderId, msg.sender);
    }

    function addRouter(address _router) external onlyOwner {
        require(_router != address(0), "Invalid router");
        whitelistedRouters[_router] = true;
        emit RouterUpdated(_router, true);
    }

    function removeRouter(address _router) external onlyOwner {
        whitelistedRouters[_router] = false;
        emit RouterUpdated(_router, false);
    }

    function updateProtocolFee(uint256 _newFeeBps) external onlyOwner {
        require(_newFeeBps <= MAX_FEE_BPS, "Fee too high");
        protocolFeeBps = _newFeeBps;
        emit ProtocolFeeUpdated(_newFeeBps);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit Paused(_paused);
    }

    receive() external payable {}
}