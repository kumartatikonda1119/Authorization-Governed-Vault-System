// SPDX-License-Identifier: MIT
pragma solidity ^0.8.21;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract AuthorizationManager is EIP712, Ownable {
    using ECDSA for bytes32;

    struct Authorization {
        address vault;
        address recipient;
        uint256 amount;
        uint256 nonce;
        uint256 deadline;
    }

    event AuthorizationConsumed(
        bytes32 indexed authorizationId,
        address indexed vault,
        address indexed recipient,
        uint256 amount,
        uint256 nonce
    );

    // Track already-used authorizations to prevent replay.
    mapping(bytes32 => bool) private consumed;

    address public immutable authorizer;

    bytes32 private constant AUTHORIZATION_TYPEHASH =
        keccak256(
            "Authorization(address vault,address recipient,uint256 amount,uint256 nonce,uint256 deadline)"
        );

    constructor(address _authorizer)
        EIP712("AuthorizationManager", "1")
        Ownable(_authorizer)
    {
        require(_authorizer != address(0), "authorizer zero");
        authorizer = _authorizer;
    }

    function isConsumed(bytes32 authId) external view returns (bool) {
        return consumed[authId];
    }

    function authorizationId(Authorization calldata auth)
        public
        view
        returns (bytes32)
    {
        bytes32 structHash = keccak256(
            abi.encode(
                AUTHORIZATION_TYPEHASH,
                auth.vault,
                auth.recipient,
                auth.amount,
                auth.nonce,
                auth.deadline
            )
        );
        return _hashTypedDataV4(structHash);
    }

    function verifyAndConsume(Authorization calldata auth, bytes calldata signature)
        external
        returns (bool)
    {
        require(msg.sender == auth.vault, "caller not vault");
        require(block.timestamp <= auth.deadline, "authorization expired");

        bytes32 digest = authorizationId(auth);
        require(!consumed[digest], "authorization used");

        address recovered = ECDSA.recover(digest, signature);
        require(recovered == authorizer, "invalid signer");

        consumed[digest] = true;

        emit AuthorizationConsumed(digest, auth.vault, auth.recipient, auth.amount, auth.nonce);
        return true;
    }
}
