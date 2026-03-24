window.APP_CONFIG = {
  contractAddress: null,
  localIp: null,
  network: {
    chainId: "0x7A69",
    chainName: "Hardhat Local",
    rpcUrls: ["http://127.0.0.1:8545"],
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  },
};

fetch("./deployedConfig.json")
  .then((r) => r.json())
  .then((cfg) => {
    window.APP_CONFIG.contractAddress = cfg.contractAddress;
    window.APP_CONFIG.localIp = cfg.localIp || null;
    console.log("컨트랙트 주소 로드:", cfg.contractAddress);
    document.dispatchEvent(new Event("configLoaded"));
  })
  .catch(() => {
    console.warn("deployedConfig.json 없음. deploy.js를 먼저 실행하세요.");
    document.dispatchEvent(new Event("configLoaded"));
  });