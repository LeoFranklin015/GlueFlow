// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract TWAPEngine is ReentrancyGuard, Ownable {
    struct TWAPOrder {
        address user;
        address inputToken;
        address outputToken;
        uint256 totalAmount;
        uint256 amountPerChunk;
        uint256 chunksLeft;
        uint256 totalChunks; // Track total chunks for scheduling
        uint256 timeWindow;
        uint256 startTime;
        uint256 endTime;
        uint256 nextExecutionTime;
        address outputReceiver;
        bool isActive;
    }

    mapping(uint256 => TWAPOrder) public orders;
    uint256 public orderCount;
    bool public paused;
    uint256 public constant MAX_FEE_BPS = 50; // 0.5%
    uint256 public protocolFeeBps = 0;

    event TWAPOrderCreated(
        uint256 indexed orderId, 
        address indexed user, 
        address inputToken, 
        address outputToken, 
        uint256 totalAmount, 
        uint256 chunks, 
        uint256 timeWindow
    );
    event TWAPOrderExecuted(
        uint256 indexed orderId, 
        address indexed keeper, 
        uint256 inputAmount,
        uint256 outputAmount
    );
    event TWAPOrderCancelled(
        uint256 indexed orderId, 
        address indexed user, 
        uint256 refundedAmount
    );
    event TWAPOrderCompleted(
        uint256 indexed orderId, 
        address indexed user
    );
    event ProtocolFeeUpdated(uint256 newFeeBps);
    event Paused(bool paused);

    constructor() Ownable(msg.sender) {
    }

    function createTWAP(
        address _inputToken,
        address _outputToken,
        uint256 _totalAmount,
        uint256 _chunks,
        uint256 _timeWindow,
        address _outputReceiver
    ) external payable nonReentrant returns (uint256 orderId) {
        require(!paused, "Contract paused");
        require(_totalAmount > 0, "Invalid amount");
        require(_chunks > 0, "Invalid chunks");
        require(_timeWindow > 0, "Invalid time window");
        require(_inputToken != _outputToken, "Invalid token pair");
        require(_outputReceiver != address(0), "Invalid receiver");
        require(_timeWindow >= _chunks, "Time window must be >= chunks");

        if (_inputToken == address(0x2222222222222222222222222222222222222222)) {
            require(msg.value == _totalAmount, "Incorrect ETH value");
        } else {
            require(IERC20(_inputToken).transferFrom(msg.sender, address(this), _totalAmount), "Transfer failed");
        }

        uint256 amountPerChunk = _totalAmount / _chunks;
        require(amountPerChunk > 0, "Amount too small");

        // Calculate chunk interval and extend end time for latency
        uint256 chunkInterval = _timeWindow / _chunks;
        uint256 latencyBuffer = 15 * _chunks; // 15 seconds per chunk for keeper bot latency
        
        // Extend the end time to accommodate latency while keeping original intervals
        uint256 extendedEndTime = block.timestamp + _timeWindow + latencyBuffer;

        orderId = orderCount++;
        orders[orderId] = TWAPOrder({
            user: msg.sender,
            inputToken: _inputToken,
            outputToken: _outputToken,
            totalAmount: _totalAmount,
            amountPerChunk: amountPerChunk,
            chunksLeft: _chunks,
            totalChunks: _chunks, // Store total chunks for scheduling
            timeWindow: _timeWindow,
            startTime: block.timestamp,
            endTime: extendedEndTime, // Use extended end time for latency
            nextExecutionTime: block.timestamp + chunkInterval,
            outputReceiver: _outputReceiver,
            isActive: true
        });

        emit TWAPOrderCreated(
            orderId, 
            msg.sender, 
            _inputToken, 
            _outputToken, 
            _totalAmount, 
            _chunks, 
            _timeWindow
        );
        return orderId;
    }

    function executeTWAP(
        uint256 _orderId, 
        address _gluexRouter, 
        bytes calldata _gluexCalldata
    ) external nonReentrant returns (bool) {
        require(!paused, "Contract paused");
        TWAPOrder storage order = orders[_orderId];
        require(order.isActive, "Order not active");
        require(order.chunksLeft > 0, "Order completed");
        require(block.timestamp >= order.nextExecutionTime, "Too early");
        require(order.totalAmount >= order.amountPerChunk, "Insufficient funds");

        // if (order.inputToken != address(0x2222222222222222222222222222222222222222)) {
        //     require(IERC20(order.inputToken).approve(_gluexRouter, order.amountPerChunk), "Approval failed");
        // }

        // (bool ok, bytes memory ret) = _gluexRouter.call{
        //     value: (order.inputToken == address(0x2222222222222222222222222222222222222222) ? order.amountPerChunk : 0)
        // }(_gluexCalldata);

        // if (!ok) {
        //     if (ret.length > 0) {
        //         // bubble router's custom error / panic
        //         assembly { revert(add(ret, 32), mload(ret)) }
        //     }
        //     revert("Router call failed");
        // }

        order.totalAmount -= order.amountPerChunk;
        order.chunksLeft -= 1;

        // Calculate next execution time based on remaining chunks
        if (order.chunksLeft > 0) {
            // Calculate which chunk we just executed
            uint256 chunksExecuted = order.totalChunks - order.chunksLeft;
            
            // Calculate the next execution time based on the original schedule
            uint256 chunkInterval = order.timeWindow / order.totalChunks;
            uint256 nextScheduledTime = order.startTime + (chunksExecuted + 1) * chunkInterval;
            
            // Use the scheduled time, but ensure it's not in the past
            order.nextExecutionTime = nextScheduledTime > block.timestamp ? nextScheduledTime : block.timestamp;
            
            // Ensure we don't exceed the extended end time
            if (order.nextExecutionTime > order.endTime) {
                order.nextExecutionTime = order.endTime;
            }
        }

        // Check if order is completed
        if (order.chunksLeft == 0) {
            order.isActive = false;
            emit TWAPOrderCompleted(_orderId, order.user);
        }

        emit TWAPOrderExecuted(_orderId, msg.sender, order.amountPerChunk, 0);
        return true;
    }

    function cancelTWAP(uint256 _orderId) external nonReentrant {
        TWAPOrder storage order = orders[_orderId];
        require(msg.sender == order.user, "Not owner");
        require(order.isActive, "Order not active");
        require(order.chunksLeft > 0, "Order completed");

        uint256 refundAmount = order.totalAmount;
        order.totalAmount = 0;
        order.chunksLeft = 0;
        order.isActive = false;

        if (order.inputToken == address(0x2222222222222222222222222222222222222222)) {
            (bool sent, ) = msg.sender.call{value: refundAmount, gas: 2300}("");
            require(sent, "Refund failed");
        } else {
            require(IERC20(order.inputToken).transfer(msg.sender, refundAmount), "Refund failed");
        }

        emit TWAPOrderCancelled(_orderId, msg.sender, refundAmount);
    }

    function getOrderInfo(uint256 _orderId) external view returns (
        address user,
        address inputToken,
        address outputToken,
        uint256 totalAmount,
        uint256 amountPerChunk,
        uint256 chunksLeft,
        uint256 totalChunks,
        uint256 timeWindow,
        uint256 startTime,
        uint256 endTime,
        uint256 nextExecutionTime,
        address outputReceiver,
        bool isActive
    ) {
        TWAPOrder storage order = orders[_orderId];
        return (
            order.user,
            order.inputToken,
            order.outputToken,
            order.totalAmount,
            order.amountPerChunk,
            order.chunksLeft,
            order.totalChunks,
            order.timeWindow,
            order.startTime,
            order.endTime,
            order.nextExecutionTime,
            order.outputReceiver,
            order.isActive
        );
    }

    function getExecutableOrders() external view returns (uint256[] memory) {
        uint256[] memory executable = new uint256[](orderCount);
        uint256 count = 0;
        
        for (uint256 i = 0; i < orderCount; i++) {
            TWAPOrder storage order = orders[i];
            if (order.isActive && 
                order.chunksLeft > 0 && 
                block.timestamp >= order.nextExecutionTime) {
                executable[count] = i;
                count++;
            }
        }
        
        // Resize array to actual count
        assembly {
            mstore(executable, count)
        }
        
        return executable;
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
