/**
 * config.js — 모바일 앱 블록체인 설정
 *
 * ────────────────────────────────────────────
 * ⚠️  PC_LOCAL_IP 를 반드시 본인 PC의 로컬 IP로 변경하세요!
 *
 * 확인 방법:
 *   Windows : 터미널에서 ipconfig → IPv4 주소 (예: 192.168.1.100)
 *   Mac/Linux: 터미널에서 ifconfig → inet 주소
 *
 * 주의: 'localhost' 또는 '127.0.0.1'은 휴대폰에서 동작하지 않습니다.
 *       반드시 실제 PC의 IP 주소를 입력해야 합니다.
 * ────────────────────────────────────────────
 */

// ← 본인 PC의 IPv4 주소로 변경
export const PC_LOCAL_IP = '172.30.1.30';

// ngrok 터널 URL (ngrok http 8545 실행 후 나오는 URL로 교체)
export const NGROK_URL = 'https://784b-121-171-221-120.ngrok-free.app';

export const RPC_URL = NGROK_URL;

// deploy.js 실행 후 자동으로 채워집니다
import deployedConfig from './deployedConfig.json';
export const CONTRACT_ADDRESS = deployedConfig.contractAddress;

// QshingGuard 스마트 컨트랙트 ABI (읽기 전용 함수만 포함)
export const CONTRACT_ABI = [
  'function verifyURL(string calldata url) external view returns (bool)',
  'function getURLHash(string calldata url) external pure returns (bytes32)',
  'function totalRegistered() external view returns (uint256)',
  'function owner() external view returns (address)',
];
