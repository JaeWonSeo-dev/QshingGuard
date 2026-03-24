require("@nomicfoundation/hardhat-toolbox");

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    // 로컬 시뮬레이션 네트워크 (npx hardhat node 로 실행)
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337,
    },
    // 모바일 앱 연동용 — 모든 IP에서 접근 허용
    mobile: {
      url: "http://0.0.0.0:8545",
      chainId: 31337,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
