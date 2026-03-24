import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Vibration, Animated, Easing, Linking,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { verifyURL, getURLHash } from '../utils/blockchain';

const FRAME = 260;

export default function ScanScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [processing, setProcessing]     = useState(false);
  const [passOverlay, setPassOverlay]   = useState(null); // { url } or null
  const [errorMsg, setErrorMsg]         = useState(null);
  const lastScanned                     = useRef(null);
  const scanLineY                       = useRef(new Animated.Value(0)).current;

  // 스캔 라인 애니메이션
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineY, { toValue: 1, duration: 2000, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(scanLineY, { toValue: 0, duration: 2000, easing: Easing.linear, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  const translateY = scanLineY.interpolate({ inputRange: [0, 1], outputRange: [0, FRAME - 4] });

  // ── 권한 없음 화면 ──
  if (!permission) return <View style={s.container} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.permBox}>
          <Text style={s.permIcon}>📷</Text>
          <Text style={s.permTitle}>카메라 권한 필요</Text>
          <Text style={s.permDesc}>QR 코드 스캔을 위해 카메라 접근 권한이 필요합니다.</Text>
          <TouchableOpacity style={s.grantBtn} onPress={requestPermission}>
            <Text style={s.grantText}>권한 허용</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.backLink} onPress={() => navigation.goBack()}>
            <Text style={s.backLinkText}>← 뒤로 가기</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── QR 스캔 콜백 ──
  const onBarcodeScanned = async ({ data }) => {
    if (processing || passOverlay || lastScanned.current === data) return;
    lastScanned.current = data;
    setProcessing(true);

    Vibration.vibrate(80);

    try {
      const [isSafe, hash] = await Promise.all([
        verifyURL(data),
        getURLHash(data),
      ]);

      if (isSafe) {
        // ── PASS: 오버레이 표시 후 브라우저로 열기 ──
        Vibration.vibrate([0, 80, 60, 80]);
        setPassOverlay({ url: data });
        setProcessing(false);
        setTimeout(async () => {
          await Linking.openURL(data).catch(() => {});
          // 1.5초 후 스캔 상태 초기화 (다시 스캔 가능)
          setTimeout(() => {
            setPassOverlay(null);
            lastScanned.current = null;
          }, 1500);
        }, 1200);
      } else {
        // ── DENY: 차단 화면으로 이동 ──
        navigation.replace('Result', { url: data, hash });
      }
    } catch (err) {
      setErrorMsg(err.message || '네트워크 오류');
      setProcessing(false);
      setTimeout(() => {
        setErrorMsg(null);
        lastScanned.current = null;
      }, 2500);
    }
  };

  return (
    <View style={s.container}>
      {/* 카메라 */}
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        onBarcodeScanned={(processing || passOverlay) ? undefined : onBarcodeScanned}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
      />

      {/* 상단 오버레이 */}
      <SafeAreaView style={s.overlay}>
        <View style={s.topBar}>
          <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
            <Text style={s.backBtnText}>← 뒤로</Text>
          </TouchableOpacity>
          <Text style={s.topTitle}>QR 코드 스캔</Text>
          <View style={{ width: 60 }} />
        </View>
        <Text style={s.topDesc}>사각형 안에 QR 코드를 위치시키세요</Text>
      </SafeAreaView>

      {/* 중앙 스캔 프레임 */}
      <View style={s.middleRow}>
        <View style={s.sideDim} />
        <View style={s.frame}>
          {/* 코너 */}
          <View style={[s.corner, s.tl]} />
          <View style={[s.corner, s.tr]} />
          <View style={[s.corner, s.bl]} />
          <View style={[s.corner, s.br]} />

          {/* 스캔 라인 */}
          {!processing && (
            <Animated.View style={[s.scanLine, { transform: [{ translateY }] }]} />
          )}

          {/* 처리 중 오버레이 */}
          {processing && (
            <View style={s.processingOverlay}>
              <Text style={s.processingText}>⏳ 검증 중...</Text>
            </View>
          )}
        </View>
        <View style={s.sideDim} />
      </View>

      {/* 하단 오버레이 */}
      <View style={s.bottomDim}>
        <Text style={s.bottomText}>
          {processing ? '🔗 블록체인에서 검증 중...' : '자동으로 QR 코드를 인식합니다'}
        </Text>
      </View>

      {/* ── PASS 오버레이 ── */}
      {passOverlay && (
        <View style={s.passOverlay}>
          <Text style={s.passIcon}>✅</Text>
          <Text style={s.passTitle}>PASS — 안전한 URL</Text>
          <Text style={s.passUrl} numberOfLines={2}>{passOverlay.url}</Text>
          <Text style={s.passHint}>해당 페이지를 여는 중...</Text>
        </View>
      )}

      {/* ── 오류 오버레이 ── */}
      {errorMsg && (
        <View style={s.errorOverlay}>
          <Text style={s.errorIcon}>⚠️</Text>
          <Text style={s.errorTitle}>연결 오류</Text>
          <Text style={s.errorText}>{errorMsg}</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },

  // 권한 없음
  permBox:   { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#0d1117' },
  permIcon:  { fontSize: 56, marginBottom: 20 },
  permTitle: { fontSize: 22, fontWeight: '700', color: '#e6edf3', marginBottom: 10 },
  permDesc:  { fontSize: 14, color: '#8b949e', textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  grantBtn:  { backgroundColor: '#58a6ff', paddingHorizontal: 36, paddingVertical: 14, borderRadius: 12, marginBottom: 16 },
  grantText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  backLink:  { padding: 8 },
  backLinkText: { color: '#58a6ff', fontSize: 14 },

  // 상단
  overlay:  { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.65)', paddingBottom: 16 },
  topBar:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  backBtn:  { padding: 8, width: 60 },
  backBtnText: { color: '#fff', fontSize: 16 },
  topTitle: { color: '#fff', fontSize: 17, fontWeight: '600' },
  topDesc:  { textAlign: 'center', color: 'rgba(255,255,255,0.7)', fontSize: 13 },

  // 중앙 프레임 행
  middleRow: { position: 'absolute', top: '30%', left: 0, right: 0, flexDirection: 'row', height: FRAME },
  sideDim:   { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)' },
  frame:     { width: FRAME, height: FRAME, overflow: 'hidden' },

  // 코너
  corner: { position: 'absolute', width: 30, height: 30, borderColor: '#58a6ff', borderWidth: 3 },
  tl: { top: 0,    left: 0,  borderRightWidth: 0, borderBottomWidth: 0 },
  tr: { top: 0,    right: 0, borderLeftWidth: 0,  borderBottomWidth: 0 },
  bl: { bottom: 0, left: 0,  borderRightWidth: 0, borderTopWidth: 0 },
  br: { bottom: 0, right: 0, borderLeftWidth: 0,  borderTopWidth: 0 },

  // 스캔 라인
  scanLine: {
    position: 'absolute', left: 0, right: 0, height: 2,
    backgroundColor: 'rgba(88,166,255,0.8)',
    shadowColor: '#58a6ff', shadowOffset: { width: 0, height: 0 }, shadowRadius: 6, shadowOpacity: 1,
  },

  // 처리 중
  processingOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center' },
  processingText:    { color: '#58a6ff', fontSize: 16, fontWeight: '700' },

  // 하단
  bottomDim:  { position: 'absolute', bottom: 0, left: 0, right: 0, height: '22%', backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  bottomText: { color: 'rgba(255,255,255,0.75)', fontSize: 14 },

  // PASS 오버레이
  passOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11,31,14,0.93)',
    alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  passIcon:  { fontSize: 72, marginBottom: 16 },
  passTitle: { fontSize: 26, fontWeight: '800', color: '#3fb950', marginBottom: 12 },
  passUrl:   { fontSize: 13, color: '#8b949e', textAlign: 'center', marginBottom: 16, paddingHorizontal: 24 },
  passHint:  { fontSize: 14, color: '#58a6ff' },

  // 오류 오버레이
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(31,11,11,0.93)',
    alignItems: 'center', justifyContent: 'center', padding: 32,
  },
  errorIcon:  { fontSize: 56, marginBottom: 12 },
  errorTitle: { fontSize: 20, fontWeight: '700', color: '#f85149', marginBottom: 8 },
  errorText:  { fontSize: 13, color: '#8b949e', textAlign: 'center' },
});
