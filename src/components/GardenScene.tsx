import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useReduceMotion } from '@/components/motion';
import { useActive } from '@/hooks/useActive';
import type { Sky } from '@/lib/weather';

/**
 * Bahçenin canlı sahnesi: günün saatine ve havaya göre gökyüzü, güneş / ay, yıldız, bulut, yağmur, kar,
 * ateş böcekleri ve uçuşan taç yapraklar. Saksılar resimli arka planın önüne yerleşir.
 */

export type Phase = 'dawn' | 'day' | 'dusk' | 'night';

export function phaseOf(hour: number, sky?: Sky): Phase {
  if (sky?.live && !sky.day) return hour >= 4 && hour < 7 ? 'dawn' : hour >= 17 && hour < 21 ? 'dusk' : 'night';
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}

const SKY: Record<Phase, [string, string]> = {
  dawn: ['#493D48', '#E6A575'],
  day: ['#243B3E', '#E3CB86'],
  dusk: ['#30304E', '#AF7055'],
  night: ['#111B33', '#314557'],
};
const landscape = require('../../assets/bahce/bahce-arka.webp');
const nightLandscape = require('../../assets/bahce/bahce-gece.jpg');
/** Verilen aralıkta sonsuz döngülü 0→1 değer. */
function useLoop(dur: number, delay = 0, reduce = false) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return;
    const l = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: true, isInteraction: false }),
      ]),
    );
    l.start();
    return () => l.stop();
  }, [v, dur, delay, reduce]);
  return v;
}

/** Yukarıdan aşağı düşen damla / kar tanesi. */
function Fall({ x, h, dur, delay, kind, drift }: { x: number; h: number; dur: number; delay: number; kind: 'rain' | 'snow' | 'petal'; drift: number }) {
  const v = useLoop(dur, delay);
  const common = {
    opacity: v.interpolate({ inputRange: [0, 0.08, 0.9, 1], outputRange: [0, 1, 1, 0] }),
    transform: [
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-20, h] }) },
      { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, drift, -drift * 0.4] }) },
      ...(kind === 'petal' ? [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '320deg'] }) }] : []),
    ],
  };
  if (kind === 'rain') return <Animated.View pointerEvents="none" style={[styles.drop, { left: `${x}%`, ...common }]} />;
  if (kind === 'snow') return <Animated.View pointerEvents="none" style={[styles.flake, { left: `${x}%`, ...common }]} />;
  const color = ['#FFD4CD', '#FFE0A4', '#F1C2CD'][x % 3];
  return <Animated.View pointerEvents="none" style={[styles.petal, { left: `${x}%`, backgroundColor: color, ...common }]} />;
}

/** Havada asılı gibi dolanıp yanıp sönen ateş böceği. */
function Firefly({ x, y, dur, delay, reduce }: { x: number; y: number; dur: number; delay: number; reduce: boolean }) {
  const v = useLoop(dur, delay, reduce);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.fly,
        {
          left: `${x}%`,
          top: `${y}%`,
          opacity: reduce ? 0.8 : v.interpolate({ inputRange: [0, 0.2, 0.5, 0.8, 1], outputRange: [0.1, 1, 0.3, 1, 0.1] }),
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, 16, -6, 10, 0] }) },
            { translateY: v.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -10, -22, -8, 0] }) },
          ],
        },
      ]}
    />
  );
}

/** Işıldayan yıldız. */
function Star({ x, y, size, dur, delay, reduce }: { x: number; y: number; size: number; dur: number; delay: number; reduce: boolean }) {
  const v = useLoop(dur, delay, reduce);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: `${x}%`,
        top: `${y}%`,
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: '#FFF8DC',
        opacity: reduce ? 0.8 : v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 1, 0.25] }),
      }}
    />
  );
}

/** Güneşin / ayın yavaş nefes alan hâlesi. */
function Orb({ phase, kind, reduce }: { phase: Phase; kind: Sky['kind']; reduce: boolean }) {
  const v = useLoop(6000, 0, reduce);
  const night = phase === 'night';
  const hidden = kind === 'rain' || kind === 'storm' || kind === 'fog';
  if (hidden) return null;
  const core = night ? '#F6F1D4' : phase === 'dusk' ? '#FFB36B' : phase === 'dawn' ? '#FFD39A' : '#FFE27A';
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: phase === 'dusk' || phase === 'dawn' ? 32 : 16,
        right: 8,
        transform: [
          { scale: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.08, 1] }) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', night || reduce ? '0deg' : '45deg'] }) },
        ],
      }}
    >
      <Svg width={82} height={82} viewBox="0 0 96 96">
        <Defs>
          <RadialGradient id="orb" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={core} stopOpacity={0.9} />
            <Stop offset="0.45" stopColor={core} stopOpacity={0.35} />
            <Stop offset="1" stopColor={core} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={48} cy={48} r={48} fill="url(#orb)" />
        {night
          ? <Path d="M53 32C44 30 34 37 34 48c0 10 8 17 17 17 7 0 13-4 15-11-12 5-22-9-13-22Z" fill={core} />
          : <Circle cx={48} cy={48} r={17} fill={core} />}
      </Svg>
    </Animated.View>
  );
}

export function GardenScene({ hour, sky, blooms, children, style }: { hour: number; sky: Sky; blooms: number; children?: ReactNode; style?: object }) {
  const [height, setHeight] = useState(420);
  const onLayout = (e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height);
  const reduceMotion = useReduceMotion();
  const active = useActive();
  const quiet = reduceMotion || !active;
  const phase = phaseOf(hour, sky);
  const bad = sky.kind === 'rain' || sky.kind === 'storm' || sky.kind === 'fog' || sky.kind === 'snow';
  const [top, bottom] = SKY[phase];
  const night = phase === 'night';

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: top }, style]} onLayout={onLayout} pointerEvents="none">
      <Image source={night ? nightLandscape : landscape} style={[StyleSheet.absoluteFill, styles.landscape]} resizeMode="cover" fadeDuration={0} accessible={false} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <LinearGradient id="garden-light" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={top} stopOpacity={night ? 0.12 : 0.87} />
            <Stop offset="0.32" stopColor={top} stopOpacity={night ? 0.04 : 0.56} />
            <Stop offset="0.65" stopColor={bottom} stopOpacity={night ? 0 : 0.10} />
            <Stop offset="1" stopColor={top} stopOpacity={night ? 0.22 : 0.43} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={100} height={100} fill="url(#garden-light)" />
      </Svg>
      {bad && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#657188', opacity: sky.kind === 'fog' ? 0.27 : 0.2 }]} />}
      {night && !bad && [
        [8, 8, 2, 2600, 0], [22, 18, 1.6, 3100, 600], [36, 6, 2.2, 2800, 1200], [52, 14, 1.6, 3400, 300],
        [64, 5, 2, 2500, 900], [78, 20, 1.6, 3000, 1500], [90, 10, 2.2, 2700, 200], [14, 28, 1.4, 3300, 1800], [70, 30, 1.4, 2900, 700],
      ].map(([x, y, s, d, dl], i) => <Star key={i} x={x} y={y} size={s} dur={d} delay={dl} reduce={quiet} />)}

      <Orb phase={phase} kind={sky.kind} reduce={quiet} />

      {!quiet && (sky.kind === 'rain' || sky.kind === 'storm') && Array.from({ length: 12 }, (_, i) => (
        <Fall key={i} kind="rain" x={4 + i * 8} h={height} dur={700 + (i % 4) * 150} delay={i * 90} drift={-6} />
      ))}
      {!quiet && sky.kind === 'snow' && Array.from({ length: 11 }, (_, i) => (
        <Fall key={i} kind="snow" x={3 + i * 9} h={height} dur={5200 + (i % 5) * 900} delay={i * 400} drift={10 + (i % 3) * 4} />
      ))}

      {night && !bad && [[14, 52, 3800, 0], [32, 68, 4400, 700], [55, 58, 4100, 1300], [74, 72, 4700, 400], [88, 56, 3900, 1900], [44, 80, 5000, 1000]].map(([x, y, d, dl], i) => (
        <Firefly key={i} x={x} y={y} dur={d} delay={dl} reduce={quiet} />
      ))}

      {!quiet && blooms > 0 && !bad && Array.from({ length: Math.min(6, 2 + blooms) }, (_, i) => (
        <Fall key={i} kind="petal" x={7 + i * 16} h={height} dur={9000 + (i % 4) * 1800} delay={i * 1300} drift={22 + (i % 3) * 8} />
      ))}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  landscape: { width: '100%', height: '100%' },
  drop: { position: 'absolute', top: 0, width: 1.6, height: 14, borderRadius: 2, backgroundColor: 'rgba(180,215,245,0.8)' },
  flake: { position: 'absolute', top: 0, width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  petal: { position: 'absolute', top: 0, width: 8, height: 5, borderTopLeftRadius: 6, borderTopRightRadius: 5, borderBottomRightRadius: 6 },
  fly: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF3A0',
    shadowColor: '#FFF3A0',
    shadowOpacity: 1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
});
