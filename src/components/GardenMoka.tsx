import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet } from 'react-native';

import { Squish, useReduceMotion } from '@/components/motion';
import { seatedFor, type Mimik } from '@/constants/mimik';
import { useActive } from '@/hooks/useActive';

export type GardenReaction = { kind: 'plant' | 'water' | 'harvest'; flower: string };

const reactionPose: Record<GardenReaction['kind'], Mimik> = { plant: 'wow', water: 'wink', harvest: 'cheer' };

export function GardenMoka({ fur, pose, reaction, expanded, onPress }: {
  fur?: string | null;
  pose: Mimik;
  reaction: GardenReaction | null;
  expanded: boolean;
  onPress: () => void;
}) {
  const reduce = useReduceMotion();
  const active = useActive();
  const run = active && !reduce;
  const [breath] = useState(() => new Animated.Value(0));
  const [hop] = useState(() => new Animated.Value(0));
  const expression = reaction ? reactionPose[reaction.kind] : pose;
  const source = seatedFor(fur)[expression];
  const spriteKey = `${fur ?? 'default'}:${expression}`;
  const [visible, setVisible] = useState(() => ({ key: spriteKey, source }));
  const layers = visible.source === source ? [visible] : [visible, { key: spriteKey, source }];

  useEffect(() => {
    if (!run) { breath.setValue(0); return; }
    const step = (toValue: number, duration: number) => Animated.timing(breath, {
      toValue, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false,
    });
    const breathe = Animated.loop(Animated.sequence([step(1, 1780), step(0, 2100)]));
    breathe.start();
    return () => breathe.stop();
  }, [breath, run]);

  useEffect(() => {
    if (!reaction || !run) { hop.setValue(0); return; }
    const lift = Animated.sequence([
      Animated.timing(hop, { toValue: reaction.kind === 'harvest' ? 1 : 0.68, duration: 145,
        easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false }),
      Animated.spring(hop, { toValue: 0, damping: 9, stiffness: 165, mass: 0.72, useNativeDriver: true, isInteraction: false }),
    ]);
    lift.start();
    return () => lift.stop();
  }, [hop, reaction, run]);

  return (
    <Squish accessibilityLabel="Moka" accessibilityState={{ expanded }} onPress={onPress} style={styles.control}>
      <Animated.View
        style={[styles.frame, {
          transform: [
            { translateY: Animated.add(Animated.multiply(breath, -1.6), Animated.multiply(hop, -8)) },
            { scaleY: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) },
            { rotate: hop.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '5deg'] }) },
          ],
        }]}
      >
        {layers.map(layer => {
          const incoming = layer.key !== visible.key;
          return (
            <Image
              key={layer.key}
              source={layer.source}
              style={[styles.art, incoming && styles.loadingArt]}
              onLoad={incoming ? () => setVisible(layer) : undefined}
              resizeMode="contain"
              fadeDuration={0}
              accessible={false}
              accessibilityIgnoresInvertColors
            />
          );
        })}
      </Animated.View>
    </Squish>
  );
}

const styles = StyleSheet.create({
  control: { width: 78, height: 78, justifyContent: 'center' },
  frame: { width: '100%', height: '100%' },
  art: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  loadingArt: { opacity: 0 },
});
