// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title QshingGuard
 * @author Portfolio Project - Blockchain-based Qshing Prevention System
 * @notice 참고 논문: "큐싱(Qshing) 피해방지를 위한 DID 기반 QR Code 검증기법 제안"
 * @dev URL을 Keccak256 해시로 변환하여 블록체인 화이트리스트에 등록/검증
 *
 * 핵심 보안 로직:
 * 1. URL 원문 대신 해시값(bytes32)을 저장 → 온체인 데이터 최소화 및 조회 O(1)
 * 2. 관리자(Admin) 기반 접근 제어 → 신뢰된 주체만 URL 등록 가능
 * 3. 이벤트 로깅 → 모든 등록/삭제 행위를 블록체인에 불변 기록
 */
contract QshingGuard {

    // ─────────────────────────────────────────────
    //  State Variables
    // ─────────────────────────────────────────────

    address public owner;

    /// @dev URL의 keccak256 해시 → 화이트리스트 등록 여부
    mapping(bytes32 => bool) private whitelistedURLs;

    /// @dev 관리자 주소 목록 (URL 등록/삭제 권한)
    mapping(address => bool) public admins;

    /// @dev 등록된 총 URL 수
    uint256 public totalRegistered;

    // ─────────────────────────────────────────────
    //  Events
    // ─────────────────────────────────────────────

    event URLRegistered(
        bytes32 indexed urlHash,
        string  url,
        address indexed registeredBy,
        uint256 timestamp
    );

    event URLRemoved(
        bytes32 indexed urlHash,
        string  url,
        address indexed removedBy,
        uint256 timestamp
    );

    event AdminAdded(address indexed newAdmin, address indexed addedBy);
    event AdminRemoved(address indexed removedAdmin, address indexed removedBy);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    // ─────────────────────────────────────────────
    //  Errors (Solidity 0.8+ Custom Errors - 가스 절약)
    // ─────────────────────────────────────────────

    error NotOwner();
    error NotAdmin();
    error URLAlreadyRegistered(bytes32 urlHash);
    error URLNotRegistered(bytes32 urlHash);
    error InvalidAddress();
    error EmptyURL();

    // ─────────────────────────────────────────────
    //  Modifiers
    // ─────────────────────────────────────────────

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyAdmin() {
        if (!admins[msg.sender] && msg.sender != owner) revert NotAdmin();
        _;
    }

    // ─────────────────────────────────────────────
    //  Constructor
    // ─────────────────────────────────────────────

    constructor() {
        owner = msg.sender;
        admins[msg.sender] = true;
        emit AdminAdded(msg.sender, msg.sender);
    }

    // ─────────────────────────────────────────────
    //  Core Functions
    // ─────────────────────────────────────────────

    /**
     * @notice URL을 화이트리스트에 등록
     * @dev URL 원문을 keccak256으로 해시화하여 저장 (원문은 이벤트에만 기록)
     * @param url 등록할 URL 문자열 (예: "https://example.com")
     */
    function registerURL(string calldata url) external onlyAdmin {
        if (bytes(url).length == 0) revert EmptyURL();

        bytes32 urlHash = keccak256(abi.encodePacked(url));
        if (whitelistedURLs[urlHash]) revert URLAlreadyRegistered(urlHash);

        whitelistedURLs[urlHash] = true;
        totalRegistered++;

        emit URLRegistered(urlHash, url, msg.sender, block.timestamp);
    }

    /**
     * @notice URL을 화이트리스트에서 제거
     * @param url 제거할 URL 문자열
     */
    function removeURL(string calldata url) external onlyAdmin {
        if (bytes(url).length == 0) revert EmptyURL();

        bytes32 urlHash = keccak256(abi.encodePacked(url));
        if (!whitelistedURLs[urlHash]) revert URLNotRegistered(urlHash);

        whitelistedURLs[urlHash] = false;
        if (totalRegistered > 0) totalRegistered--;

        emit URLRemoved(urlHash, url, msg.sender, block.timestamp);
    }

    /**
     * @notice QR 코드 스캔 시 URL 검증 (핵심 검증 함수)
     * @dev view 함수이므로 가스비 없음 → 프론트엔드에서 무료 호출 가능
     * @param url 검증할 URL 문자열
     * @return bool true = 화이트리스트 등록됨(안전), false = 미등록(위험)
     */
    function verifyURL(string calldata url) external view returns (bool) {
        if (bytes(url).length == 0) return false;
        bytes32 urlHash = keccak256(abi.encodePacked(url));
        return whitelistedURLs[urlHash];
    }

    /**
     * @notice URL 해시값으로 직접 검증 (최적화 경로)
     * @param urlHash keccak256(abi.encodePacked(url))
     */
    function verifyURLByHash(bytes32 urlHash) external view returns (bool) {
        return whitelistedURLs[urlHash];
    }

    /**
     * @notice 여러 URL을 한 번에 일괄 등록 (가스 효율 최적화)
     * @param urls 등록할 URL 배열
     */
    function batchRegisterURLs(string[] calldata urls) external onlyAdmin {
        uint256 len = urls.length;
        for (uint256 i = 0; i < len; ) {
            if (bytes(urls[i]).length == 0) revert EmptyURL();

            bytes32 urlHash = keccak256(abi.encodePacked(urls[i]));
            if (!whitelistedURLs[urlHash]) {
                whitelistedURLs[urlHash] = true;
                totalRegistered++;
                emit URLRegistered(urlHash, urls[i], msg.sender, block.timestamp);
            }
            unchecked { ++i; } // unchecked: 오버플로우 불가 → 가스 절약
        }
    }

    // ─────────────────────────────────────────────
    //  Admin Management
    // ─────────────────────────────────────────────

    /**
     * @notice 새로운 관리자 추가 (오너 전용)
     * @param newAdmin 추가할 관리자 주소
     */
    function addAdmin(address newAdmin) external onlyOwner {
        if (newAdmin == address(0)) revert InvalidAddress();
        admins[newAdmin] = true;
        emit AdminAdded(newAdmin, msg.sender);
    }

    /**
     * @notice 관리자 권한 제거 (오너 전용)
     * @param adminAddr 제거할 관리자 주소
     */
    function removeAdmin(address adminAddr) external onlyOwner {
        if (adminAddr == address(0)) revert InvalidAddress();
        admins[adminAddr] = false;
        emit AdminRemoved(adminAddr, msg.sender);
    }

    /**
     * @notice 컨트랙트 소유권 이전
     * @param newOwner 새로운 오너 주소
     */
    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidAddress();
        emit OwnershipTransferred(owner, newOwner);
        admins[newOwner] = true;
        owner = newOwner;
    }

    // ─────────────────────────────────────────────
    //  Utility
    // ─────────────────────────────────────────────

    /**
     * @notice URL의 keccak256 해시값 반환 (클라이언트 검증용)
     * @param url 해시화할 URL
     */
    function getURLHash(string calldata url) external pure returns (bytes32) {
        return keccak256(abi.encodePacked(url));
    }
}
