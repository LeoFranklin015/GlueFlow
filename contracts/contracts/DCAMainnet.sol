// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract DCAEngineMainnet is ReentrancyGuard, Ownable {
    struct DCAOrder {
        address user;
        address inputToken;
        address outputToken;
        uint256 totalAmount;
        uint256 amountPerInstallment;
        uint256 installmentsLeft;
        uint256 intervalSeconds;
        uint256 nextExecutionTime;
        address outputReceiver;
    }

    mapping(uint256 => DCAOrder) public orders;
    uint256 public orderCount;
    bool public paused;
    uint256 public constant MAX_FEE_BPS = 50; // 0.5%
    uint256 public protocolFeeBps = 0;

    event DCAOrderCreated(uint256 indexed orderId, address indexed user, address inputToken, address outputToken, uint256 totalAmount, uint256 installments, uint256 intervalSeconds);
    event DCAOrderExecuted(uint256 indexed orderId, address indexed keeper, uint256 outputAmount);
    event DCAOrderCancelled(uint256 indexed orderId, address indexed user, uint256 refundedAmount);
    event RouterUpdated(address indexed router, bool enabled);
    event TestExecution(uint256 indexed orderId, address indexed keeper, uint256 inputAmount, string message);

    event ProtocolFeeUpdated(uint256 newFeeBps);
    event Paused(bool paused);

    constructor() Ownable(msg.sender) {
    }

    function createDCA(
        address _inputToken,
        address _outputToken,
        uint256 _totalAmount,
        uint256 _installments,
        uint256 _intervalSeconds,
        address _outputReceiver
    ) external payable nonReentrant returns (uint256 orderId) {
        require(!paused, "Contract paused");
        require(_totalAmount > 0, "Invalid amount");
        require(_installments > 0, "Invalid installments");
        require(_intervalSeconds > 0, "Invalid interval");
        require(_inputToken != _outputToken, "Invalid token pair");
        require(_outputReceiver != address(0), "Invalid receiver");

        if (_inputToken == address(0x2222222222222222222222222222222222222222)) {
            require(msg.value == _totalAmount, "Incorrect ETH value");
        } else {
            require(IERC20(_inputToken).transferFrom(msg.sender, address(this), _totalAmount), "Transfer failed");
        }

        uint256 amountPerInstallment = _totalAmount / _installments;
        require(amountPerInstallment > 0, "Amount too small");

        orderId = orderCount++;
        orders[orderId] = DCAOrder({
            user: msg.sender,
            inputToken: _inputToken,
            outputToken: _outputToken,
            totalAmount: _totalAmount,
            amountPerInstallment: amountPerInstallment,
            installmentsLeft: _installments,
            intervalSeconds: _intervalSeconds,
            nextExecutionTime: block.timestamp + _intervalSeconds,
            outputReceiver: _outputReceiver
        });

        emit DCAOrderCreated(orderId, msg.sender, _inputToken, _outputToken, _totalAmount, _installments, _intervalSeconds);
        return orderId;
    }

    function executeDCA(uint256 _orderId, address _gluexRouter, bytes calldata _gluexCalldata)
        external nonReentrant returns (bool) {
            require(!paused, "Contract paused");
            DCAOrder storage order = orders[_orderId];
            require(order.installmentsLeft > 0, "Order completed");
            require(block.timestamp >= order.nextExecutionTime, "Too early");
            require(order.totalAmount >= order.amountPerInstallment, "Insufficient funds");

        if (order.inputToken != address(0x2222222222222222222222222222222222222222)) {
            require(IERC20(order.inputToken).approve(_gluexRouter, order.amountPerInstallment), "Approval failed");
        }

            (bool ok, bytes memory ret) = _gluexRouter.call{
        value: (order.inputToken == address(0x2222222222222222222222222222222222222222) ? order.amountPerInstallment : 0)
    }(_gluexCalldata);

    if (!ok) {
        if (ret.length > 0) {
            // bubble router's custom error / panic
            assembly { revert(add(ret, 32), mload(ret)) }
        }
        revert("Router call failed");
    }

        order.totalAmount -= order.amountPerInstallment;
        order.installmentsLeft -= 1;
        order.nextExecutionTime += order.intervalSeconds;

        emit DCAOrderExecuted(_orderId, msg.sender, order.totalAmount);
        return true;
    }

    function cancelDCA(uint256 _orderId) external nonReentrant {
        DCAOrder storage order = orders[_orderId];
        require(msg.sender == order.user, "Not owner");
        require(order.installmentsLeft > 0, "Order completed");

        uint256 refundAmount = order.totalAmount;
        order.totalAmount = 0;
        order.installmentsLeft = 0;

        if (order.inputToken == address(0x2222222222222222222222222222222222222222)) {
            (bool sent, ) = msg.sender.call{value: refundAmount}("");
            require(sent, "Refund failed");
        } else {
            require(IERC20(order.inputToken).transfer(msg.sender, refundAmount), "Refund failed");
        }

        emit DCAOrderCancelled(_orderId, msg.sender, refundAmount);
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