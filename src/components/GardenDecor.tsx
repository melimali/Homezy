import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Float } from '@/components/motion';
import { streakDecor } from '@/domain/garden';

/** Ada koordinatları (GardenIsland ile aynı: u = genişlik oranı, v = genişlik oranı, üst boşluk düşülür). */
const TOP = 0.12;
const AT = {
  bug: [0.87, 0.46],
  hammock: [0.14, 0.68],
  fenceL: [0.07, 0.52],
  fenceR: [0.93, 0.62],
  arch: [0.5, 0.78],
  lanternL: [0.2, 0.3],
  lanternR: [0.8, 0.3],
} as const;

type Props = {
  width: number;
  owned: string[];
  best: number;
  night: boolean;
  glass: boolean;
  bugReady: boolean;
  onBug: () => void;
  onTip: (text: string) => void;
};

/** Bahçe süsleri adanın üstünde durur; dokununca ne işe yaradıklarını söyler. Resimler gelene kadar emoji. */
export function GardenDecor({ width, owned, best, night, glass, bugReady, onBug, onTip }: Props) {
  const spot = (at: readonly [number, number], size = 28) => ({
    position: 'absolute' as const,
    left: at[0] * width - size,
    top: (at[1] - TOP) * width - size,
    width: size * 2,
    height: size * 2,
  });
  const streak = streakDecor(best);
  const has = (id: string) => streak.some(d => d.id === id);
  return (
    <>
      {glass && (
        <View
          pointerEvents="none"
          style={[styles.glass, { left: width * 0.12, right: width * 0.12, top: (0.27 - TOP) * width, height: width * 0.46 }]}
        />
      )}
      {owned.includes('ugurbocegi') && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Uğur böceği evi"
          onPress={() => (bugReady ? onBug() : onTip('Uğur böcekleri yarın yine bir hediye getirir 🐞'))}
          style={[spot(AT.bug), styles.center]}
        >
          <Text style={styles.big}>🏡</Text>
          <View style={styles.bug}>
            {bugReady ? <Float amp={4} dur={900}><Text style={styles.small}>🐞✨</Text></Float> : <Float amp={2} dur={1800}><Text style={styles.small}>🐞</Text></Float>}
          </View>
        </Pressable>
      )}
      {owned.includes('hamak') && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hamak"
          onPress={() => onTip(night ? 'Moka hamakta uyuyor 😴' : 'Hamak Moka için hazır. Akşam burada uyur 🌙')}
          style={[spot(AT.hammock), styles.center]}
        >
          <Text style={styles.big}>🌴🛏️🌴</Text>
          {night && <Float amp={4} dur={2200}><Text style={styles.small}>💤</Text></Float>}
        </Pressable>
      )}
      {has('cit') && (
        <>
          <Text pointerEvents="none" style={[spot(AT.fenceL, 16), styles.big]}>🪵</Text>
          <Text pointerEvents="none" style={[spot(AT.fenceR, 16), styles.big]}>🪵</Text>
        </>
      )}
      {has('kemer') && (
        <Pressable accessibilityRole="button" accessibilityLabel="Gül kemeri" onPress={() => onTip('Gül kemeri: 30 gün seri armağanı 🌹')} style={[spot(AT.arch), styles.center]}>
          <Text style={styles.big}>🌹🌹</Text>
        </Pressable>
      )}
      {has('fener') && (
        <>
          <Text pointerEvents="none" style={[spot(AT.lanternL, 16), styles.big, night && styles.lit]}>🏮</Text>
          <Text pointerEvents="none" style={[spot(AT.lanternR, 16), styles.big, night && styles.lit]}>🏮</Text>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  glass: { position: 'absolute', borderRadius: 40, borderWidth: 2, borderColor: 'rgba(231,250,248,0.7)', backgroundColor: 'rgba(214,240,246,0.22)' },
  center: { alignItems: 'center', justifyContent: 'center' },
  big: { fontSize: 24, lineHeight: 30, textAlign: 'center' },
  small: { fontSize: 18, lineHeight: 22 },
  bug: { position: 'absolute', right: 2, top: 0 },
  lit: { textShadowColor: 'rgba(255,200,90,0.9)', textShadowRadius: 10 },
});
