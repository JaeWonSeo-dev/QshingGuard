const hre = require("hardhat");
const fs  = require("fs");
const os  = require("os");
const path = require("path");

/**
 * 시뮬레이션용 초기 화이트리스트 URL
 */
const INITIAL_WHITELIST = [
  "https://www.google.com",
  "https://www.github.com",
  "https://portal.korea.ac.kr",
  "https://www.naver.com",
  "https://pay.kakao.com",
];

/** PC의 로컬 IPv4 주소 자동 탐지 */
function getLocalIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

async function main() {
  console.log("=================================================");
  console.log("  QshingGuard 스마트 컨트랙트 배포 시작");
  console.log("=================================================\n");

  // 체인 상태 초기화 → 항상 동일한 컨트랙트 주소(nonce=0) 보장
  await hre.network.provider.send("hardhat_reset", []);
  console.log("🔄 체인 상태 초기화 완료\n");

  const [deployer] = await hre.ethers.getSigners();
  const balance    = await hre.ethers.provider.getBalance(deployer.address);
  const localIp    = getLocalIp();

  console.log(`📌 배포 계정  : ${deployer.address}`);
  console.log(`💰 잔액      : ${hre.ethers.formatEther(balance)} ETH`);
  console.log(`🌐 로컬 IP   : ${localIp}\n`);

  // 컨트랙트 배포
  console.log("⏳ QshingGuard 배포 중...");
  const QshingGuard = await hre.ethers.getContractFactory("QshingGuard");
  const qshingGuard = await QshingGuard.deploy();
  await qshingGuard.waitForDeployment();

  const contractAddress = await qshingGuard.getAddress();
  console.log(`✅ 배포 완료 : ${contractAddress}\n`);

  // 초기 화이트리스트 등록
  console.log("📋 초기 화이트리스트 URL 등록 중...");
  const tx = await qshingGuard.batchRegisterURLs(INITIAL_WHITELIST);
  await tx.wait();

  for (const url of INITIAL_WHITELIST) {
    const ok = await qshingGuard.verifyURL(url);
    console.log(`  ${ok ? "✅" : "❌"} ${url}`);
  }

  const total = await qshingGuard.totalRegistered();
  console.log(`\n📊 총 등록된 URL: ${total}개`);

  // ── 프론트엔드 config 저장 ──
  const frontendConfig = {
    contractAddress,
    localIp,
    deployedAt: new Date().toISOString(),
    network:    hre.network.name,
    deployer:   deployer.address,
  };
  const frontendConfigPath = path.join(__dirname, "../frontend/deployedConfig.json");
  fs.writeFileSync(frontendConfigPath, JSON.stringify(frontendConfig, null, 2));
  console.log(`\n📁 웹 설정 파일 저장: frontend/deployedConfig.json`);

  // ── 모바일 config 저장 ──
  const mobileConfig = {
    contractAddress,
    localIp,
    deployedAt: new Date().toISOString(),
  };
  const mobileConfigPath = path.join(__dirname, "../mobile/utils/deployedConfig.json");
  fs.writeFileSync(mobileConfigPath, JSON.stringify(mobileConfig, null, 2));
  console.log(`📁 모바일 설정 파일 저장: mobile/utils/deployedConfig.json`);

  // ── ABI 복사 ──
  const abiSource = path.join(__dirname, "../artifacts/contracts/QshingGuard.sol/QshingGuard.json");
  const abiDest   = path.join(__dirname, "../frontend/QshingGuard.abi.json");
  if (fs.existsSync(abiSource)) {
    const artifact = JSON.parse(fs.readFileSync(abiSource, "utf8"));
    fs.writeFileSync(abiDest, JSON.stringify(artifact.abi, null, 2));
    console.log(`📁 ABI 저장: frontend/QshingGuard.abi.json`);
  }

  console.log("\n=================================================");
  console.log("  배포 완료! 다음 단계를 따라주세요:");
  console.log("=================================================");
  console.log(`  [PC 관리자 웹]  node node_modules/serve/build/main.js frontend --listen 3000`);
  console.log(`  [모바일 앱]     mobile/utils/config.js 에서 PC_LOCAL_IP = '${localIp}' 설정`);
  console.log(`                  cd mobile → npm install → npx expo start`);
  console.log("=================================================\n");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
