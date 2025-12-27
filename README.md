# Authorization-Governed Vault System

A minimal two-contract system that separates authorization from value custody. `AuthorizationManager` verifies off-chain approvals using EIP-712 and prevents replay; `SecureVault` holds native funds, requests authorization validation, updates internal accounting, and only then transfers value.

## Components

- Authorization verifier: contracts/AuthorizationManager.sol
- Vault: contracts/SecureVault.sol
- Deployment script: scripts/deploy.js
- Tests: tests/system.spec.js
- Docker image entrypoint: docker/entrypoint.sh
- Docker compose: docker-compose.yml

## Authorization design

- Domain: name `AuthorizationManager`, version `1`, chainId from network, verifyingContract = AuthorizationManager address.
- Struct: `(vault, recipient, amount, nonce, deadline)`.
- Identifier: `keccak256(EIP712Encode(struct))`; stored and marked consumed on success.
- Binding: signature ties authorization to vault address and chain, and `verifyAndConsume` requires `msg.sender` to equal `vault`.
- Replay protection: consumed mapping keyed by authorization id; only single successful transition.

## Vault behavior

- Any address may deposit native currency (via `receive`), tracked in `totalDeposited` and `Deposited` event.
- Withdraw flow: recipient calls `withdraw(auth, signature)`. Vault checks vault/recipient/amount, asks manager to `verifyAndConsume`, updates `totalWithdrawn`, then transfers value, emitting `Withdrawal`.
- State updates occur before transfer; reentrancy guarded by `ReentrancyGuard`.

## Local development

1. Requirements: Node 18+, npm.
2. Install: `npm install` (already done if using Docker image build).
3. Tests: `npm test` (runs Hardhat network unit tests).
4. Run a local node: `npm run node` (separate terminal).
5. Deploy locally: `npm run deploy:local` (uses http://127.0.0.1:8545 with default mnemonic). Writes deployments/local.json and logs addresses.

### Example authorization + withdrawal (Hardhat console)

```javascript
const [authorizer, recipient] = await ethers.getSigners();
const manager = await ethers.getContractAt(
  "AuthorizationManager",
  "<managerAddress>"
);
const vault = await ethers.getContractAt("SecureVault", "<vaultAddress>");

const auth = {
  vault: vault.target,
  recipient: recipient.address,
  amount: ethers.parseEther("0.5"),
  nonce: 1n,
  deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
};

const domain = {
  name: "AuthorizationManager",
  version: "1",
  chainId: (await ethers.provider.getNetwork()).chainId,
  verifyingContract: manager.target,
};

const types = {
  Authorization: [
    { name: "vault", type: "address" },
    { name: "recipient", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
};

const signature = await authorizer.signTypedData(domain, types, auth);
await vault.connect(recipient).withdraw(auth, signature);
```

## Dockerized flow

- Build and launch: `docker-compose up --build`.
- Services:
  - `blockchain`: Hardhat node exposed on port 8545.
  - `deployer`: waits for the node, compiles, deploys contracts via `npm run compile` and `npx hardhat run scripts/deploy.js --network docker`.
- Contract addresses are printed in logs and stored inside the container at `/app/deployments/docker.json`.

## Events

- AuthorizationManager: `AuthorizationConsumed(id, vault, recipient, amount, nonce)`
- SecureVault: `Deposited(from, amount, newBalance)`, `Withdrawal(recipient, amount, authorizationId, newBalance)`

## Security considerations

- Authorizations are single-use and expire via `deadline`.
- Authorization is bound to a specific vault address, chainId, recipient, and amount.
- Only the vault itself can consume an authorization, preventing third parties from griefing consumption.
- State is updated before transfers; vault uses `ReentrancyGuard`.

## Configuration

- Optional `.env` values: `BLOCKCHAIN_RPC_URL` (default http://blockchain:8545 for Docker), `DEPLOYER_PRIVATE_KEY` (uses Hardhat mnemonic if omitted). See .env.example for format.
