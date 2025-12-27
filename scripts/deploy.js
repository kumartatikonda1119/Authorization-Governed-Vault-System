const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log(`Deploying with ${deployer.address}`);
  console.log(`Network: ${hre.network.name} (chainId ${network.chainId})`);

  const AuthorizationManager = await hre.ethers.getContractFactory(
    "AuthorizationManager"
  );
  const manager = await AuthorizationManager.deploy(deployer.address);
  await manager.waitForDeployment();

  const SecureVault = await hre.ethers.getContractFactory("SecureVault");
  const vault = await SecureVault.deploy(await manager.getAddress());
  await vault.waitForDeployment();

  const result = {
    network: hre.network.name,
    chainId: Number(network.chainId),
    authorizationManager: await manager.getAddress(),
    secureVault: await vault.getAddress(),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  console.log("AuthorizationManager:", result.authorizationManager);
  console.log("SecureVault:", result.secureVault);

  const outDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  const outPath = path.join(outDir, `${hre.network.name}.json`);
  fs.writeFileSync(outPath, JSON.stringify(result, null, 2));
  console.log(`Saved deployment to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
