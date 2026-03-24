/**
 * app.js - QshingGuard 관리자 대시보드
 *
 * 탭별 구현:
 * 1. 대시보드: 통계, 컨트랙트 정보, 내 권한, 모바일 가이드
 * 2. URL 관리: 등록/삭제/검증 + 이벤트 기반 URL 목록(검색 필터)
 * 3. 네트워크: 블록정보/가스/계정 목록 - 탭 진입시 자동 로드
 * 4. 관리자: 목록(이벤트 기반), 추가/제거, 소유권 이전
 * 5. 이벤트 로그: URL등록/삭제/관리자변경 전체, 필터, 타임스탬프
 */

const CONTRACT_ABI = [
  'function verifyURL(string calldata url) external view returns (bool)',
  'function registerURL(string calldata url) external',
  'function removeURL(string calldata url) external',
  'function batchRegisterURLs(string[] calldata urls) external',
  'function getURLHash(string calldata url) external pure returns (bytes32)',
  'function totalRegistered() external view returns (uint256)',
  'function owner() external view returns (address)',
  'function admins(address) external view returns (bool)',
  'function addAdmin(address newAdmin) external',
  'function removeAdmin(address adminAddr) external',
  'function transferOwnership(address newOwner) external',
  'event URLRegistered(bytes32 indexed urlHash, string url, address indexed registeredBy, uint256 timestamp)',
  'event URLRemoved(bytes32 indexed urlHash, string url, address indexed removedBy, uint256 timestamp)',
  'event AdminAdded(address indexed newAdmin, address indexed addedBy)',
  'event AdminRemoved(address indexed removedAdmin, address indexed removedBy)',
  'event OwnershipTransferred(address indexed previousOwner, address indexed newOwner)',
];

const READ_RPC = 'http://127.0.0.1:8545';

let readProvider  = null;
let readContract  = null;
let writeProvider = null;
let writeSigner   = null;
let writeContract = null;

const $ = (id) => document.getElementById(id);

function getReadProvider() {
  if (!readProvider) readProvider = new ethers.JsonRpcProvider(READ_RPC);
  return readProvider;
}
function getReadContract() {
  if (!readContract && APP_CONFIG.contractAddress)
    readContract = new ethers.Contract(APP_CONFIG.contractAddress, CONTRACT_ABI, getReadProvider());
  return readContract;
}

//  초기화 
document.addEventListener('configLoaded', async () => {
  setupTabs();
  setupEventListeners();
  await checkNodeStatus();
  await loadDashboard();
  if (window.ethereum) {
    const accounts = await window.ethereum.request({ method: 'eth_accounts' });
    if (accounts.length > 0) connectWallet();
    window.ethereum.on('accountsChanged', (acc) => acc.length ? connectWallet() : disconnectWallet());
    window.ethereum.on('chainChanged', () => location.reload());
  }
});

//  탭 시스템 
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach((c) => { c.classList.remove('active'); c.classList.add('hidden'); });
      btn.classList.add('active');
      const tab = $('tab-' + btn.dataset.tab);
      tab.classList.remove('hidden');
      tab.classList.add('active');
      if (btn.dataset.tab === 'network') loadNetworkInfo();
      if (btn.dataset.tab === 'admins')  loadAdminList();
      if (btn.dataset.tab === 'urls')    loadUrlList();
      if (btn.dataset.tab === 'events')  loadEvents();
    });
  });
}

//  노드 연결 상태 
async function checkNodeStatus() {
  try {
    await getReadProvider().getBlockNumber();
    $('nodeStatus').textContent = ' 노드 연결됨';
    $('nodeStatus').className = 'node-status online';
  } catch {
    $('nodeStatus').textContent = ' 노드 미연결';
    $('nodeStatus').className = 'node-status offline';
  }
}

//  MetaMask 연결 
async function connectWallet() {
  if (!window.ethereum) { alert('MetaMask를 설치해주세요.'); return; }
  try {
    await switchToHardhatNetwork();
    await window.ethereum.request({ method: 'eth_requestAccounts' });
    writeProvider = new ethers.BrowserProvider(window.ethereum);
    writeSigner   = await writeProvider.getSigner();
    const address = await writeSigner.getAddress();
    writeContract = new ethers.Contract(APP_CONFIG.contractAddress, CONTRACT_ABI, writeSigner);
    $('connectBtn').classList.add('hidden');
    $('walletInfo').classList.remove('hidden');
    $('walletAddress').textContent = formatAddr(address);
    ['registerBtn','removeBtn','addAdminBtn','removeAdminBtn','transferOwnerBtn'].forEach(id => {
      const el = $(id); if (el) el.disabled = false;
    });
    await loadDashboard();
  } catch (e) { if (e.code !== 4001) console.error(e); }
}

function disconnectWallet() {
  writeProvider = writeSigner = writeContract = null;
  $('connectBtn').classList.remove('hidden');
  $('walletInfo').classList.add('hidden');
  ['registerBtn','removeBtn','addAdminBtn','removeAdminBtn','transferOwnerBtn'].forEach(id => {
    const el = $(id); if (el) el.disabled = true;
  });
}

async function switchToHardhatNetwork() {
  try {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x7A69' }] });
  } catch (e) {
    if (e.code === 4902)
      await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [APP_CONFIG.network] });
  }
}

function formatAddr(addr) { return addr.slice(0, 8) + '...' + addr.slice(-6); }
function escapeHtml(s)    { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function tsToLocal(ts)    { return ts ? new Date(Number(ts) * 1000).toLocaleString('ko-KR') : '--'; }

// 
//  탭1: 대시보드
// 
async function loadDashboard() {
  const c = getReadContract(); if (!c) return;
  try {
    const [total, blockNum, owner] = await Promise.all([
      c.totalRegistered(),
      getReadProvider().getBlockNumber(),
      c.owner(),
    ]);
    $('statTotalUrls').textContent    = total.toString();
    $('statBlockNum').textContent     = '#' + blockNum;
    $('infoContractAddr').textContent = APP_CONFIG.contractAddress || '--';
    $('infoOwner').textContent        = owner;
    const adminList = await getAdminListFromEvents();
    $('statAdminCount').textContent   = adminList.length;
    $('statLocalIp').textContent      = APP_CONFIG.localIp || '--';
    if (writeSigner) {
      const myAddr  = await writeSigner.getAddress();
      const isOwner = myAddr.toLowerCase() === owner.toLowerCase();
      const isAdmin = isOwner || await c.admins(myAddr);
      $('infoMyRole').textContent = isOwner ? ' 오너' : isAdmin ? ' 관리자' : ' 일반 사용자';
    } else {
      $('infoMyRole').textContent = 'MetaMask 연결 후 확인';
    }
  } catch (e) { console.error('대시보드 오류:', e.message); }
}

// 
//  탭2: URL 관리
// 
async function registerURL(url) {
  url = url.trim(); if (!url || !writeContract) return;
  showStatus('registerStatus', ' MetaMask 서명 대기 중...', 'pending');
  try {
    const tx = await writeContract.registerURL(url);
    showStatus('registerStatus', ' 처리 중... (' + tx.hash.slice(0,10) + '...)', 'pending');
    await tx.wait();
    showStatus('registerStatus', ' 등록 완료: ' + url, 'success');
    $('registerInput').value = '';
    await loadDashboard(); await loadUrlList();
  } catch (e) { showStatus('registerStatus', ' ' + (e.reason || e.message), 'error'); }
}

async function removeURL(url) {
  url = url.trim(); if (!url || !writeContract) return;
  showStatus('removeStatus', ' MetaMask 서명 대기 중...', 'pending');
  try {
    const tx = await writeContract.removeURL(url);
    showStatus('removeStatus', ' 처리 중... (' + tx.hash.slice(0,10) + '...)', 'pending');
    await tx.wait();
    showStatus('removeStatus', ' 삭제 완료: ' + url, 'success');
    $('removeInput').value = '';
    await loadDashboard(); await loadUrlList();
  } catch (e) { showStatus('removeStatus', ' ' + (e.reason || e.message), 'error'); }
}

async function verifyURL(url) {
  url = url.trim();
  const c = getReadContract(); if (!url || !c) return;
  showStatus('verifyStatus', ' 조회 중...', 'pending');
  try {
    const [isSafe, hash] = await Promise.all([c.verifyURL(url), c.getURLHash(url)]);
    showStatus('verifyStatus',
      isSafe ? ' 등록됨 (안전)\nHash: ' + hash : ' 미등록 (위험)\nHash: ' + hash,
      isSafe ? 'success' : 'error');
  } catch (e) { showStatus('verifyStatus', ' ' + e.message, 'error'); }
}

async function loadUrlList() {
  const c = getReadContract(); if (!c) return;
  $('urlList').innerHTML = '<div class="list-empty"> 이벤트 조회 중...</div>';
  try {
    const [regEvents, remEvents] = await Promise.all([
      c.queryFilter(c.filters.URLRegistered(), 0, 'latest'),
      c.queryFilter(c.filters.URLRemoved(), 0, 'latest'),
    ]);
    const registeredMap = new Map();
    for (const e of regEvents) registeredMap.set(e.args.url, e);
    for (const e of remEvents) registeredMap.delete(e.args.url);
    const urls = Array.from(registeredMap.values()).sort((a, b) => b.blockNumber - a.blockNumber);
    $('urlCountBadge').textContent = urls.length + '개';
    const searchTerm = ($('urlSearchInput').value || '').toLowerCase();
    const filtered = searchTerm ? urls.filter(e => e.args.url.toLowerCase().includes(searchTerm)) : urls;
    if (filtered.length === 0) {
      $('urlList').innerHTML = '<div class="list-empty">' + (searchTerm ? '검색 결과 없음' : '등록된 URL 없음') + '</div>';
      return;
    }
    $('urlList').innerHTML = filtered.map((e, i) =>
      '<div class="url-list-item">' +
        '<div class="url-list-main">' +
          '<span class="url-badge">#' + (i + 1) + '</span>' +
          '<span class="url-list-text">' + escapeHtml(e.args.url) + '</span>' +
        '</div>' +
        '<div class="url-list-meta">' +
          '<span>블록 #' + e.blockNumber + '</span>' +
          '<span>' + tsToLocal(e.args.timestamp) + '</span>' +
          '<button class="btn btn-outline btn-sm" onclick="copyText(\'' + escapeHtml(e.args.url) + '\')">복사</button>' +
          (writeContract ? '<button class="btn btn-danger btn-sm" onclick="quickRemove(\'' + escapeHtml(e.args.url) + '\')">삭제</button>' : '') +
        '</div>' +
      '</div>'
    ).join('');
  } catch (e) { $('urlList').innerHTML = '<div class="list-empty">오류: ' + e.message + '</div>'; }
}

async function quickRemove(url) {
  if (!writeContract) { alert('MetaMask를 먼저 연결해주세요.'); return; }
  if (!confirm('"' + url + '" 을 화이트리스트에서 삭제하시겠습니까?')) return;
  $('removeInput').value = url;
  await removeURL(url);
}

function copyText(text) {
  navigator.clipboard.writeText(text).then(() => alert('복사됨: ' + text)).catch(() => {});
}

// 
//  탭3: 네트워크
// 
async function loadNetworkInfo() {
  const rpc = getReadProvider();
  try {
    const [blockNum, feeData, block] = await Promise.all([
      rpc.getBlockNumber(), rpc.getFeeData(), rpc.getBlock('latest'),
    ]);
    $('netBlockNum').textContent  = '#' + blockNum;
    $('netGasPrice').textContent  = feeData.gasPrice ? Number(ethers.formatUnits(feeData.gasPrice, 'gwei')).toFixed(2) + ' Gwei' : '--';
    $('netGasLimit').textContent  = block ? Number(block.gasLimit).toLocaleString() : '--';
    $('netTxCount').textContent   = block ? block.transactions.length + '건' : '--';
    $('netBlockTime').textContent = block ? tsToLocal(block.timestamp) : '--';
    $('netConnStatus').textContent = ' 연결됨';
    $('netConnStatus').style.color = 'var(--accent-green)';
  } catch {
    $('netConnStatus').textContent = ' 연결 실패';
    $('netConnStatus').style.color = '#f87171';
  }
  try {
    const accounts = await rpc.send('eth_accounts', []);
    const myAddr   = writeSigner ? (await writeSigner.getAddress()).toLowerCase() : null;
    const withBal  = await Promise.all(accounts.map(async (addr, i) => {
      const bal = await rpc.getBalance(addr);
      return { addr, i, balance: parseFloat(ethers.formatEther(bal)).toFixed(2) };
    }));
    $('accountCountBadge').textContent = withBal.length + '개';
    $('accountList').innerHTML = withBal.map(acc =>
      '<div class="account-item ' + (acc.addr.toLowerCase() === myAddr ? 'connected' : '') + '">' +
        '<span class="account-addr">#' + acc.i + '&nbsp;&nbsp;' + acc.addr + '</span>' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<span class="account-bal">' + acc.balance + ' ETH</span>' +
          (acc.addr.toLowerCase() === myAddr ? '<span class="account-tag">연결됨</span>' : '') +
          '<button class="btn btn-outline btn-sm" onclick="copyText(\'' + acc.addr + '\')">복사</button>' +
        '</div>' +
      '</div>'
    ).join('');
  } catch (e) { $('accountList').innerHTML = '<div class="list-empty">계정 조회 실패: ' + e.message + '</div>'; }
}

// 
//  탭4: 관리자
// 
async function getAdminListFromEvents() {
  const c = getReadContract(); if (!c) return [];
  try {
    const [added, removed] = await Promise.all([
      c.queryFilter(c.filters.AdminAdded(), 0, 'latest'),
      c.queryFilter(c.filters.AdminRemoved(), 0, 'latest'),
    ]);
    const evs = [
      ...added.map(e => ({ type: 'added',   addr: e.args.newAdmin.toLowerCase(),       block: e.blockNumber })),
      ...removed.map(e => ({ type: 'removed', addr: e.args.removedAdmin.toLowerCase(),  block: e.blockNumber })),
    ].sort((a, b) => a.block - b.block);
    const set = new Set();
    for (const ev of evs) ev.type === 'added' ? set.add(ev.addr) : set.delete(ev.addr);
    return Array.from(set);
  } catch { return []; }
}

async function loadAdminList() {
  const c = getReadContract(); if (!c) return;
  $('adminList').innerHTML = '<div class="list-empty"> 조회 중...</div>';
  try {
    const [adminAddrs, owner] = await Promise.all([getAdminListFromEvents(), c.owner()]);
    const myAddr = writeSigner ? (await writeSigner.getAddress()).toLowerCase() : null;
    if (adminAddrs.length === 0) { $('adminList').innerHTML = '<div class="list-empty">관리자 없음</div>'; return; }
    $('adminList').innerHTML = adminAddrs.map(addr => {
      const isOwner = addr === owner.toLowerCase();
      const isMe    = addr === myAddr;
      return '<div class="admin-item">' +
        '<span class="admin-addr">' + addr + (isMe ? ' <span style="color:var(--accent-green);font-size:11px;">(나)</span>' : '') + '</span>' +
        '<div style="display:flex;align-items:center;gap:8px;">' +
          '<span class="admin-role ' + (isOwner ? 'owner' : 'admin') + '">' + (isOwner ? ' 오너' : ' 관리자') + '</span>' +
          '<button class="btn btn-outline btn-sm" onclick="copyText(\'' + addr + '\')">복사</button>' +
        '</div>' +
      '</div>';
    }).join('');
  } catch (e) { $('adminList').innerHTML = '<div class="list-empty">오류: ' + e.message + '</div>'; }
}

async function addAdmin(addr) {
  addr = addr.trim(); if (!addr || !writeContract) return;
  showStatus('addAdminStatus', ' MetaMask 서명 대기 중...', 'pending');
  try {
    const tx = await writeContract.addAdmin(addr);
    await tx.wait();
    showStatus('addAdminStatus', ' 관리자 추가 완료: ' + addr, 'success');
    $('addAdminInput').value = '';
    await loadAdminList(); await loadDashboard();
  } catch (e) { showStatus('addAdminStatus', ' ' + (e.reason || e.message), 'error'); }
}

async function removeAdmin(addr) {
  addr = addr.trim(); if (!addr || !writeContract) return;
  showStatus('removeAdminStatus', ' MetaMask 서명 대기 중...', 'pending');
  try {
    const tx = await writeContract.removeAdmin(addr);
    await tx.wait();
    showStatus('removeAdminStatus', ' 관리자 제거 완료: ' + addr, 'success');
    $('removeAdminInput').value = '';
    await loadAdminList(); await loadDashboard();
  } catch (e) { showStatus('removeAdminStatus', ' ' + (e.reason || e.message), 'error'); }
}

async function transferOwnership(addr) {
  addr = addr.trim(); if (!addr || !writeContract) return;
  if (!confirm('소유권을 ' + addr + ' 로 이전합니다.\n이 작업은 되돌릴 수 없습니다. 계속하시겠습니까?')) return;
  showStatus('transferOwnerStatus', ' MetaMask 서명 대기 중...', 'pending');
  try {
    const tx = await writeContract.transferOwnership(addr);
    await tx.wait();
    showStatus('transferOwnerStatus', ' 소유권 이전 완료  ' + addr, 'success');
    $('transferOwnerInput').value = '';
    await loadDashboard(); await loadAdminList();
  } catch (e) { showStatus('transferOwnerStatus', ' ' + (e.reason || e.message), 'error'); }
}

// 
//  탭5: 이벤트 로그
// 
async function loadEvents() {
  const c = getReadContract(); if (!c) return;
  const filter = $('eventFilter').value;
  $('eventList').innerHTML = '<div class="list-empty"> 이벤트 조회 중...</div>';
  $('eventCountInfo').textContent = '';
  try {
    let events = [];
    if (filter === 'all' || filter === 'registered') {
      const reg = await c.queryFilter(c.filters.URLRegistered(), 0, 'latest');
      events.push(...reg.map(e => ({ ...e, _type: 'registered' })));
    }
    if (filter === 'all' || filter === 'removed') {
      const rem = await c.queryFilter(c.filters.URLRemoved(), 0, 'latest');
      events.push(...rem.map(e => ({ ...e, _type: 'removed' })));
    }
    if (filter === 'all' || filter === 'admin') {
      const aa = await c.queryFilter(c.filters.AdminAdded(), 0, 'latest');
      const ar = await c.queryFilter(c.filters.AdminRemoved(), 0, 'latest');
      events.push(...aa.map(e => ({ ...e, _type: 'adminAdded' })));
      events.push(...ar.map(e => ({ ...e, _type: 'adminRemoved' })));
    }
    events.sort((a, b) => b.blockNumber - a.blockNumber);
    $('eventCountInfo').textContent = '총 ' + events.length + '건의 이벤트';
    if (events.length === 0) { $('eventList').innerHTML = '<div class="list-empty">이벤트가 없습니다.</div>'; return; }
    $('eventList').innerHTML = events.map(e => {
      let typeLabel, cssClass, body;
      if (e._type === 'registered') {
        typeLabel = ' URL 등록'; cssClass = 'ev-registered';
        body = '<div class="event-url">' + escapeHtml(e.args.url) + '</div>' +
               '<div class="event-meta">등록자: ' + e.args.registeredBy + '  ' + tsToLocal(e.args.timestamp) + '</div>';
      } else if (e._type === 'removed') {
        typeLabel = ' URL 삭제'; cssClass = 'ev-removed';
        body = '<div class="event-url">' + escapeHtml(e.args.url) + '</div>' +
               '<div class="event-meta">삭제자: ' + e.args.removedBy + '  ' + tsToLocal(e.args.timestamp) + '</div>';
      } else if (e._type === 'adminAdded') {
        typeLabel = ' 관리자 추가'; cssClass = 'ev-admin-add';
        body = '<div class="event-url">' + e.args.newAdmin + '</div>' +
               '<div class="event-meta">추가자: ' + e.args.addedBy + '</div>';
      } else {
        typeLabel = ' 관리자 제거'; cssClass = 'ev-admin-rem';
        body = '<div class="event-url">' + e.args.removedAdmin + '</div>' +
               '<div class="event-meta">제거자: ' + e.args.removedBy + '</div>';
      }
      return '<div class="event-item ' + cssClass + '">' +
        '<div class="event-top">' +
          '<span class="event-type">' + typeLabel + '</span>' +
          '<span class="event-block">블록 #' + e.blockNumber + '  tx: ' + e.transactionHash.slice(0,10) + '...</span>' +
        '</div>' + body + '</div>';
    }).join('');
  } catch (e) { $('eventList').innerHTML = '<div class="list-empty">조회 실패: ' + e.message + '</div>'; }
}

//  공통 유틸 
function showStatus(elId, msg, type) {
  const el = $(elId); if (!el) return;
  el.className = 'tx-status ' + type;
  el.textContent = msg;
  el.classList.remove('hidden');
}

//  이벤트 바인딩 
function setupEventListeners() {
  $('connectBtn').addEventListener('click', connectWallet);
  $('dashRefreshBtn').addEventListener('click', async () => { await checkNodeStatus(); await loadDashboard(); });
  $('registerBtn').addEventListener('click', () => registerURL($('registerInput').value));
  $('registerInput').addEventListener('keydown', e => e.key === 'Enter' && registerURL($('registerInput').value));
  $('removeBtn').addEventListener('click', () => removeURL($('removeInput').value));
  $('removeInput').addEventListener('keydown', e => e.key === 'Enter' && removeURL($('removeInput').value));
  $('verifyBtn').addEventListener('click', () => verifyURL($('verifyInput').value));
  $('verifyInput').addEventListener('keydown', e => e.key === 'Enter' && verifyURL($('verifyInput').value));
  $('urlListRefreshBtn').addEventListener('click', loadUrlList);
  $('urlSearchInput').addEventListener('input', loadUrlList);
  $('networkRefreshBtn').addEventListener('click', loadNetworkInfo);
  $('adminRefreshBtn').addEventListener('click', loadAdminList);
  $('addAdminBtn').addEventListener('click', () => addAdmin($('addAdminInput').value));
  $('addAdminInput').addEventListener('keydown', e => e.key === 'Enter' && addAdmin($('addAdminInput').value));
  $('removeAdminBtn').addEventListener('click', () => removeAdmin($('removeAdminInput').value));
  $('removeAdminInput').addEventListener('keydown', e => e.key === 'Enter' && removeAdmin($('removeAdminInput').value));
  $('transferOwnerBtn').addEventListener('click', () => transferOwnership($('transferOwnerInput').value));
  $('transferOwnerInput').addEventListener('keydown', e => e.key === 'Enter' && transferOwnership($('transferOwnerInput').value));
  $('eventsRefreshBtn').addEventListener('click', loadEvents);
  $('eventFilter').addEventListener('change', loadEvents);
}