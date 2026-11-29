import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, PanResponder, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { tx } from '@/i18n/runtime';
import { useReduceMotion } from '@/components/motion';
import { PlantArt } from '@/components/GardenArt';
import { GardenIcon } from '@/components/GardenIcon';
import { PLOTS, STAGE_NAMES, stageOf, type Flower, type GardenBedProgress } from '@/domain/garden';

const fill = (key: string, ...v: (string | number)[]) => v.reduce<string>((out, x) => out.replace('{}', String(x)), tx(key));

// The coordinates match the nine soil marks in ada_ilkbahar.webp.
const TOP_MARGIN = 0.12;
const SLOTS = [
  [0.50, 0.31],
  [0.36, 0.39], [0.64, 0.39],
  [0.22, 0.47], [0.50, 0.47], [0.78, 0.47],
  [0.36, 0.55], [0.64, 0.55],
  [0.50, 0.63],
] as const;

const island = require('../../assets/bahce/ada/ada_ilkbahar.webp');
const islandShadow = require('../../assets/ev3d/bahce/ev_golge.webp');
const dryBed = require('../../assets/bahce/ada/yatak.webp');
const waterCan = require('../../assets/bahce/dekor/sulama_kabi.webp');
const wetBed = require('../../assets/bahce/ada/yatak_islak.webp');
const stages: readonly ImageSourcePropType[] = [
  require('../../assets/bahce/bitki/govde_0.webp'),
  require('../../assets/bahce/bitki/govde_1.webp'),
  require('../../assets/bahce/bitki/govde_2.webp'),
  require('../../assets/bahce/bitki/govde_3.webp'),
];
const blooms: Readonly<Partial<Record<string, ImageSourcePropType>>> = {
  papatya: require('../../assets/bahce/bitki/cicek_papatya.webp'),
  lale: require('../../assets/bahce/bitki/cicek_lale.webp'),
  aycicegi: require('../../assets/bahce/bitki/cicek_aycicegi.webp'),
  lavanta: require('../../assets/bahce/bitki/cicek_lavanta.webp'),
  gul: require('../../assets/bahce/bitki/cicek_gul.webp'),
  menekse: require('../../assets/bahce/bitki/cicek_menekse.webp'),
};

export function gardenPlantSource(flowerId: string, stage: number) {
  return stage === 5 ? blooms[flowerId] : stages[stage];
}

function GardenPlant({ flower, stage, size, x, y, wilt }: {
  flower: Flower; stage: number; size: number; x: number; y: number; wilt: boolean;
}) {
  const source = gardenPlantSource(flower.id, stage);
  const [failedSource, setFailedSource] = useState<ImageSourcePropType>();
  const [entry] = useState(() => new Animated.Value(1));
  const reduced = useReduceMotion();
  const height = size * 1.5;
  const svgSize = size * 0.66;
  useEffect(() => {
    if (reduced) { entry.setValue(1); return; }
    entry.setValue(0);
    const rise = Animated.timing(entry, { toValue: 1, duration: 430, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false });
    rise.start();
    return () => rise.stop();
  }, [entry, reduced, stage]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.absolute, {
        width: size, height, left: x - size / 2, top: y - height * 700 / 768,
        opacity: entry.interpolate({ inputRange: [0, 1], outputRange: [0.58, wilt ? 0.74 : 1] }),
        transformOrigin: '50% 91%',
        transform: [{ scale: entry.interpolate({ inputRange: [0, 0.72, 1], outputRange: [0.83, 1.045, 1] }) }, { rotate: wilt ? '10deg' : '0deg' }],
      }]}
    >
      {source && source !== failedSource ? (
        <Image source={source} resizeMode="contain" onError={() => setFailedSource(source)} style={styles.plantArt} />
      ) : (
        <View style={[styles.absolute, { left: (size - svgSize) / 2, top: height * 700 / 768 - svgSize * 58 / 60 }]}>
          <PlantArt flower={flower} stage={stage} size={svgSize} pot={false} wilt={wilt} />
        </View>
      )}
    </Animated.View>
  );
}

const DROPS = [-15, -9, -3, 5, 11, 17];

function BedWater({ event, x, y, size }: { event: number; x: number; y: number; size: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    progress.setValue(0);
    const pour = Animated.timing(progress, { toValue: 1, duration: 710, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false });
    pour.start();
    return () => pour.stop();
  }, [event, progress]);

  return (
    <View pointerEvents="none" style={[styles.absolute, { left: x - size / 2, top: y - 35, width: size, height: 41 }]}>
      <Animated.View style={[styles.ripple, {
        opacity: progress.interpolate({ inputRange: [0, 0.4, 0.68, 1], outputRange: [0, 0, 0.9, 0] }),
        transform: [{ scale: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.3, 0.6, 1.3] }) }],
      }]} />
      {DROPS.map((dx, index) => (
        <Animated.View key={dx} style={[styles.waterDrop, {
          opacity: progress.interpolate({ inputRange: [0, 0.16, 0.54, 0.86], outputRange: [0, 0.96, 0.84, 0], extrapolate: 'clamp' }),
          transform: [
            { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [dx * 0.5, dx * 1.22] }) },
            { translateY: progress.interpolate({ inputRange: [0, 0.2, 0.59, 1], outputRange: [2 + index, -7 + index, 24 + index, 32] }) },
            { rotate: `${dx * -1.6}deg` },
          ],
        }]} />
      ))}
    </View>
  );
}

type Props = {
  plots: (GardenBedProgress | undefined)[];
  capacity: number;
  selected: string | null;
  seedBed: number | null;
  waterMode: boolean;
  wilt: boolean;
  dim: number;
  onSelect: (id: string) => void;
  onEmpty: (slot: number) => void;
  onLocked: () => void;
  onWater: (id: string) => void;
  onDragChange: (active: boolean) => void;
  onWaterMode: () => void;
  /** Bugün kaç saksıya daha sevgi verilebilir (sulama kabı süsü artırır). */
  loveLeft: number;
  /** Süsler: ada genişliği ölçülünce, ada koordinatlarında çizilir. */
  renderDecor?: (width: number) => ReactNode;
  waterFx: Readonly<Record<string, number>>;
};

export function GardenIsland({ plots, capacity, selected, seedBed, waterMode, wilt, dim, onSelect, onEmpty, onLocked, onWater, onDragChange, onWaterMode, waterFx, loveLeft, renderDecor }: Props) {
  const [width, setWidth] = useState(0);
  const reduceMotion = useReduceMotion();
  const [drag] = useState(() => new Animated.ValueXY());
  const [dropTarget, setDropTarget] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const canX = width - 35;
  const canY = width * 0.74 - 27;
  const bedSize = width * 0.19;
  // Sade görünüm: dolu yataklar ve ekilecek ilk boş yatak çizilir.
  const firstEmpty = plots.findIndex((p, i) => !p && i < capacity);
  const shown = (index: number) => !!plots[index] || index === firstEmpty || index === seedBed;
  const targetSize = Math.max(48, bedSize * 0.80);
  const dropInfo = useRef({ canX, canY, onDragChange, onWater, plots, targetSize, width });
  useEffect(() => {
    dropInfo.current = { canX, canY, onDragChange, onWater, plots, targetSize, width };
  }, [canX, canY, onDragChange, onWater, plots, targetSize, width]);
  const wateringPan = useMemo(() => {
    const targetAt = (dx: number, dy: number) => {
      const { canX, canY, plots, targetSize, width } = dropInfo.current;
      let index = -1;
      let nearest = targetSize * 0.58;
      SLOTS.forEach(([x, y], i) => {
        const distance = Math.hypot(canX + dx - x * width, canY + dy - (y - TOP_MARGIN) * width);
        if (distance < nearest) { nearest = distance; index = i; }
      });
      const plot = plots[index];
      return plot?.waterable ? plot.p.id : undefined;
    };
    const reset = () => {
      if (reduceMotion) {
        drag.setValue({ x: 0, y: 0 });
      } else {
        Animated.spring(drag, {
          toValue: { x: 0, y: 0 }, damping: 20, stiffness: 240, mass: 0.8, useNativeDriver: true, isInteraction: false,
        }).start();
      }
      setDropTarget(undefined);
      setDragging(false);
      dropInfo.current.onDragChange(false);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.hypot(dx, dy) > 6,
      onPanResponderGrant: () => {
        drag.setValue({ x: 0, y: 0 });
        setDragging(true);
        dropInfo.current.onDragChange(true);
      },
      onPanResponderMove: (_, { dx, dy }) => {
        drag.setValue({ x: dx, y: dy });
        setDropTarget(targetAt(dx, dy));
      },
      onPanResponderRelease: (_, { dx, dy }) => {
        const target = targetAt(dx, dy);
        reset();
        if (target) dropInfo.current.onWater(target);
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => false,
    });
  }, [drag, reduceMotion]);
  const labelOf = ({ f, g }: GardenBedProgress) =>
    f ? fill('{}, {}, {}/{} büyüme', tx(f.name), tx(STAGE_NAMES[stageOf(g, f.grow)]), g, f.grow) : tx('Bahçe yatağı');

  return (
    <>
      <View style={styles.island} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { opacity: dim }]}>
          <Image source={islandShadow} style={styles.islandShadow} resizeMode="stretch" />
          <Image source={island} style={[styles.terrain, { top: -width * TOP_MARGIN, height: width }]} resizeMode="contain" />
          {width > 0 && SLOTS.map(([u, v], index) => {
            const plot = plots[index];
            const x = u * width;
            const y = (v - TOP_MARGIN) * width;
            const locked = !plot && index >= capacity;
            if (!shown(index)) return null;
            return (
              <View key={index} style={StyleSheet.absoluteFill}>
                <Image source={plot?.watered ? wetBed : dryBed} style={[styles.absolute, {
                  width: bedSize, height: bedSize, left: x - bedSize / 2, top: y - bedSize * 0.45,
                  opacity: locked ? 0.55 : 1,
                }]} resizeMode="contain" />
                {plot?.f && <GardenPlant key={plot.p.id} flower={plot.f} stage={stageOf(plot.g, plot.f.grow)} size={bedSize} x={x} y={y} wilt={wilt} />}
              </View>
            );
          })}
        </View>
        {width > 0 && renderDecor?.(width)}
        {!reduceMotion && width > 0 && SLOTS.map(([u, v], index) => {
          const bed = plots[index];
          if (!bed) return null;
          const event = waterFx[bed.p.id];
          return event ? <BedWater key={bed.p.id} event={event} x={u * width} y={(v - TOP_MARGIN) * width} size={targetSize} /> : null;
        })}
        {width > 0 && SLOTS.map(([u, v], index) => {
          const plot = plots[index];
          const locked = !plot && index >= capacity;
          if (!shown(index)) return null;
          const active = plot ? selected === plot.p.id : seedBed === index;
          const watered = plot?.watered;
          const marked = (waterMode || dragging) && plot?.waterable;
          const targeted = !!plot && dropTarget === plot.p.id;
          const ready = plot?.ready;
          const icon = locked ? 'lock' : !plot ? 'plus' : ready ? 'star' : watered ? 'check' : marked ? 'water' : null;
          return (
            <Pressable
              key={index}
              testID={`garden-bed-${index + 1}`}
              accessibilityRole="button"
              accessibilityLabel={plot ? labelOf(plot) : locked ? fill('Premium yatağı {}', index + 1) : fill('Boş yatak {}, tohum ek', index + 1)}
              accessibilityHint={marked ? tx('Bu yatağı sula') : undefined}
              accessibilityState={{ selected: active }}
              onPress={() => plot ? onSelect(plot.p.id) : locked ? onLocked() : onEmpty(index)}
              style={[styles.target, {
                left: u * width - targetSize / 2, top: (v - TOP_MARGIN) * width - targetSize / 2,
                width: targetSize, height: targetSize,
              }]}
            >
              {({ pressed }) => (
                <>
                  {(active || pressed || marked || targeted) && (
                    <Svg pointerEvents="none" width={bedSize * 0.98} height={bedSize * 0.63} viewBox="0 0 68 44" style={styles.bedRing}>
                      <Path d="M32 2Q34 1 36 2L66 20Q68 22 66 24L36 42Q34 43 32 42L2 24Q0 22 2 20Z"
                        stroke={marked || targeted ? '#C8F7FF' : '#FFF0B5'} strokeWidth={targeted ? 3 : 2.4}
                        fill={marked || targeted ? '#63C9E0' : '#FFD993'} fillOpacity={targeted || pressed ? 0.38 : 0.18} />
                    </Svg>
                  )}
                  {icon && <View pointerEvents="none" style={[styles.marker, !plot && styles.emptyMarker, ready && styles.readyMarker, (marked || watered) && !ready && styles.waterMarker]}>
                    <GardenIcon name={icon} color={ready ? '#69400B' : !plot ? '#FFF1CD' : '#17394C'} size={12} />
                  </View>}
                </>
              )}
            </Pressable>
          );
        })}
        {width > 0 && !waterMode && !dragging && SLOTS.map(([u, v], index) => {
          const plot = plots[index];
          if (!plot?.ready || !plot.f) return null;
          const blossomY = (v - TOP_MARGIN) * width - bedSize * (gardenPlantSource(plot.f.id, 5) ? 0.6 : 0.5);
          const blossomWidth = bedSize * 0.57;
          const blossomHeight = bedSize * 0.44;
          return (
            <Pressable
              key={plot.p.id}
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no"
              onPress={() => onSelect(plot.p.id)}
              style={[styles.absolute, {
                left: u * width - blossomWidth / 2, top: blossomY - blossomHeight / 2,
                width: blossomWidth, height: blossomHeight,
              }]}
            />
          );
        })}
        {width > 0 && (
          <Animated.View
            {...wateringPan.panHandlers}
            style={[styles.can, { left: canX - 26, top: canY - 26, transform: drag.getTranslateTransform() }]}
          >
            <Pressable
              testID="garden-watering-can"
              accessibilityRole="button"
              accessibilityLabel={tx('Sulama kabı')}
              accessibilityHint={tx('Dokunup yatak seç veya sulama kabını sürükle.')}
              accessibilityState={{ selected: waterMode }}
              onPress={onWaterMode}
              style={({ pressed }) => [styles.canButton, (pressed || waterMode || dragging) && styles.canActive]}
            >
              <Image source={waterCan} resizeMode="contain" style={styles.canArt} />
              <Text style={styles.canCount}>{loveLeft}</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
      {plots.slice(PLOTS.premium).map(plot => plot && (
        <Pressable key={plot.p.id} accessibilityRole="button" accessibilityState={{ selected: selected === plot.p.id }} onPress={() => onSelect(plot.p.id)} style={styles.extra}>
          <Text style={styles.extraLabel}>{labelOf(plot)}</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  island: { width: '100%', aspectRatio: 1 / 0.74 },
  islandShadow: { position: 'absolute', left: '8%', bottom: '5%', width: '84%', height: '19%', opacity: 0.58 },
  terrain: { position: 'absolute', width: '100%' },
  absolute: { position: 'absolute' },
  plantArt: { width: '100%', height: '100%' },
  target: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  bedRing: { position: 'absolute' },
  marker: { width: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E4EDE1' },
  emptyMarker: { backgroundColor: 'rgba(52,37,29,0.66)', borderWidth: 1, borderColor: 'rgba(255,236,190,0.42)' },
  readyMarker: { backgroundColor: '#FFCF77', position: 'absolute', bottom: 0, right: 1 },
  waterMarker: { backgroundColor: '#C9F0F4' },
  waterDrop: { position: 'absolute', left: '50%', top: 3, borderRadius: 4, width: 4, height: 8, backgroundColor: '#C0F1FF' },
  ripple: { position: 'absolute', alignSelf: 'center', bottom: 2, width: 27, height: 12, borderWidth: 1.4, borderRadius: 15, borderColor: '#B2EFFE' },
  can: { position: 'absolute', width: 52, height: 52, zIndex: 3 },
  canButton: { flex: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 26, borderWidth: 1, borderColor: 'rgba(234,250,240,0.52)', backgroundColor: 'rgba(23,46,46,0.8)' },
  canActive: { borderColor: '#B5EAED', backgroundColor: '#286473' },
  canCount: { position: 'absolute', right: -2, top: -4, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, overflow: 'hidden', backgroundColor: '#78A1BB', color: '#FFFFFF', fontSize: 11, lineHeight: 18, textAlign: 'center' },
  canArt: { width: 39, height: 39 },
  extra: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFF6D9' },
  extraLabel: { color: '#283044' },
});
