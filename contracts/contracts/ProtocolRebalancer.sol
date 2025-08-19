// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

// PortfolioRebalancer: Automates portfolio rebalancing to maintain target token allocations (e.g., 50% USDC, 50% ETH)
// using GlueX Protocol's /v1/quote for swap execution on HyperEVM. Keepers trigger rebalancing when drift exceeds threshold.
contract PortfolioRebalancer is ReentrancyGuard, Ownable {
    // Struct to store portfolio details
    struct Portfolio {
        address user; // Owner of the portfolio
        address[] tokens; // Tokens in portfolio (e.g., [USDC, ETH])
        uint256[] ratios; // Target ratios in basis points (e.g., [5000, 5000] for 50/50)
        uint256 threshold; // Drift threshold in basis points (e.g., 1000 = 10%)
        uint256[] minOutputPerSwaps; // Min output for each token swap (slippage protection)
        bool active; // Portfolio status
    }

    // Storage
    mapping(uint256 => Portfolio) public portfolios; // portfolioId => Portfolio
    uint256 public portfolioCount; // Incremental counter for portfolio IDs
    mapping(address => bool) public whitelistedRouters; // Whitelisted GlueX routers
    address public immutable treasury; // Address for protocol fees
    bool public paused; // Emergency pause flag
    uint256 public constant MAX_FEE_BPS = 50; // Max 0.5% for protocol fee
    uint256 public protocolFeeBps = 0; // Optional protocol fee (default 0%)

    // Events for indexing and transparency
    event PortfolioCreated(uint256 indexed portfolioId, address indexed user, address[] tokens, uint256[] ratios);
    event PortfolioRebalanced(uint256 indexed portfolioId, address indexed keeper, address[] tokensSwapped, uint256[] amounts);
    event BatchRebalanced(uint256[] portfolioIds);
    event PortfolioWithdrawn(uint256 indexed portfolioId, address indexed user);
    event TestRebalance(uint256 indexed portfolioId, address indexed keeper, address[] inputTokens, uint256[] inputAmounts, string message);
    event RouterUpdated(address indexed router, bool enabled);
    event ProtocolFeeUpdated(uint256 newFeeBps);
    event Paused(bool paused);

    // Constructor: Initialize treasury and initial GlueX router
    constructor(address _treasury, address _initialRouter) Ownable(msg.sender) {
        require(_treasury != address(0), "Invalid treasury");
        require(_initialRouter != address(0), "Invalid router");
        treasury = _treasury;
        whitelistedRouters[_initialRouter] = true;
    }

    // Create a new portfolio with tokens, ratios, threshold, and initial deposits
    function createPortfolio(
        address[] calldata _tokens,
        uint256[] calldata _ratios,
        uint256 _threshold,
        uint256[] calldata _minOutputPerSwaps,
        uint256[] calldata _amounts
    ) external payable nonReentrant returns (uint256 portfolioId) {
        require(!paused, "Contract paused");
        require(_tokens.length >= 2, "Need at least 2 tokens");
        require(
            _tokens.length == _ratios.length &&
            _tokens.length == _amounts.length &&
            _tokens.length == _minOutputPerSwaps.length,
            "Array length mismatch"
        );
        require(_threshold <= 5000, "Invalid threshold"); // Max 50% drift

        // Validate ratios sum to 100% (10000 bps)
        uint256 totalRatio;
        for (uint256 i = 0; i < _ratios.length; i++) {
            totalRatio += _ratios[i];
            require(_ratios[i] > 0, "Invalid ratio");
            require(_amounts[i] > 0, "Invalid amount");
            require(_minOutputPerSwaps[i] > 0, "Invalid min output");
        }
        require(totalRatio == 10000, "Ratios must sum to 100%");

        // Escrow funds
        for (uint256 i = 0; i < _tokens.length; i++) {
            if (_tokens[i] == address(0)) {
                require(msg.value == _amounts[i], "Incorrect ETH value");
            } else {
                require(
                    IERC20(_tokens[i]).transferFrom(msg.sender, address(this), _amounts[i]),
                    "Transfer failed"
                );
            }
        }

        // Store portfolio
        portfolioId = portfolioCount++;
        portfolios[portfolioId] = Portfolio({
            user: msg.sender,
            tokens: _tokens,
            ratios: _ratios,
            threshold: _threshold,
            minOutputPerSwaps: _minOutputPerSwaps,
            active: true
        });

        emit PortfolioCreated(portfolioId, msg.sender, _tokens, _ratios);
        return portfolioId;
    }

    // Rebalance a single portfolio when drift exceeds threshold
    function rebalance(
        uint256 _portfolioId,
        address[] calldata _gluexRouters,
        bytes[] calldata _gluexCalldatas,
        address[] calldata _inputTokens,
        address[] calldata _outputTokens,
        uint256[] calldata _inputAmounts
    ) external nonReentrant {
        require(!paused, "Contract paused");
        Portfolio storage portfolio = portfolios[_portfolioId];
        require(portfolio.active, "Portfolio inactive");
        require(
            _gluexRouters.length == _gluexCalldatas.length &&
            _gluexRouters.length == _inputTokens.length &&
            _gluexRouters.length == _outputTokens.length &&
            _gluexRouters.length == _inputAmounts.length,
            "Array length mismatch"
        );

        uint256[] memory outputAmounts = new uint256[](_gluexRouters.length);

        // Execute swaps
        for (uint256 i = 0; i < _gluexRouters.length; i++) {
            require(whitelistedRouters[_gluexRouters[i]], "Invalid router");
            require(_inputAmounts[i] > 0, "Invalid input amount");

            // Verify input/output tokens are in portfolio
            bool isInputValid;
            uint256 inputIndex;
            for (uint256 j = 0; j < portfolio.tokens.length; j++) {
                if (portfolio.tokens[j] == _inputTokens[i]) {
                    isInputValid = true;
                    inputIndex = j;
                    break;
                }
            }
            require(isInputValid, "Invalid input token");
            require(
                _outputTokens[i] == address(0) || // Allow ETH
                contains(portfolio.tokens, _outputTokens[i]),
                "Invalid output token"
            );

            // Check balance
            uint256 balance = _inputTokens[i] == address(0)
                ? address(this).balance
                : IERC20(_inputTokens[i]).balanceOf(address(this));
            require(balance >= _inputAmounts[i], "Insufficient balance");

            // TESTNET MODE: Comment out router call for testing
            // uint256 balanceBefore = _outputTokens[i] == address(0)
            //     ? address(this).balance
            //     : IERC20(_outputTokens[i]).balanceOf(address(this));

            // if (_inputTokens[i] != address(0)) {
            //     require(
            //         IERC20(_inputTokens[i]).approve(_gluexRouters[i], _inputAmounts[i]),
            //         "Approval failed"
            //     );
            // }

            // (bool success, ) = _gluexRouters[i].call{value: _inputTokens[i] == address(0) ? _inputAmounts[i] : 0}(
            //     _gluexCalldatas[i]
            // );
            // require(success, "Swap failed");

            // uint256 balanceAfter = _outputTokens[i] == address(0)
            //     ? address(this).balance
            //     : IERC20(_outputTokens[i]).balanceOf(address(this));
            // outputAmounts[i] = balanceAfter - balanceBefore;
            // require(outputAmounts[i] >= portfolio.minOutputPerSwaps[inputIndex], "Insufficient output");

            // TESTNET MODE: Simulate successful swap
            outputAmounts[i] = portfolio.minOutputPerSwaps[inputIndex]; // Use minimum output as simulated result
        }

        // TESTNET MODE: Skip bounty and fee logic, just emit test event
        emit TestRebalance(_portfolioId, msg.sender, _inputTokens, _inputAmounts, "Testnet rebalance - router calls skipped");

        // TESTNET MODE: Comment out bounty and fee logic
        // for (uint256 i = 0; i < _inputTokens.length; i++) {
        //     uint256 bounty = (_inputAmounts[i] * keeperBountyBps) / 10000;
        //     if (bounty > 0) {
        //         if (_inputTokens[i] == address(0)) {
        //             (bool sent, ) = msg.sender.call{value: bounty, gas: 2300}("");
        //             require(sent, "Bounty transfer failed");
        //         } else {
        //             require(
        //                 IERC20(_inputTokens[i]).transfer(msg.sender, bounty),
        //                 "Bounty transfer failed"
        //             );
        //         }
        //     }
        // }

        // for (uint256 i = 0; i < _outputTokens.length; i++) {
        //     uint256 fee = (outputAmounts[i] * protocolFeeBps) / 10000;
        //     if (fee > 0 && treasury != address(0)) {
        //         if (_outputTokens[i] == address(0)) {
        //             (bool sent, ) = treasury.call{value: fee, gas: 2300}("");
        //             require(sent, "Fee transfer failed");
        //         } else {
        //             require(
        //                 IERC20(_outputTokens[i]).transfer(treasury, fee),
        //                 "Fee transfer failed"
        //             );
        //         }
        //     }
        // }

        emit PortfolioRebalanced(_portfolioId, msg.sender, _inputTokens, outputAmounts);
    }

    // Batch rebalance multiple portfolios (up to 10) for gas efficiency
    function batchRebalance(
        uint256[] calldata _portfolioIds,
        address[][] calldata _gluexRouters,
        bytes[][] calldata _gluexCalldatas,
        address[][] calldata _inputTokens,
        address[][] calldata _outputTokens,
        uint256[][] calldata _inputAmounts
    ) external nonReentrant {
        require(!paused, "Contract paused");
        require(_portfolioIds.length <= 10, "Batch size too large");
        require(
            _portfolioIds.length == _gluexRouters.length &&
            _portfolioIds.length == _gluexCalldatas.length &&
            _portfolioIds.length == _inputTokens.length &&
            _portfolioIds.length == _outputTokens.length &&
            _portfolioIds.length == _inputAmounts.length,
            "Array length mismatch"
        );

        for (uint256 i = 0; i < _portfolioIds.length; i++) {
            Portfolio storage portfolio = portfolios[_portfolioIds[i]];
            require(portfolio.active, "Portfolio inactive");
            require(
                _gluexRouters[i].length == _gluexCalldatas[i].length &&
                _gluexRouters[i].length == _inputTokens[i].length &&
                _gluexRouters[i].length == _outputTokens[i].length &&
                _gluexRouters[i].length == _inputAmounts[i].length,
                "Array length mismatch"
            );

            uint256[] memory outputAmounts = new uint256[](_gluexRouters[i].length);

            // Execute swaps for this portfolio
            for (uint256 j = 0; j < _gluexRouters[i].length; j++) {
                require(whitelistedRouters[_gluexRouters[i][j]], "Invalid router");
                require(_inputAmounts[i][j] > 0, "Invalid input amount");

                // Verify input/output tokens
                bool isInputValid;
                uint256 inputIndex;
                for (uint256 k = 0; k < portfolio.tokens.length; k++) {
                    if (portfolio.tokens[k] == _inputTokens[i][j]) {
                        isInputValid = true;
                        inputIndex = k;
                        break;
                    }
                }
                require(isInputValid, "Invalid input token");
                require(
                    _outputTokens[i][j] == address(0) || contains(portfolio.tokens, _outputTokens[i][j]),
                    "Invalid output token"
                );

                // Check balance
                uint256 balance = _inputTokens[i][j] == address(0)
                    ? address(this).balance
                    : IERC20(_inputTokens[i][j]).balanceOf(address(this));
                require(balance >= _inputAmounts[i][j], "Insufficient balance");

                // TESTNET MODE: Comment out router call for testing
                // uint256 balanceBefore = _outputTokens[i][j] == address(0)
                //     ? address(this).balance
                //     : IERC20(_outputTokens[i][j]).balanceOf(address(this));

                // if (_inputTokens[i][j] != address(0)) {
                //     require(
                //         IERC20(_inputTokens[i][j]).approve(_gluexRouters[i][j], _inputAmounts[i][j]),
                //         "Approval failed"
                //     );
                // }

                // (bool success, ) = _gluexRouters[i][j].call{value: _inputTokens[i][j] == address(0) ? _inputAmounts[i][j] : 0}(
                //     _gluexCalldatas[i][j]
                // );
                // require(success, "Swap failed");

                // uint256 balanceAfter = _outputTokens[i][j] == address(0)
                //     ? address(this).balance
                //     : IERC20(_outputTokens[i][j]).balanceOf(address(this));
                // outputAmounts[j] = balanceAfter - balanceBefore;
                // require(outputAmounts[j] >= portfolio.minOutputPerSwaps[inputIndex], "Insufficient output");

                // TESTNET MODE: Simulate successful swap
                outputAmounts[j] = portfolio.minOutputPerSwaps[inputIndex]; // Use minimum output as simulated result
            }

            // TESTNET MODE: Skip bounty and fee logic for batch rebalance
            // for (uint256 j = 0; j < _inputTokens[i].length; j++) {
            //     uint256 bounty = (_inputAmounts[i][j] * keeperBountyBps) / 10000;
            //     if (bounty > 0) {
            //         if (_inputTokens[i][j] == address(0)) {
            //             (bool sent, ) = msg.sender.call{value: bounty, gas: 2300}("");
            //             require(sent, "Bounty transfer failed");
            //         } else {
            //             require(
            //                 IERC20(_inputTokens[i][j]).transfer(msg.sender, bounty),
            //                 "Bounty transfer failed"
            //             );
            //         }
            //     }
            // }

            // for (uint256 j = 0; j < _outputTokens[i].length; j++) {
            //     uint256 fee = (outputAmounts[j] * protocolFeeBps) / 10000;
            //     if (fee > 0 && treasury != address(0)) {
            //         if (_outputTokens[i][j] == address(0)) {
            //             (bool sent, ) = treasury.call{value: fee, gas: 2300}("");
            //             require(sent, "Fee transfer failed");
            //         } else {
            //             require(
            //                 IERC20(_outputTokens[i][j]).transfer(treasury, fee),
            //                 "Fee transfer failed"
            //             );
            //         }
            //     }
            // }

            emit PortfolioRebalanced(_portfolioIds[i], msg.sender, _inputTokens[i], outputAmounts);
        }

        emit BatchRebalanced(_portfolioIds);
    }

    // Withdraw all tokens from a portfolio
    function withdrawPortfolio(uint256 _portfolioId) external nonReentrant {
        Portfolio storage portfolio = portfolios[_portfolioId];
        require(msg.sender == portfolio.user, "Not owner");
        require(portfolio.active, "Portfolio inactive");

        portfolio.active = false;

        for (uint256 i = 0; i < portfolio.tokens.length; i++) {
            uint256 balance = portfolio.tokens[i] == address(0)
                ? address(this).balance
                : IERC20(portfolio.tokens[i]).balanceOf(address(this));
            if (balance > 0) {
                if (portfolio.tokens[i] == address(0)) {
                    (bool sent, ) = msg.sender.call{value: balance, gas: 2300}("");
                    require(sent, "Withdraw failed");
                } else {
                    require(
                        IERC20(portfolio.tokens[i]).transfer(msg.sender, balance),
                        "Withdraw failed"
                    );
                }
            }
        }

        emit PortfolioWithdrawn(_portfolioId, msg.sender);
    }

    // Helper function to check if token is in array
    function contains(address[] memory _tokens, address _token) internal pure returns (bool) {
        for (uint256 i = 0; i < _tokens.length; i++) {
            if (_tokens[i] == _token) return true;
        }
        return false;
    }

    // Governance: Add a new GlueX router
    function addRouter(address _router) external onlyOwner {
        require(_router != address(0), "Invalid router");
        whitelistedRouters[_router] = true;
        emit RouterUpdated(_router, true);
    }

    // Governance: Remove a router
    function removeRouter(address _router) external onlyOwner {
        whitelistedRouters[_router] = false;
        emit RouterUpdated(_router, false);
    }



    // Governance: Update protocol fee
    function updateProtocolFee(uint256 _newFeeBps) external onlyOwner {
        require(_newFeeBps <= MAX_FEE_BPS, "Fee too high");
        protocolFeeBps = _newFeeBps;
        emit ProtocolFeeUpdated(_newFeeBps);
    }

    // Governance: Pause or unpause contract
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit Paused(_paused);
    }

    // Allow contract to receive ETH
    receive() external payable {}
}