/**
 * ResultScreen.js — DENY 차단 화면
 *
 * 화이트리스트에 없는 URL을 스캔했을 때 표시되는 화면입니다.
 * "다시 스캔" 버튼으로 ScanScreen으로 돌아갑니다.
 */
import React from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ResultScreen({ route, navigation }) {
  const { url, hash } = route.params ?? {};

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.scroll} bounces={false}>

        {/* ── 차단 아이콘 ── */}
        <View style={s.heroArea}>
          <Text style={s.heroIcon}>🚫</Text>
          <Text style={s.verdictText}>DENY</Text>
          <Text style={s.verdictSub}>접속이 차단되었습니다</Text>
        </View>

        {/* ── 경고 박스 ── */}
        <View style={s.warningBox}>
          <Text style={s.warningTitle}>⚠️ 큐싱(Qshing) 위험 감지</Text>
          <Text style={s.warningText}>
            이 QR 코드의 URL은 블록체인 화이트리스트에{'\n'}
            등록되지 않은 미승인 주소입니다.{'\n\n'}
            피싱 공격일 가능성이 높습니다.{'\n'}
            절대 해당 링크에 접속하지 마세요!
          </Text>
        </View>

        {/* ── URL 정보 ── */}
        <View style={s.urlBox}>
          <Text style={s.urlLabel}>차단된 URL</Text>
          <Text style={s.urlValue} selectable numberOfLines={4}>{url}</Text>
          {hash && (
            <>
              <View style={s.divider} />
              <Text style={s.urlLabel}>keccak256 Hash</Text>
              <Text style={[s.urlValue, s.mono]} selectable numberOfLines={2}>{hash}</Text>
            </>
          )}
        </View>

        {/* ── 버튼 ── */}
        <TouchableOpacity style={s.scanBtn} onPress={() => navigation.replace('Scan')}>
          <Text style={s.scanBtnText}>📷  다시 스캔</Text>
        </TouchableOpacity>

        <TouchableOpacity style={s.homeBtn} onPress={() => navigation.navigate('Home')}>
          <Text style={s.homeBtnText}>🏠  홈으로</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a0505' },
  scroll:    { flexGrow: 1, padding: 24, paddingBottom: 48 },

  // 히어로
  heroArea:    { alignItems: 'center', marginTop: 32, marginBottom: 28 },
  heroIcon:    { fontSize: 80, marginBottom: 16 },
  verdictText: { fontSize: 42, fontWeight: '900', color: '#f85149', letterSpacing: 4, marginBottom: 8 },
  verdictSub:  { fontSize: 16, color: '#8b949e' },

  // 경고 박스
  warningBox: {
    backgroundColor: 'rgba(248,81,73,0.12)',
    borderWidth: 1, borderColor: 'rgba(248,81,73,0.4)',
    borderRadius: 12, padding: 20, marginBottom: 20,
  },
  warningTitle: { fontSize: 16, fontWeight: '700', color: '#f85149', marginBottom: 10 },
  warningText:  { fontSize: 14, color: '#e6edf3', lineHeight: 22 },

  // URL 박스
  urlBox: {
    backgroundColor: '#161b22',
    borderWidth: 1, borderColor: '#30363d',
    borderRadius: 12, padding: 18, marginBottom: 28,
  },
  urlLabel: { fontSize: 11, color: '#8b949e', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
  urlValue: { fontSize: 13, color: '#e6edf3', lineHeight: 20 },
  mono:     { fontFamily: 'monospace', fontSize: 11, color: '#8b949e' },
  divider:  { height: 1, backgroundColor: '#30363d', marginVertical: 12 },

  // 버튼
  scanBtn: {
    backgroundColor: '#238636',
    borderRadius: 12, paddingVertical: 16,
    alignItems: 'center', marginBottom: 12,
  },
  scanBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },

  homeBtn: {
    borderWidth: 1, borderColor: '#30363d',
    borderRadius: 12, paddingVertical: 14,
    alignItems: 'center',
  },
  homeBtnText: { color: '#8b949e', fontSize: 15 },
});
