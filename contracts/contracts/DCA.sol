// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract DCAEngine is ReentrancyGuard, Ownable {
    struct DCAOrder {
        address user;
        address inputToken;
        address outputToken;
        uint256 totalAmount;
        uint256 amountPerInstallment;
        uint256 installmentsLeft;
        uint256 intervalSeconds;
        uint256 nextExecutionTime;
        uint256 minOutputPerSwap;
        address outputReceiver;
    }

    mapping(uint256 => DCAOrder) public orders;
    uint256 public orderCount;
    mapping(address => bool) public whitelistedRouters;
    address public immutable treasury;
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

    constructor(address _treasury, address _initialRouter) Ownable(msg.sender) {
        treasury = _treasury;
        whitelistedRouters[_initialRouter] = true;
    }

    function createDCA(
        address _inputToken,
        address _outputToken,
        uint256 _totalAmount,
        uint256 _installments,
        uint256 _intervalSeconds,
        uint256 _minOutputPerSwap,
        address _outputReceiver
    ) external payable nonReentrant returns (uint256 orderId) {
        require(!paused, "Contract paused");
        require(_totalAmount > 0, "Invalid amount");
        require(_installments > 0, "Invalid installments");
        require(_intervalSeconds > 0, "Invalid interval");
        require(_inputToken != _outputToken, "Invalid token pair");
        require(_minOutputPerSwap > 0, "Invalid min output");
        require(_outputReceiver != address(0), "Invalid receiver");

        if (_inputToken == address(0)) {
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
            minOutputPerSwap: _minOutputPerSwap,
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
        require(whitelistedRouters[_gluexRouter], "Invalid router");
        require(order.totalAmount >= order.amountPerInstallment, "Insufficient funds");

        // TESTNET MODE: Comment out router call for testing
        // uint256 balanceBefore = order.outputToken == address(0)
        //     ? address(this).balance
        //     : IERC20(order.outputToken).balanceOf(address(this));

        // if (order.inputToken != address(0)) {
        //     require(IERC20(order.inputToken).approve(_gluexRouter, order.amountPerInstallment), "Approval failed");
        // }

        // (bool success, ) = _gluexRouter.call{value: order.inputToken == address(0) ? order.amountPerInstallment : 0}(_gluexCalldata);
        // require(success, "Swap failed");

        // uint256 balanceAfter = order.outputToken == address(0)
        //     ? address(this).balance
        //     : IERC20(order.outputToken).balanceOf(address(this));
        // uint256 outputAmount = balanceAfter - balanceBefore;
        // require(outputAmount >= order.minOutputPerSwap, "Insufficient output");

        // TESTNET MODE: Simulate successful swap
        uint256 outputAmount = order.minOutputPerSwap; // Use minimum output as simulated result
        
        // Emit test event to show execution is working
        emit TestExecution(_orderId, msg.sender, order.amountPerInstallment, "Testnet execution - router call skipped");

        // TESTNET MODE: Skip fee and transfer logic, just simulate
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

        // if (order.outputToken == address(0)) {
        //     (bool sent, ) = order.outputReceiver.call{value: outputToUser, gas: 2300}("");
        //     require(sent, "Output transfer failed");
        // } else {
        //     require(IERC20(order.outputToken).transfer(order.outputReceiver, outputToUser), "Output transfer failed");
        // }

        order.totalAmount -= order.amountPerInstallment;
        order.installmentsLeft -= 1;
        order.nextExecutionTime += order.intervalSeconds;

        emit DCAOrderExecuted(_orderId, msg.sender, outputAmount);
        return true;
    }

    function cancelDCA(uint256 _orderId) external nonReentrant {
        DCAOrder storage order = orders[_orderId];
        require(msg.sender == order.user, "Not owner");
        require(order.installmentsLeft > 0, "Order completed");

        uint256 refundAmount = order.totalAmount;
        order.totalAmount = 0;
        order.installmentsLeft = 0;

        if (order.inputToken == address(0)) {
            (bool sent, ) = msg.sender.call{value: refundAmount, gas: 2300}("");
            require(sent, "Refund failed");
        } else {
            require(IERC20(order.inputToken).transfer(msg.sender, refundAmount), "Refund failed");
        }

        emit DCAOrderCancelled(_orderId, msg.sender, refundAmount);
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