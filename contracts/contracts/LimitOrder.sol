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
        bool executed;
    }

    mapping(uint256 => LimitOrder) public orders;
    uint256 public orderCount;
    bool public paused;

    event LimitOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 inputAmount, uint256 limitPrice, bool isBuy);
    event LimitOrderExecuted(uint256 indexed orderId, address indexed keeper, uint256 price);
    event LimitOrderCancelled(uint256 indexed orderId, address indexed user);
    event RouterUpdated(address indexed router, bool enabled);
    event TestLimitExecution(uint256 indexed orderId, address indexed keeper, uint256 inputAmount, uint256 price, string message);
    event ProtocolFeeUpdated(uint256 newFeeBps);
    event Paused(bool paused);

    constructor() Ownable(msg.sender) {
    }

    function createLimitOrder(
        address _inputToken,
        address _outputToken,
        uint256 _inputAmount,
        uint256 _limitPrice,
        bool _isBuy,
        uint256 _expiryBlock
    ) external payable nonReentrant returns (uint256 orderId) {
        require(!paused, "Contract paused");
        require(_inputAmount > 0, "Invalid amount");
        require(_limitPrice > 0, "Invalid price");
        require(_expiryBlock > block.number, "Invalid expiry");
        require(_inputToken != _outputToken, "Invalid token pair");

        if (_inputToken == address(0x2222222222222222222222222222222222222222)) {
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
        require(order.inputAmount > 0, "No funds");

        if (order.isBuy) {
            require(_price <= order.limitPrice, "Price above limit");
        } else {
            require(_price >= order.limitPrice, "Price below limit");
        }

        if (order.inputToken != address(0x2222222222222222222222222222222222222222)) {
            require(IERC20(order.inputToken).approve(_gluexRouter, order.inputAmount), "Approval failed");
        }

        (bool ok, bytes memory ret) = _gluexRouter.call{
            value: (order.inputToken == address(0x2222222222222222222222222222222222222222) ? order.inputAmount : 0)
        }(_gluexCalldata);

        if (!ok) {
            if (ret.length > 0) {
                // bubble router's custom error / panic
                assembly { revert(add(ret, 32), mload(ret)) }
            }
            revert("Router call failed");
        }

        order.executed = true;
        emit LimitOrderExecuted(_orderId, msg.sender, _price);
        return true;
    }

    function cancelLimitOrder(uint256 _orderId) external nonReentrant {
        LimitOrder storage order = orders[_orderId];
        require(msg.sender == order.user, "Not owner");
        require(!order.executed, "Order executed");

        if (order.inputToken == address(0x2222222222222222222222222222222222222222)) {
            (bool sent, ) = msg.sender.call{value: order.inputAmount, gas: 2300}("");
            require(sent, "Refund failed");
        } else {
            require(IERC20(order.inputToken).transfer(msg.sender, order.inputAmount), "Refund failed");
        }

        order.executed = true;
        emit LimitOrderCancelled(_orderId, msg.sender);
    }

    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit Paused(_paused);
    }

    receive() external payable {}
}