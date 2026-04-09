# QshingGuard

블록체인 화이트리스트 기반 QR URL 검증 시스템입니다.  
PC 관리자 웹에서 URL을 등록/관리하고, 모바일 앱에서 QR 코드를 스캔해 온체인 검증 결과를 PASS/DENY로 표시합니다.

## Overview

QshingGuard는 QR 피싱(큐싱) 대응을 위한 시뮬레이션 프로젝트입니다.

- 스마트 컨트랙트: URL 해시 화이트리스트 관리
- 관리자 웹: URL 등록/삭제, 관리자 권한 관리, 이벤트 로그 조회
- 모바일 앱: QR 스캔 후 URL 검증(읽기 전용 RPC 호출)

검증 흐름:

1. 모바일에서 QR 스캔
2. URL 추출 후 `keccak256(url)` 기반 검증 요청
3. 스마트 컨트랙트의 화이트리스트 상태 조회
4. 등록된 URL이면 PASS, 아니면 DENY

## Features

- Solidity 기반 URL 화이트리스트 검증
- owner/admin 권한 분리
- URL/관리자 변경 이벤트 온체인 로깅
- Hardhat 로컬 네트워크 기반 개발/시연 환경
- MetaMask 연동 관리자 트랜잭션 서명
- Expo 모바일 앱 QR 스캔 및 검증 결과 표시

## Tech Stack

- Smart Contract: Solidity 0.8.20
- Blockchain Dev: Hardhat 2.x
- Web Admin: HTML/CSS/Vanilla JS + Ethers.js v6
- Mobile: React Native + Expo SDK 51
- Runtime: Node.js 18+ / npm

## Project Structure

```text
Qshing_Blockchain/
├─ contracts/
│  └─ QshingGuard.sol
├─ scripts/
│  └─ deploy.js
├─ frontend/
│  ├─ index.html
│  ├─ app.js
│  ├─ config.js
│  ├─ deployedConfig.json
│  └─ QshingGuard.abi.json
├─ mobile/
│  ├─ App.js
│  ├─ package.json
│  ├─ screens/
│  └─ utils/
│     ├─ config.js
│     ├─ blockchain.js
│     └─ deployedConfig.json
├─ hardhat.config.js
└─ package.json
```

## Prerequisites

- Node.js 18 이상
- npm
- MetaMask 브라우저 확장(관리자 웹 트랜잭션용)
- Expo Go 앱(모바일 테스트용)

## Quick Start

루트 의존성 설치:

```bash
npm install
```

모바일 의존성 설치:

```bash
cd mobile
npm install
cd ..
```

## Running the Project

### One-command launcher (Windows)

프로젝트 루트에서 아래처럼 실행하면 주요 절차를 한 번에 시작할 수 있습니다.

```powershell
.\manage
```

또는:

```powershell
.\manage up
```

기본 동작:

- Hardhat 노드 창 실행
- RPC 준비 대기
- 컨트랙트 자동 배포
- 관리자 웹 서버 창 실행
- Expo 모바일 개발 서버 창 실행

추가 명령:

- `./manage infra` : Hardhat 노드 + 배포 + 웹 서버
- `./manage mobile` : Expo만 실행
- `./manage ngrok` : ngrok으로 8545 포트 공개
- `./manage deploy` : 배포만 실행

> PowerShell에서 `./manage`가 바로 안 되면 `./manage.cmd` 또는 `powershell -ExecutionPolicy Bypass -File .\manage.ps1` 를 사용하세요.

아래 4개 단계를 수동으로 실행해도 됩니다.

### 1) Hardhat 노드 실행

```bash
npx hardhat node --hostname 0.0.0.0
```

- 기본 RPC: `http://127.0.0.1:8545`
- Chain ID: `31337`

### 2) 컨트랙트 배포

새 터미널에서:

```bash
npm run deploy
```

배포 스크립트는 다음 파일을 자동 생성/갱신합니다.

- `frontend/deployedConfig.json`
- `frontend/QshingGuard.abi.json`
- `mobile/utils/deployedConfig.json`

### 3) 관리자 웹 실행

```bash
node node_modules/serve/build/main.js frontend --listen 3000
```

브라우저 접속: `http://localhost:3000`

MetaMask 네트워크가 자동 추가되지 않으면 아래 값으로 수동 등록하세요.

- Network Name: Hardhat Local
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency Symbol: ETH

### 4) 모바일 앱 실행

```bash
cd mobile
npx expo start
```

Expo Go에서 QR로 접속합니다.

## Mobile RPC Configuration

모바일이 블록체인 RPC에 접근할 수 있어야 합니다. `mobile/utils/config.js`를 환경에 맞게 설정하세요.

옵션 A: 동일 네트워크(PC와 스마트폰이 같은 Wi-Fi)

- `PC_LOCAL_IP`를 실제 PC IPv4로 변경
- `RPC_URL`을 `http://<PC_LOCAL_IP>:8545` 형태로 사용

옵션 B: 다른 네트워크

- `ngrok http 8545` 실행
- 발급된 HTTPS URL을 `NGROK_URL`에 반영
- `RPC_URL`을 ngrok URL로 사용

## Available Scripts

루트(`package.json`):

- `npm run compile` : Solidity 컴파일
- `npm run test` : Hardhat 테스트 실행
- `npm run node` : Hardhat 노드 실행
- `npm run deploy` : 로컬 네트워크 배포 스크립트 실행

모바일(`mobile/package.json`):

- `npm run start` : Expo 개발 서버 시작
- `npm run android` : Android 실행
- `npm run ios` : iOS 실행

## Contract Summary

주요 컨트랙트: `contracts/QshingGuard.sol`

- `registerURL(string)` : URL 등록 (admin/owner)
- `removeURL(string)` : URL 제거 (admin/owner)
- `verifyURL(string)` : URL 검증 (public view)
- `batchRegisterURLs(string[])` : URL 일괄 등록
- `addAdmin(address)` / `removeAdmin(address)` : 관리자 권한 관리 (owner)
- `transferOwnership(address)` : 소유권 이전 (owner)

## Security Notes

- 로컬 Hardhat 테스트 계정의 프라이빗 키는 개발 전용입니다.
- 실환경 키/시드 문구를 코드나 문서에 저장하지 마세요.
- 본 프로젝트는 데모/포트폴리오 목적의 로컬 시뮬레이션을 전제로 합니다.

## Troubleshooting

- 관리자 웹에서 지갑 연결 실패:
  - Hardhat 노드 실행 상태 확인
  - MetaMask 네트워크가 Chain ID 31337인지 확인

- 모바일에서 검증 요청 실패:
  - `mobile/utils/config.js`의 RPC URL 확인
  - 방화벽/공유기 설정 또는 ngrok URL 유효성 확인

- `deployedConfig.json` 관련 오류:
  - `npm run deploy` 재실행 후 자동 생성 파일 반영 확인

## License

MIT License (`contracts/QshingGuard.sol` SPDX 기준)
