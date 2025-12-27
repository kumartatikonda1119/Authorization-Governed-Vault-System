#!/bin/sh
set -euo pipefail

RPC_URL=${BLOCKCHAIN_RPC_URL:-http://blockchain:8545}

echo "Waiting for blockchain at ${RPC_URL}..."
until curl -s --max-time 1 "${RPC_URL}" >/dev/null 2>&1; do
  echo "Blockchain not ready, retrying..."
  sleep 2
done

echo "Compiling contracts"
npm run compile

echo "Deploying contracts"
npx hardhat run scripts/deploy.js --network docker
