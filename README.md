# 🛡️ QshingGuard — 블록체인 기반 큐싱(Qshing) 방지 시스템

> **참고 논문**: "큐싱(Qshing) 피해방지를 위한 DID 기반 QR Code 검증기법 제안"
> (서재원, 신운섭, 김기형 저)
>
> **Last Updated**: 2026-03-05

---

## 📌 프로젝트 개요

QR 코드를 통한 피싱 공격(큐싱)을 블록체인 화이트리스트 방식으로 방지하는 시뮬레이션 시스템입니다.

### 핵심 로직

```
[모바일] QR 스캔 → URL 추출 → keccak256 해시 → 블록체인 조회 → PASS / DENY
[PC 웹]  관리자 로그인 → URL 등록/삭제 → MetaMask 서명 → 온체인 기록
```

| 결과 | 조건 | 동작 |
|------|------|------|
| ✅ PASS | 스마트 컨트랙트 화이트리스트에 등록된 URL | 접속 허용 |
| 🚫 DENY | 미등록 URL | 접속 차단 경고 |

### 역할 분리 아키텍처

```
┌─────────────────────────────────────────────────────┐
│               Hardhat 로컬 블록체인                   │
│         (http://127.0.0.1:8545, Chain ID: 31337)     │
└──────────────────┬──────────────────────────────────┘
                   │ JSON-RPC
         ┌─────────┴──────────┐
         │                    │
┌────────▼────────┐  ┌────────▼──────────────┐
│  PC 관리자 웹   │  │    모바일 앱 (Expo)    │
│  (localhost:    │  │    스마트폰에서 실행   │
│   3000)         │  │    QR 코드 스캔 전용  │
│                 │  │                       │
│ • URL 등록/삭제 │  │ • QR 바코드 스캔      │
│ • 관리자 관리   │  │ • 블록체인 직접 조회  │
│ • 이벤트 로그   │  │ • PASS / DENY 판정   │
│ • MetaMask 연동 │  │ • MetaMask 불필요     │
└─────────────────┘  └───────────────────────┘
         △                    △
         │                    │ ngrok 터널 (외부 네트워크 경유)
         └────────────────────┘
              (PC 와 스마트폰이 다른 망일 때)
```

---

## 🏗️ 기술 스택

| 레이어 | 기술 |
|--------|------|
| Smart Contract | Solidity 0.8.20 |
| 개발/테스트 환경 | Hardhat 2.x |
| 로컬 블록체인 | Hardhat Network (Chain ID: 31337, port 8545) |
| PC 관리자 웹 | HTML5, CSS3, Vanilla JS, Ethers.js v6 |
| 웹 정적 서버 | serve (npm 패키지) |
| 모바일 앱 | React Native (Expo SDK ~51) |
| QR 스캔 | expo-camera ~15 (바코드 스캔) |
| 모바일 Web3 | Raw JSON-RPC fetch (MetaMask 불필요) |
| PC 지갑 | MetaMask 브라우저 확장 |
| 외부 터널 | ngrok (모바일이 외부망일 때) |
| 빌드/실행 관리 | Node.js 18+, npm |

---

## 📁 프로젝트 구조

```
Qshing_Blockchain/
├── contracts/
│   └── QshingGuard.sol             # 스마트 컨트랙트 (핵심 로직)
├── scripts/
│   └── deploy.js                   # 배포 + 초기 URL 등록 자동화
├── hardhat.config.js               # Hardhat 네트워크 설정
├── package.json                    # 루트 의존성 (hardhat, ethers 등)
├── frontend/                       # PC 관리자 웹 대시보드
│   ├── index.html                  # 5탭 관리자 UI
│   ├── style.css                   # 다크 테마 스타일시트
│   ├── app.js                      # Ethers.js 기반 전체 로직
│   ├── config.js                   # deployedConfig 로드 → APP_CONFIG 세팅
│   ├── deployedConfig.json         # deploy.js 실행 후 자동 생성
│   └── QshingGuard.abi.json        # deploy.js 실행 후 자동 생성
└── mobile/                         # 모바일 앱 (React Native Expo)
    ├── App.js                      # 앱 진입점 (내비게이션 스택)
    ├── app.json                    # Expo 앱 메타 설정
    ├── package.json                # 모바일 전용 의존성
    ├── screens/
    │   ├── HomeScreen.js           # 연결 상태 + 스캔 시작 버튼
    │   ├── ScanScreen.js           # QR 카메라 스캔 화면
    │   └── ResultScreen.js         # PASS / DENY 결과 화면
    └── utils/
        ├── config.js               # RPC URL (ngrok/localIP), ABI 설정
        ├── blockchain.js           # JSON-RPC 블록체인 연동 함수
        └── deployedConfig.json     # deploy.js 실행 후 자동 생성
```

---

## 🔧 사용된 도구 상세 설명

### 1. Hardhat

| 항목 | 내용 |
|------|------|
| **역할** | 이더리움 스마트 컨트랙트 개발·컴파일·테스트·로컬 배포 프레임워크 |
| **사용 위치** | 루트 프로젝트 (`hardhat.config.js`, `contracts/`, `scripts/`) |
| **주요 기능** | ① Solidity 컴파일(`npx hardhat compile`) ② 로컬 블록체인 노드 실행(`npx hardhat node`) ③ 배포 스크립트 실행(`npx hardhat run`) |
| **포트** | 8545 (JSON-RPC) |
| **Chain ID** | 31337 |
| **테스트 계정** | 20개 계정, 각 10,000 ETH 자동 지급 |
| **특징** | `hardhat_reset`으로 항상 동일한 컨트랙트 주소(`0x5FbDB2...`) 보장 |

```powershell
# 로컬 블록체인 실행 (다른 모든 작업의 전제 조건)
npx hardhat node --hostname 0.0.0.0

# --hostname 0.0.0.0 : 로컬뿐만 아니라 같은 네트워크 기기(스마트폰)도 접속 가능하게 함
```

---

### 2. Solidity (QshingGuard.sol)

| 항목 | 내용 |
|------|------|
| **역할** | URL 화이트리스트 관리 스마트 컨트랙트 언어 |
| **사용 위치** | `contracts/QshingGuard.sol` |
| **버전** | `pragma solidity ^0.8.20` |
| **핵심 기능** | URL을 `keccak256` 해시로 변환 후 `mapping(bytes32 => bool)`에 저장·조회 |
| **접근 제어** | `owner` / `admin` 이중 권한 계층 |
| **이벤트 로그** | `URLRegistered`, `URLRemoved`, `AdminAdded`, `AdminRemoved`, `OwnershipTransferred` |
| **Custom Errors** | Solidity 0.8+ `revert NotOwner()` — 일반 `require`보다 가스 절약 |

```solidity
// URL 검증 핵심 로직 — 누구나 무료 호출 가능 (view 함수)
function verifyURL(string calldata url) external view returns (bool) {
    return whitelistedURLs[keccak256(abi.encodePacked(url))];
}
```

---

### 3. Ethers.js v6

| 항목 | 내용 |
|------|------|
| **역할** | 자바스크립트에서 이더리움 블록체인과 통신하는 라이브러리 |
| **사용 위치** | `frontend/app.js` (CDN 로드) |
| **버전** | v6 |
| **사용 방식** | PC 관리자 웹에서만 사용 / 모바일은 Raw JSON-RPC fetch 사용 |
| **주요 API** | `JsonRpcProvider` (읽기), `BrowserProvider` + `Signer` (쓰기/MetaMask), `Contract.queryFilter()` (이벤트 조회) |

```javascript
// 읽기 전용 (MetaMask 불필요)
const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');
const contract = new ethers.Contract(address, ABI, provider);

// 쓰기 (MetaMask 서명 필요)
const browserProvider = new ethers.BrowserProvider(window.ethereum);
const signer          = await browserProvider.getSigner();
const writeContract   = new ethers.Contract(address, ABI, signer);
await writeContract.registerURL(url);
```

---

### 4. MetaMask

| 항목 | 내용 |
|------|------|
| **역할** | PC 브라우저에서 이더리움 트랜잭션 서명 (지갑 역할) |
| **사용 위치** | PC 관리자 웹 (`frontend/app.js` → `window.ethereum`) |
| **사용 시점** | URL 등록/삭제, 관리자 추가/제거, 소유권 이전 등 **상태를 변경하는 모든 트랜잭션** |
| **필요 설정** | Hardhat 로컬 네트워크 추가 + 배포자 계정 Private Key 가져오기 |
| **모바일에서** | 불필요 — `verifyURL()`은 읽기 함수이므로 서명 없이 JSON-RPC fetch로 직접 호출 |

메타마스크 네트워크 설정값:
```
네트워크 이름 : Hardhat Local
RPC URL       : http://127.0.0.1:8545
Chain ID      : 31337
통화 기호     : ETH
```

배포자 계정 Private Key (테스트 전용 — 실제 자산 절대 사용 금지):
```
0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

---

### 5. serve (npm)

| 항목 | 내용 |
|------|------|
| **역할** | `frontend/` 폴더를 HTTP 정적 파일 서버로 서빙 |
| **사용 위치** | 루트 프로젝트 (`node_modules/serve`) |
| **사용 이유** | `file://` 프로토콜로 HTML을 열면 MetaMask(`window.ethereum`)가 동작하지 않음. 반드시 `http://`로 접속해야 함 |
| **포트** | 3000 (기본값) |

```powershell
# frontend 폴더를 포트 3000으로 서빙
node node_modules/serve/build/main.js frontend --listen 3000

# 브라우저에서 접속
# http://localhost:3000
```

---

### 6. ngrok

| 항목 | 내용 |
|------|------|
| **역할** | 로컬 포트(8545)를 외부 HTTPS URL로 터널링 |
| **사용 위치** | `mobile/utils/config.js` 의 `NGROK_URL` 상수 |
| **사용 시점** | PC와 스마트폰이 **다른 네트워크**에 있거나 와이파이 접속이 불안정할 때 |
| **동작 원리** | `localhost:8545` → `https://xxxx.ngrok-free.app` 로 외부 접근 가능하게 변환 |
| **같은 와이파이일 때** | ngrok 불필요, `PC_LOCAL_IP:8545` 직접 사용 가능 |

```powershell
# ngrok 실행 (별도 터미널)
C:\ngrok\ngrok.exe http 8545

# 출력된 Forwarding URL을 mobile/utils/config.js 에 입력
# 예: https://3678-121-171-221-120.ngrok-free.app
```

`mobile/utils/config.js` 에서 URL 교체:
```javascript
const NGROK_URL = 'https://3678-xxxx-xxxx.ngrok-free.app';  // ← ngrok 출력 URL로 교체
```

> ⚠️ ngrok 무료 플랜은 세션 재시작 시 URL이 바뀝니다. 재시작 후 반드시 `config.js`를 업데이트하세요.

---

### 7. React Native + Expo

| 항목 | 내용 |
|------|------|
| **역할** | 크로스플랫폼 모바일 앱 프레임워크 (Android/iOS 동시 지원) |
| **사용 위치** | `mobile/` 폴더 전체 |
| **SDK 버전** | Expo SDK ~51 |
| **주요 패키지** | `expo-camera` (QR 스캔), `@react-navigation/native` (화면 전환), `expo-status-bar` |
| **실행 방법** | `Expo Go` 앱으로 개발 서버 QR 스캔 → 즉시 앱 실행 (빌드 불필요) |
| **Web3 방식** | Ethers.js 없이 `fetch()`로 JSON-RPC 직접 호출 → 번들 크기 감소 |

```javascript
// 모바일에서 블록체인 조회 (blockchain.js)
const response = await fetch(RPC_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    jsonrpc: '2.0', id: 1,
    method: 'eth_call',
    params: [{ to: CONTRACT_ADDRESS, data: encodedCallData }, 'latest']
  })
});
```

---

### 8. Node.js / npm

| 항목 | 내용 |
|------|------|
| **역할** | 자바스크립트 런타임 + 패키지 관리자 |
| **사용 위치** | 루트 프로젝트 (Hardhat 실행), `mobile/` (Expo 실행) |
| **최소 버전** | Node.js 18 LTS 이상 권장 |
| **루트 패키지** | `hardhat`, `@nomicfoundation/hardhat-toolbox`, `ethers`, `serve` |
| **모바일 패키지** | `expo`, `expo-camera`, `@react-navigation/*`, `react-native` |

---

### 9. ADB (Android Debug Bridge)

| 항목 | 내용 |
|------|------|
| **역할** | PC에서 Android 기기에 명령 전송, 앱 배포, 디버깅 |
| **사용 위치** | 개발 환경 (Android 기기로 실제 테스트 시) |
| **주요 명령어** | `adb devices` (연결 기기 확인), `adb reverse tcp:8545 tcp:8545` (포트 역방향 포워딩) |
| **활용** | USB 연결 후 `adb reverse`를 사용하면 스마트폰에서 `localhost:8545`로 PC 블록체인에 직접 접근 가능 (ngrok 불필요) |

```powershell
# USB 연결된 기기 확인
adb devices

# 포트 역방향 포워딩 (스마트폰의 localhost:8545 = PC 블록체인)
adb reverse tcp:8545 tcp:8545

# 이후 mobile/utils/config.js 에서 RPC URL을
# 'http://127.0.0.1:8545' 로 사용 가능 (ngrok 불필요)
```

---

## 🚀 사용 방법 (전체 실행 순서)

> 아래 순서를 **반드시** 지켜야 합니다. Hardhat 노드가 실행되어 있어야 이후 모든 단계가 동작합니다.

### 사전 준비

1. [Node.js 18 LTS](https://nodejs.org) 설치
2. [MetaMask 브라우저 확장](https://metamask.io) 설치
3. (선택) [ngrok](https://ngrok.com/download) 설치 → `C:\ngrok\ngrok.exe`
4. 스마트폰에 [Expo Go](https://expo.dev/go) 앱 설치

---

### STEP 1 — 의존성 설치

```powershell
# 루트 프로젝트 의존성 (Hardhat, ethers, serve 등)
cd "C:\Sjw_dev\Coding\Qshing_Blockchain"
npm install

# 모바일 앱 의존성
cd mobile
npm install
cd ..
```

---

### STEP 2 — 스마트 컨트랙트 컴파일

```powershell
npx hardhat compile
```

성공 시 `artifacts/contracts/QshingGuard.sol/QshingGuard.json` 생성됨.

---

### STEP 3 — 로컬 블록체인 노드 실행

```powershell
# [터미널 1] — 계속 켜두어야 함
npx hardhat node --hostname 0.0.0.0
```

출력 예시:
```
Started HTTP and WebSocket JSON-RPC server at http://0.0.0.0:8545/

Accounts
========
Account #0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
...
```

> ⚠️ 이 계정 정보는 테스트 전용입니다. 절대 실제 자산에 사용하지 마세요.

---

### STEP 4 — MetaMask 설정 (PC 웹 관리자용)

**네트워크 추가**: MetaMask > 네트워크 추가 > 수동으로 추가
- 네트워크 이름: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- 통화 기호: `ETH`

**배포자 계정 가져오기**: MetaMask > 계정 추가 > 계정 가져오기 > Private Key 붙여넣기
```
0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

---

### STEP 5 — 스마트 컨트랙트 배포

```powershell
# [터미널 2]
npx hardhat run scripts/deploy.js --network localhost
```

출력 예시:
```
📌 배포 계정  : 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
💰 잔액       : 10000.0 ETH
🌐 로컬 IP    : 192.168.1.100     ← 모바일 앱에 이 IP를 사용

✅ 배포 완료  : 0x5FbDB2315678afecb367f032d93F642f64180aa3

📋 등록된 URL 목록:
  ✅ https://www.google.com
  ✅ https://www.github.com
  ✅ https://portal.korea.ac.kr
  ✅ https://www.naver.com
  ✅ https://pay.kakao.com
📊 총 등록된 URL: 5개

📁 웹 설정 파일 저장: frontend/deployedConfig.json
📁 모바일 설정 파일 저장: mobile/utils/deployedConfig.json
📁 ABI 저장: frontend/QshingGuard.abi.json
```

---

### STEP 6 — PC 관리자 웹 실행

```powershell
# [터미널 3]
node node_modules/serve/build/main.js frontend --listen 3000
```

브라우저에서 `http://localhost:3000` 접속 → 우상단 **MetaMask 연결** 클릭

---

### STEP 7 — 모바일 네트워크 설정 (상황에 따라 선택)

#### 방법 A — 같은 와이파이 (권장)

`mobile/utils/config.js` 파일에서 STEP 5 출력의 `🌐 로컬 IP` 값으로 수정:
```javascript
const PC_LOCAL_IP = '192.168.1.100';   // ← deploy 출력의 실제 IP로 변경
```
> PC와 스마트폰이 **반드시 같은 Wi-Fi**여야 합니다.

#### 방법 B — 다른 네트워크 / ngrok 사용

```powershell
# [터미널 4] ngrok 실행
C:\ngrok\ngrok.exe http 8545
```

출력된 `https://xxxx.ngrok-free.app` URL을 복사하여 `mobile/utils/config.js` 에 입력:
```javascript
const NGROK_URL = 'https://3678-xxxx-xxxx.ngrok-free.app';  // 실제 URL로 교체
```

#### 방법 C — USB 연결 (ADB)

```powershell
adb reverse tcp:8545 tcp:8545
```

`mobile/utils/config.js` 에서 `PC_LOCAL_IP = '127.0.0.1'` 로 설정.

---

### STEP 8 — 모바일 앱 실행

```powershell
# [터미널 5]
cd mobile
npx expo start
```

터미널에 QR 코드가 출력되면:
- **Android**: Expo Go 앱 실행 → 홈에서 "Scan QR code"
- **iOS**: 기본 카메라 앱으로 QR 코드 스캔

앱이 로드되면 홈 화면에서 "✅ 블록체인 연결됨" 확인.

---

## 🖥️ PC 관리자 웹 — 화면별 사용 가이드

### 📊 대시보드 탭

| 항목 | 설명 |
|------|------|
| 등록 URL 수 | 현재 화이트리스트에 살아있는 URL 총 개수 |
| 현재 블록 | Hardhat 로컬 체인의 최신 블록 번호 |
| 관리자 수 | AdminAdded/Removed 이벤트로 계산한 현재 관리자 수 |
| 로컬 IP | deployedConfig.json에 저장된 PC IP |
| 컨트랙트 주소 | 배포된 컨트랙트 주소 (클릭 시 복사) |
| 오너 | 현재 컨트랙트 소유자 주소 |
| 내 역할 | 연결된 MetaMask 계정의 권한 (오너 / 관리자 / 일반) |

우상단 **새로고침** 버튼으로 수동 갱신 가능.

---

### 🔗 URL 관리 탭

#### URL 등록
1. 입력창에 등록할 URL 입력 (예: `https://example.com`)
2. **등록** 버튼 클릭 또는 Enter
3. MetaMask 팝업에서 **확인** 클릭
4. "✅ 등록 완료" 메시지 확인
5. 하단 URL 목록에 즉시 반영됨

#### URL 삭제
1. 삭제할 URL 입력
2. **삭제** 버튼 클릭 → MetaMask 서명
3. URL 목록에서 제거됨

#### URL 검증 (읽기 전용, MetaMask 불필요)
1. 검증할 URL 입력
2. **검증** 버튼 클릭
3. `✅ 등록됨 (안전)` 또는 `🚫 미등록 (위험)` + keccak256 해시 표시

#### URL 목록
- 검색창에 입력하면 실시간 필터링
- 각 항목의 **복사** 버튼으로 URL 클립보드 복사
- (MetaMask 연결 시) **삭제** 버튼으로 목록에서 직접 제거

---

### 🌐 네트워크 탭

| 항목 | 설명 |
|------|------|
| 현재 블록 번호 | 가장 최근 마이닝된 블록 |
| 가스 가격 | 현재 네트워크 가스 가격 (Gwei) |
| 블록 가스 한도 | 블록 당 최대 가스 사용량 |
| 최신 블록 Tx 수 | 가장 최근 블록의 트랜잭션 수 |
| 최신 블록 시각 | 블록 타임스탬프 (로컬 시간 변환) |
| 연결 상태 | 노드 연결 여부 |
| 계정 목록 | Hardhat 테스트 계정 20개 + ETH 잔액 |

탭 진입 시 자동으로 최신 데이터 로드. **새로고침** 버튼으로 수동 갱신.

---

### 👥 관리자 탭

#### 관리자 목록 조회
- `AdminAdded` / `AdminRemoved` 이벤트를 블록 순서대로 재계산하여 현재 관리자 Set 표시
- 오너는 보라색 `🟣 오너` 배지, 일반 관리자는 파란색 `🔵 관리자` 배지

#### 관리자 추가 (오너 계정만 가능)
1. 추가할 지갑 주소 입력
2. **관리자 추가** 버튼 → MetaMask 서명

#### 관리자 제거 (오너 계정만 가능)
1. 제거할 지갑 주소 입력
2. **관리자 제거** 버튼 → MetaMask 서명

#### 소유권 이전 (오너 계정만 가능)
1. 새 오너 주소 입력
2. **소유권 이전** 버튼 클릭
3. ⚠️ 확인창에서 **주소를 반드시 재확인** 후 진행 (되돌릴 수 없음)
4. MetaMask 서명 → OwnershipTransferred 이벤트 발생

---

### 📋 이벤트 로그 탭

| 필터 값 | 표시 이벤트 |
|---------|------------|
| 전체 | URLRegistered + URLRemoved + AdminAdded + AdminRemoved |
| URL 등록 | URLRegistered만 |
| URL 삭제 | URLRemoved만 |
| 관리자 변경 | AdminAdded + AdminRemoved |

각 이벤트 카드에는 이벤트 타입, 블록 번호, 트랜잭션 해시(앞 10자), 등록자 주소, 타임스탬프가 표시됩니다.

---

## 📱 모바일 앱 — 화면별 사용 가이드

### 🏠 홈 화면
1. 앱 실행 시 자동으로 블록체인 연결 확인
2. `✅ 블록체인 연결됨` + 컨트랙트 주소 + 등록 URL 수 표시
3. **QR 코드 스캔 시작** 버튼 터치

### 📷 스캔 화면
1. 카메라 화면이 자동 활성화됨 (처음 실행 시 카메라 권한 허용 필요)
2. QR 코드에 카메라를 향하면 자동 인식
3. QR 코드 인식과 동시에 블록체인 `verifyURL()` 호출
4. 결과 화면으로 자동 전환

> 카메라 권한 거부 시: 스마트폰 설정 > 앱 > Expo Go > 권한 > 카메라 허용

### ✅ 결과 화면

| 결과 | 색상 | 의미 | 다음 행동 |
|------|------|------|----------|
| PASS ✅ | 🟢 녹색 | 화이트리스트에 등록된 안전한 URL | 접속 가능 |
| DENY 🚫 | 🔴 빨간색 | 미등록 URL, 피싱 의심 | 접속 차단 권고 |
| Error ⚫ | 회색 | 네트워크 오류 | 연결 상태 확인 |

**다시 스캔** 버튼으로 스캔 화면으로 복귀.

---

## 🎯 전체 시연 시나리오 (발표용)

```
[PC 준비]
1. 터미널1: npx hardhat node --hostname 0.0.0.0
2. 터미널2: npx hardhat run scripts/deploy.js --network localhost
3. 터미널3: node node_modules/serve/build/main.js frontend --listen 3000
4. 브라우저 → http://localhost:3000 → MetaMask 연결 (Account #0)

[스마트폰 준비]
5. (같은 와이파이) mobile/utils/config.js 의 PC_LOCAL_IP 확인
   또는 (다른 망) ngrok 실행 후 NGROK_URL 업데이트
6. 터미널4: cd mobile && npx expo start
7. Expo Go 앱으로 터미널 QR 스캔 → 앱 실행
8. 홈 화면 "✅ 블록체인 연결됨" 확인

[시연 흐름]
9.  [PC 웹] URL 관리 탭 → "https://demo-safe.com" 등록 → MetaMask 서명
10. [모바일] "https://demo-safe.com" QR 스캔 → ✅ PASS (녹색 화면)
11. [모바일] 미등록 URL QR 스캔 → 🚫 DENY + 피싱 경고 (빨간 화면)
12. [PC 웹] 이벤트 로그 탭 → 9번 등록 트랜잭션 온체인 기록 확인
13. [PC 웹] URL 관리 탭 → "https://demo-safe.com" 삭제 → MetaMask 서명
14. [모바일] 동일 URL 재스캔 → 🚫 DENY (화이트리스트에서 제거됨)
```

---

## 🔐 스마트 컨트랙트 보안 설계

### 해시 기반 저장 (Gas 최적화)

```solidity
mapping(bytes32 => bool) private whitelistedURLs;
bytes32 urlHash = keccak256(abi.encodePacked(url));
whitelistedURLs[urlHash] = true;
```
- **O(1) 조회**, 32바이트 해시만 저장 (URL 원문 저장 없음)

### 접근 제어

```solidity
modifier onlyAdmin() {
    if (!admins[msg.sender] && msg.sender != owner) revert NotAdmin();
    _;
}
```
- 등록/삭제는 Admin만 가능, `verifyURL()`은 누구나 무료 호출 (view 함수)

### 이벤트 로깅

```solidity
event URLRegistered(bytes32 indexed urlHash, string url, address indexed registeredBy, uint256 timestamp);
```
- 모든 행위 온체인 영구 기록, 블록 탐색기에서 조회 가능

### Custom Errors (Solidity 0.8.20)

```solidity
error NotOwner();
error NotAdmin();
error URLAlreadyRegistered(bytes32 urlHash);
```
- `require(condition, "string")`보다 가스 비용 절약

---

## 🔧 트러블슈팅

| 문제 | 원인 | 해결 방법 |
|------|------|-----------|
| 관리자 웹 "노드 연결 실패" | Hardhat 노드 미실행 | `npx hardhat node --hostname 0.0.0.0` 실행 확인 |
| 모바일 "블록체인 연결 실패" | IP/URL 설정 오류 | `config.js`의 IP/ngrok URL 확인, 같은 Wi-Fi 확인, 방화벽 8545 포트 허용 |
| MetaMask 트랜잭션 실패 | 논스 불일치 | MetaMask > 설정 > 고급 > 활동 및 논스 데이터 지우기 |
| MetaMask 잘못된 네트워크 | 다른 네트워크 선택됨 | MetaMask에서 Hardhat Local로 네트워크 전환 |
| 모바일 카메라 권한 거부 | 권한 미허용 | 스마트폰 설정 > Expo Go > 권한 > 카메라 허용 |
| `deployedConfig.json` null | 배포 미실행 | `npx hardhat run scripts/deploy.js --network localhost` 재실행 |
| 페이지 빈 화면 | file:// 프로토콜 사용 | `serve` 서버로 반드시 `http://localhost:3000` 접속 |
| 포트 3000 이미 사용 중 | 이전 serve 프로세스 잔존 | `netstat -ano \| findstr ":3000"` 으로 PID 확인 후 `Stop-Process -Id <PID>` |
| ngrok URL 변경됨 | ngrok 재시작 | 새 URL을 `mobile/utils/config.js`의 `NGROK_URL`에 업데이트 |
| 컨트랙트 주소 불일치 | 다른 경로에서 재배포 | `deploy.js`는 항상 `hardhat_reset` 실행 → 주소는 항상 `0x5FbDB2...` |

---

## 📊 논문 vs 구현 비교

| 항목 | 논문 (DID + IPFS) | 본 구현 (블록체인 화이트리스트) |
|------|------------------|-------------------------------|
| 신원 검증 | DID Document 기반 | 스마트 컨트랙트 Admin 권한 |
| 데이터 저장 | IPFS 분산 저장 | 온체인 해시 저장 |
| URL 검증 | DID 서명 검증 | keccak256 해시 조회 |
| 구현 복잡도 | 높음 | 낮음 (포트폴리오 최적화) |
| 핵심 가치 | 탈중앙화 신원 | 불변성 + 투명성 |
