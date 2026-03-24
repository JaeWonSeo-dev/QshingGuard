/**
 * blockchain.js — 블록체인 연동 유틸리티
 *
 * MetaMask 없이 JSON-RPC 직접 호출 방식 사용
 * → 모바일에서 ethers.js polyfill 없이 안정적으로 동작
 */

import { RPC_URL, CONTRACT_ADDRESS } from './config';

// ─────────────────────────────────────────
//  동적 RPC URL (ngrok 등 터널링 지원)
// ─────────────────────────────────────────

let _rpcUrl = RPC_URL; // 기본값은 config.js

/** 런타임에 RPC URL 변경 (AsyncStorage에서 불러온 값 적용) */
export function setRpcUrl(url) {
  _rpcUrl = url || RPC_URL;
}

/** 현재 사용 중인 RPC URL 반환 */
export function getCurrentRpcUrl() {
  return _rpcUrl;
}

// ─────────────────────────────────────────
//  저수준 JSON-RPC 호출 (ethers.js 불필요)
// ─────────────────────────────────────────

let _reqId = 1;

async function rpcCall(method, params = []) {
  const res = await fetch(_rpcUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'ngrok-skip-browser-warning': 'true',  // ngrok 경고 페이지 우회
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: _reqId++, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message);
  return json.result;
}

// ─────────────────────────────────────────
//  ABI 인코딩 (수동 — 외부 의존성 없음)
// ─────────────────────────────────────────

/**
 * keccak256 함수 셀렉터 (4바이트)
 * verifyURL(string)  → 0x27f0a8a4
 * getURLHash(string) → 0xc1cd2df9
 * totalRegistered()  → 0x3ca3d5c1
 * (미리 계산된 값 — Solidity keccak256 기준)
 */
const SELECTORS = {
  verifyURL:        '0x27f0a8a4',
  getURLHash:       '0xc1cd2df9',
  totalRegistered:  '0x3ca3d5c1',
};

/** 문자열을 ABI 인코딩 (dynamic type) */
function encodeString(str) {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(str);
  const len = bytes.length;

  // offset (32 bytes) + length (32 bytes) + data (padded to 32 bytes)
  const offset = '0000000000000000000000000000000000000000000000000000000000000020';
  const lenHex = len.toString(16).padStart(64, '0');

  let dataHex = '';
  for (const b of bytes) dataHex += b.toString(16).padStart(2, '0');
  // 32바이트 단위로 패딩
  const padding = (32 - (len % 32)) % 32;
  dataHex += '00'.repeat(padding);

  return offset + lenHex + dataHex;
}

/** bytes32 결과를 hex 문자열로 변환 */
function decodeBytes32(hex) {
  return hex.startsWith('0x') ? hex : '0x' + hex;
}

/** bool 결과 디코딩 */
function decodeBool(hex) {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  return clean.slice(-1) === '1';
}

/** uint256 결과 디코딩 */
function decodeUint(hex) {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  return parseInt(clean, 16).toString();
}

// ─────────────────────────────────────────
//  Public API
// ─────────────────────────────────────────

/**
 * 블록체인 연결 상태 확인
 */
export async function checkConnection() {
  try {
    await rpcCall('eth_blockNumber');
    return true;
  } catch {
    return false;
  }
}

/**
 * 등록된 URL 총 개수 조회
 */
export async function getTotalRegistered() {
  try {
    const data = SELECTORS.totalRegistered;
    const result = await rpcCall('eth_call', [
      { to: CONTRACT_ADDRESS, data },
      'latest',
    ]);
    return decodeUint(result);
  } catch {
    return '--';
  }
}

/**
 * URL 검증 — 화이트리스트 등록 여부 반환
 * @param {string} url 검증할 URL
 * @returns {Promise<boolean>} true = 안전, false = 위험
 */
export async function verifyURL(url) {
  const data = SELECTORS.verifyURL + encodeString(url);
  const result = await rpcCall('eth_call', [
    { to: CONTRACT_ADDRESS, data },
    'latest',
  ]);
  return decodeBool(result);
}

/**
 * URL의 keccak256 해시 반환
 * @param {string} url
 * @returns {Promise<string>} bytes32 해시 (0x...)
 */
export async function getURLHash(url) {
  const data = SELECTORS.getURLHash + encodeString(url);
  const result = await rpcCall('eth_call', [
    { to: CONTRACT_ADDRESS, data },
    'latest',
  ]);
  return decodeBytes32(result);
}
