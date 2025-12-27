// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Address} from "@openzeppelin/contracts/utils/Address.sol";
import {AuthorizationManager} from "./AuthorizationManager.sol";

contract SecureVault is ReentrancyGuard {
    using Address for address payable;

    AuthorizationManager public immutable authorizationManager;

    uint256 public totalDeposited;
    uint256 public totalWithdrawn;

    event Deposited(address indexed from, uint256 amount, uint256 newBalance);
    event Withdrawal(
        address indexed recipient,
        uint256 amount,
        bytes32 indexed authorizationId,
        uint256 newBalance
    );

    constructor(address manager) {
        require(manager != address(0), "manager zero");
        authorizationManager = AuthorizationManager(manager);
    }

    receive() external payable {
        totalDeposited += msg.value;
        emit Deposited(msg.sender, msg.value, address(this).balance);
    }

    function withdraw(
        AuthorizationManager.Authorization calldata auth,
        bytes calldata signature
    ) external nonReentrant {
        require(auth.vault == address(this), "wrong vault");
        require(auth.recipient == msg.sender, "not recipient");
        require(auth.amount > 0, "zero amount");
        require(address(this).balance >= auth.amount, "insufficient vault balance");

        bytes32 authId = authorizationManager.authorizationId(auth);

        bool ok = authorizationManager.verifyAndConsume(auth, signature);
        require(ok, "authorization failed");

        totalWithdrawn += auth.amount;

        payable(auth.recipient).sendValue(auth.amount);

        emit Withdrawal(auth.recipient, auth.amount, authId, address(this).balance);
    }
}
