import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, ScrollView, RefreshControl,
  TextInput, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { checkConnection, getTotalRegistered, setRpcUrl, getCurrentRpcUrl } from '../utils/blockchain';
import { CONTRACT_ADDRESS, RPC_URL } from '../utils/config';

const STORAGE_KEY = 'custom_rpc_url';

export default function HomeScreen({ navigation }) {
  const [connected, setConnected]     = useState(null);
  const [totalUrls, setTotalUrls]     = useState('--');
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput]       = useState('');
  const [currentUrl, setCurrentUrl]   = useState(RPC_URL);
  const [saving, setSaving]           = useState(false);

  // 앱 시작 시 저장된 URL 로드
  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (saved) {
          setRpcUrl(saved);
          setCurrentUrl(saved);
          setUrlInput(saved);
        } else {
          setUrlInput(RPC_URL);
        }
      } catch {}
      loadStatus();
    })();
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const ok = await checkConnection();
      setConnected(ok);
      if (ok) {
        const total = await getTotalRegistered();
        setTotalUrls(total);
      } else {
        setTotalUrls('--');
      }
    } catch {
      setConnected(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const onRefresh = () => { setRefreshing(true); loadStatus(); };

  const saveUrl = async () => {
    const trimmed = urlInput.trim().replace(/\/$/, '');
    if (!trimmed.startsWith('http')) {
      Alert.alert('오류', 'http:// 또는 https://로 시작하는 URL을 입력하세요');
      return;
    }
    setSaving(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, trimmed);
      setRpcUrl(trimmed);
      setCurrentUrl(trimmed);
      setShowUrlInput(false);
      setLoading(true);
      await loadStatus();
    } catch {
      Alert.alert('오류', 'URL 저장에 실패했습니다');
    } finally {
      setSaving(false);
    }
  };

  const resetUrl = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setRpcUrl(RPC_URL);
    setCurrentUrl(RPC_URL);
    setUrlInput(RPC_URL);
    setLoading(true);
    await loadStatus();
  };

  const shortAddr = CONTRACT_ADDRESS
    ? CONTRACT_ADDRESS.slice(0, 6) + '…' + CONTRACT_ADDRESS.slice(-4)
    : '미배포';

  const isNgrok = currentUrl.includes('ngrok');

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#58a6ff" />}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── 헤더 ── */}
        <View style={s.header}>
          <Text style={s.logo}>🛡️ QshingGuard</Text>
          <Text style={s.subtitle}>블록체인 QR 보안 시스템</Text>
        </View>

        {/* ── 서버 URL 설정 ── */}
        <View style={s.urlBox}>
          <View style={s.urlHeader}>
            <View style={{ flex: 1 }}>
              <Text style={s.urlLabel}>🌐 서버 주소 {isNgrok ? '(ngrok)' : '(로컬)'}</Text>
              <Text style={s.urlValue} numberOfLines={1}>{currentUrl}</Text>
            </View>
            <TouchableOpacity style={s.editBtn} onPress={() => setShowUrlInput(!showUrlInput)}>
              <Text style={s.editBtnText}>{showUrlInput ? '닫기' : '변경'}</Text>
            </TouchableOpacity>
          </View>

          {showUrlInput && (
            <View style={s.urlInputArea}>
              <Text style={s.urlHint}>ngrok URL 또는 로컬 IP를 입력하세요</Text>
              <TextInput
                style={s.urlInput}
                value={urlInput}
                onChangeText={setUrlInput}
                placeholder="https://xxxx.ngrok-free.app"
                placeholderTextColor="#484f58"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              <View style={s.urlBtns}>
                <TouchableOpacity style={s.resetBtn} onPress={resetUrl}>
                  <Text style={s.resetBtnText}>기본값 복원</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.saveBtn} onPress={saveUrl} disabled={saving}>
                  <Text style={s.saveBtnText}>{saving ? '저장 중…' : '✓ 저장 및 연결'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* ── 연결 상태 ── */}
        <View style={[s.statusCard, connected === true ? s.ok : connected === false ? s.fail : s.pending]}>
          {loading ? (
            <ActivityIndicator color="#8b949e" />
          ) : (
            <>
              <Text style={s.statusIcon}>{connected ? '🔗' : '⚠️'}</Text>
              <View style={s.statusBody}>
                <Text style={s.statusTitle}>
                  {connected ? '블록체인 연결됨' : '연결 실패'}
                </Text>
                <Text style={s.statusDesc}>
                  {connected
                    ? '블록체인 네트워크에 연결되었습니다'
                    : '위에서 서버 주소를 확인하세요'}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* ── 통계 카드 ── */}
        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={s.statNum}>{totalUrls}</Text>
            <Text style={s.statLabel}>등록된 URL</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statNum} numberOfLines={1}>{shortAddr}</Text>
            <Text style={s.statLabel}>컨트랙트</Text>
          </View>
        </View>

        {/* ── 스캔 버튼 ── */}
        <TouchableOpacity
          style={[s.scanBtn, !connected && s.scanBtnDisabled]}
          onPress={() => navigation.navigate('Scan')}
          disabled={!connected}
          activeOpacity={0.8}
        >
          <Text style={s.scanIcon}>📷</Text>
          <Text style={s.scanBtnText}>QR 코드 스캔 시작</Text>
        </TouchableOpacity>

        {!connected && (
          <Text style={s.disabledHint}>블록체인 연결 후 사용 가능합니다</Text>
        )}

        {/* ── 사용 안내 ── */}
        <View style={s.infoBox}>
          <Text style={s.infoTitle}>📋 ngrok 사용 방법</Text>
          <InfoStep num="1" text="PC에서 npx hardhat node --hostname 0.0.0.0 실행" />
          <InfoStep num="2" text="npx hardhat run scripts/deploy.js --network localhost 실행" />
          <InfoStep num="3" text="새 터미널에서 ngrok http 8545 실행" />
          <InfoStep num="4" text="ngrok URL을 위 서버 주소에 입력 후 저장" />
        </View>

        {/* ── 새로고침 ── */}
        <TouchableOpacity style={s.refreshBtn} onPress={() => { setLoading(true); loadStatus(); }}>
          <Text style={s.refreshText}>🔄 상태 새로고침</Text>
        </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function InfoStep({ num, text }) {
  return (
    <View style={step.row}>
      <View style={step.badge}><Text style={step.badgeText}>{num}</Text></View>
      <Text style={step.text}>{text}</Text>
    </View>
  );
}

const COLORS = {
  bg: '#0d1117', card: '#161b22', border: '#30363d',
  text: '#e6edf3', sub: '#8b949e', blue: '#58a6ff',
  green: '#3fb950', red: '#f85149',
};

const s = StyleSheet.create({
  container:   { flex: 1, backgroundColor: COLORS.bg },
  scroll:      { padding: 20, paddingBottom: 40 },

  header:      { alignItems: 'center', marginVertical: 24 },
  logo:        { fontSize: 30, fontWeight: '800', color: COLORS.text, marginBottom: 6 },
  subtitle:    { fontSize: 14, color: COLORS.sub },

  // ── URL 설정 박스 ──
  urlBox:       { backgroundColor: COLORS.card, borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border },
  urlHeader:    { flexDirection: 'row', alignItems: 'center', gap: 10 },
  urlLabel:     { fontSize: 12, color: COLORS.sub, marginBottom: 3 },
  urlValue:     { fontSize: 13, color: COLORS.blue, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  editBtn:      { backgroundColor: 'rgba(88,166,255,0.15)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(88,166,255,0.3)' },
  editBtnText:  { color: COLORS.blue, fontSize: 13, fontWeight: '600' },
  urlInputArea: { marginTop: 14, gap: 8 },
  urlHint:      { fontSize: 12, color: COLORS.sub },
  urlInput:     { backgroundColor: '#0d1117', borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, color: COLORS.text, fontSize: 13, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  urlBtns:      { flexDirection: 'row', gap: 8, marginTop: 4 },
  resetBtn:     { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  resetBtnText: { color: COLORS.sub, fontSize: 13 },
  saveBtn:      { flex: 2, padding: 10, borderRadius: 8, backgroundColor: COLORS.blue, alignItems: 'center' },
  saveBtnText:  { color: '#fff', fontSize: 13, fontWeight: '700' },

  statusCard:  { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 14, marginBottom: 20, borderWidth: 1 },
  ok:          { backgroundColor: 'rgba(63,185,80,0.1)',  borderColor: 'rgba(63,185,80,0.35)' },
  fail:        { backgroundColor: 'rgba(248,81,73,0.1)', borderColor: 'rgba(248,81,73,0.35)' },
  pending:     { backgroundColor: COLORS.card, borderColor: COLORS.border },
  statusIcon:  { fontSize: 28 },
  statusBody:  { flex: 1 },
  statusTitle: { fontSize: 15, fontWeight: '600', color: COLORS.text, marginBottom: 3 },
  statusDesc:  { fontSize: 12, color: COLORS.sub },

  statsRow:    { flexDirection: 'row', gap: 12, marginBottom: 24 },
  statCard:    { flex: 1, backgroundColor: COLORS.card, borderRadius: 12, padding: 18, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  statNum:     { fontSize: 20, fontWeight: '700', color: COLORS.blue, marginBottom: 4 },
  statLabel:   { fontSize: 12, color: COLORS.sub },

  scanBtn:         { backgroundColor: COLORS.blue, borderRadius: 16, paddingVertical: 18, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 8 },
  scanBtnDisabled: { backgroundColor: COLORS.border },
  scanIcon:        { fontSize: 22 },
  scanBtnText:     { fontSize: 18, fontWeight: '700', color: '#fff' },
  disabledHint:    { textAlign: 'center', color: COLORS.sub, fontSize: 12, marginBottom: 20 },

  infoBox:    { backgroundColor: COLORS.card, borderRadius: 14, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border },
  infoTitle:  { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 14 },

  refreshBtn:  { alignItems: 'center', paddingVertical: 12 },
  refreshText: { color: COLORS.blue, fontSize: 14 },
});

const step = StyleSheet.create({
  row:       { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  badge:     { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(88,166,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 11, fontWeight: '700', color: COLORS.blue },
  text:      { flex: 1, fontSize: 13, color: COLORS.sub, lineHeight: 18 },
});
