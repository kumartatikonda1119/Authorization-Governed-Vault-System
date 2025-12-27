require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");

const { BLOCKCHAIN_RPC_URL, DEPLOYER_PRIVATE_KEY } = process.env;

const sharedAccounts = {
  mnemonic: "test test test test test test test test test test test junk",
};

module.exports = {
  solidity: "0.8.21",
  networks: {
    hardhat: {
      chainId: 31337,
      accounts: sharedAccounts,
    },
    local: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
      accounts: sharedAccounts,
    },
    docker: {
      url: BLOCKCHAIN_RPC_URL || "http://blockchain:8545",
      chainId: 31337,
      accounts: DEPLOYER_PRIVATE_KEY ? [DEPLOYER_PRIVATE_KEY] : sharedAccounts,
    },
  },
  paths: {
    sources: "contracts",
    tests: "tests",
    cache: "cache",
    artifacts: "artifacts",
  },
};
