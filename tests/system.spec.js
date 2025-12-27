const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Authorization-governed vault", function () {
  const buildAuth = (vault, recipient, amount, nonce, deadline) => ({
    vault,
    recipient,
    amount,
    nonce,
    deadline,
  });

  const types = {
    Authorization: [
      { name: "vault", type: "address" },
      { name: "recipient", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "nonce", type: "uint256" },
      { name: "deadline", type: "uint256" },
    ],
  };

  async function signAuth(signer, manager, auth) {
    const domain = {
      name: "AuthorizationManager",
      version: "1",
      chainId: (await ethers.provider.getNetwork()).chainId,
      verifyingContract: manager.target,
    };
    return signer.signTypedData(domain, types, auth);
  }

  let deployer, recipient, stranger;
  let manager, vault;

  beforeEach(async () => {
    [deployer, recipient, stranger] = await ethers.getSigners();

    const Manager = await ethers.getContractFactory("AuthorizationManager");
    manager = await Manager.deploy(deployer.address);
    await manager.waitForDeployment();

    const Vault = await ethers.getContractFactory("SecureVault");
    vault = await Vault.deploy(manager.target);
    await vault.waitForDeployment();
  });

  it("accepts deposits and tracks totals", async () => {
    const tx = await recipient.sendTransaction({
      to: vault.target,
      value: ethers.parseEther("1"),
    });
    await tx.wait();
    expect(await vault.totalDeposited()).to.equal(ethers.parseEther("1"));
  });

  it("withdraws with valid authorization and prevents replay", async () => {
    await deployer.sendTransaction({
      to: vault.target,
      value: ethers.parseEther("2"),
    });

    const auth = buildAuth(
      vault.target,
      recipient.address,
      ethers.parseEther("1"),
      1,
      Math.floor(Date.now() / 1000) + 3600
    );
    const signature = await signAuth(deployer, manager, auth);

    const before = await ethers.provider.getBalance(recipient.address);

    await expect(vault.connect(recipient).withdraw(auth, signature)).to.emit(
      vault,
      "Withdrawal"
    );

    const after = await ethers.provider.getBalance(recipient.address);
    expect(after).to.be.greaterThan(before);

    await expect(
      vault.connect(recipient).withdraw(auth, signature)
    ).to.be.revertedWith("authorization used");
  });

  it("rejects invalid signer", async () => {
    await deployer.sendTransaction({
      to: vault.target,
      value: ethers.parseEther("1"),
    });

    const auth = buildAuth(
      vault.target,
      recipient.address,
      ethers.parseEther("1"),
      2,
      Math.floor(Date.now() / 1000) + 3600
    );
    const signature = await signAuth(stranger, manager, auth);

    await expect(
      vault.connect(recipient).withdraw(auth, signature)
    ).to.be.revertedWith("invalid signer");
  });

  it("rejects expired authorization", async () => {
    await deployer.sendTransaction({
      to: vault.target,
      value: ethers.parseEther("1"),
    });

    const auth = buildAuth(
      vault.target,
      recipient.address,
      ethers.parseEther("1"),
      3,
      Math.floor(Date.now() / 1000) - 1
    );
    const signature = await signAuth(deployer, manager, auth);

    await expect(
      vault.connect(recipient).withdraw(auth, signature)
    ).to.be.revertedWith("authorization expired");
  });
});
