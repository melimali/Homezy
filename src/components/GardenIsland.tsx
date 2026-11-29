import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, PanResponder, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { tx } from '@/i18n/runtime';
import { Shower } from '@/components/gardenFx';
import { useReduceMotion } from '@/components/motion';
import { PlantArt } from '@/components/GardenArt';
import { FERT_CAP, PLOTS, STAGE_NAMES, isPlotLovedToday, stageOf, type Flower, type Garden, type Plot } from '@/domain/garden';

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
  if (!source || source === failedSource) {
    const svgSize = size * 0.66;
    return (
      <View style={[styles.absolute, { left: x - svgSize / 2, top: y - svgSize * 58 / 60 }]}>
        <PlantArt flower={flower} stage={stage} size={svgSize} pot={false} wilt={wilt} />
      </View>
    );
  }
  return (
    <Image
      source={source}
      onError={() => setFailedSource(source)}
      style={[styles.absolute, {
        width: size, height: size * 1.5, left: x - size / 2, top: y - size * 1.5 * 700 / 768,
        opacity: wilt ? 0.6 : 1,
        transformOrigin: '50% 91%',
        transform: wilt ? [{ rotate: '14deg' }] : undefined,
      }]}
      resizeMode="contain"
    />
  );
}

type GrownPlot = { p: Plot; f?: Flower; g: number };
type Props = {
  plots: GrownPlot[];
  garden: Garden;
  now: number;
  capacity: number;
  selected: string | null;
  wilt: boolean;
  dim: number;
  onSelect: (id: string) => void;
  onEmpty: () => void;
  onWater: (id: string) => void;
  onDragChange: (active: boolean) => void;
  onWaterHint: () => void;
  waterFx: { id: string; count: number };
  /** Bugün kaç saksıya daha sevgi verilebilir (sulama kabı süsü artırır). */
  loveLeft: number;
  /** Süsler: ada genişliği ölçülünce çizilir, ada koordinatlarında. */
  renderDecor?: (width: number) => ReactNode;
};

export function GardenIsland({ plots, garden, now, capacity, selected, wilt, dim, onSelect, onEmpty, onWater, onDragChange, onWaterHint, waterFx, loveLeft, renderDecor }: Props) {
  const [width, setWidth] = useState(0);
  const reduceMotion = useReduceMotion();
  const [drag] = useState(() => new Animated.ValueXY());
  const [dropTarget, setDropTarget] = useState<string>();
  const canX = width - 27;
  const canY = width * 0.74 - 26;
  const bedSize = width * 0.19;
  const targetSize = Math.max(44, bedSize * 0.80);
  const dropInfo = useRef({ loveLeft, canX, canY, garden, now, onDragChange, onWater, onWaterHint, plots, targetSize, width });
  useEffect(() => {
    dropInfo.current = { loveLeft, canX, canY, garden, now, onDragChange, onWater, onWaterHint, plots, targetSize, width };
  }, [loveLeft, canX, canY, garden, now, onDragChange, onWater, onWaterHint, plots, targetSize, width]);
  const wateringPan = useMemo(() => {
    const targetAt = (dx: number, dy: number) => {
      const { loveLeft, canX, canY, garden, now, plots, targetSize, width } = dropInfo.current;
      const index = SLOTS.findIndex(([x, y]) =>
        Math.hypot(canX + dx - x * width, canY + dy - (y - TOP_MARGIN) * width) <= targetSize / 2);
      const plot = plots[index];
      return loveLeft > 0 && plot?.f && plot.g < plot.f.grow && plot.p.fert < FERT_CAP(plot.f) &&
        !isPlotLovedToday(garden, plot.p.id, now) ? plot.p.id : undefined;
    };
    const reset = () => {
      drag.setValue({ x: 0, y: 0 });
      setDropTarget(undefined);
      dropInfo.current.onDragChange(false);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: () => dropInfo.current.onDragChange(true),
      onPanResponderMove: (_, { dx, dy }) => {
        drag.setValue({ x: dx, y: dy });
        setDropTarget(targetAt(dx, dy));
      },
      onPanResponderRelease: (_, { dx, dy }) => {
        const target = targetAt(dx, dy);
        reset();
        if (target) dropInfo.current.onWater(target);
        else if (Math.hypot(dx, dy) < 5) dropInfo.current.onWaterHint();
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => false,
    });
  }, [drag]);
  const labelOf = ({ f, g }: GrownPlot) =>
    f ? fill('{}, {}, {}/{} büyüme', tx(f.name), tx(STAGE_NAMES[stageOf(g, f.grow)]), g, f.grow) : tx('Bahçe yatağı');

  return (
    <>
      <View style={styles.island} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { opacity: dim }]}>
          <Image source={island} style={[styles.terrain, { top: -width * TOP_MARGIN, height: width }]} resizeMode="contain" />
          {width > 0 && SLOTS.map(([u, v], index) => {
            const plot = plots[index];
            const x = u * width;
            const y = (v - TOP_MARGIN) * width;
            const locked = !plot && index >= capacity;
            // Sade görünüm: sadece dolu yataklar ve ekilecek ilk boş yatak çizilir.
            if (!plot && (locked || index !== plots.length)) return null;
            const wet = plot && isPlotLovedToday(garden, plot.p.id, now);
            return (
              <View key={index} style={StyleSheet.absoluteFill}>
                <Image source={wet ? wetBed : dryBed} style={[styles.absolute, {
                  width: bedSize, height: bedSize, left: x - bedSize / 2, top: y - bedSize * 0.45,
                  opacity: locked ? 0.55 : 1,
                }]} resizeMode="contain" />
                {plot?.f && <GardenPlant key={plot.p.id} flower={plot.f} stage={stageOf(plot.g, plot.f.grow)} size={bedSize} x={x} y={y} wilt={wilt} />}
                {!reduceMotion && plot && waterFx.id === plot.p.id && (
                  <View style={[styles.absolute, { left: x - targetSize / 2, top: y - 50, width: targetSize, height: 46 }]}>
                    <Shower fire={waterFx.count} emoji="💧" />
                  </View>
                )}
                {plot?.f && (
                  <View pointerEvents="none" style={[styles.absolute, styles.gbar, { left: x - bedSize * 0.3, top: y + bedSize * 0.2, width: bedSize * 0.6 }]}>
                    <View style={[styles.gbarFill, { width: `${Math.min(100, plot.g / plot.f.grow * 100)}%`, backgroundColor: plot.p.bloomed ? '#F2B8C6' : '#9CCB7A' }]} />
                  </View>
                )}
                {!plot && <Text style={[styles.lock, { left: x - 10, top: y - 12, fontSize: 20 }]}>＋</Text>}
              </View>
            );
          })}
        </View>
        {width > 0 && SLOTS.map(([u, v], index) => {
          const plot = plots[index];
          if (!plot && (index >= capacity || index !== plots.length)) return null;
          const active = !!plot && selected === plot.p.id;
          return (
            <Pressable
              key={index}
              testID={`garden-bed-${index + 1}`}
              accessibilityRole="button"
              accessibilityLabel={plot ? labelOf(plot) : fill('Boş yatak {}, tohum ek', index + 1)}
              accessibilityState={{ selected: active }}
              onPress={plot ? () => onSelect(plot.p.id) : onEmpty}
              onLongPress={!plot ? onEmpty : undefined}
              style={({ pressed }) => [styles.target, {
                left: u * width - targetSize / 2, top: (v - TOP_MARGIN) * width - targetSize / 2,
                width: targetSize, height: targetSize,
              }, (active || pressed) && styles.active, !!plot && dropTarget === plot.p.id && styles.dropTarget]}
            />
          );
        })}
        {width > 0 && renderDecor?.(width)}
        {width > 0 && (
          <Animated.View
            {...wateringPan.panHandlers}
            style={[styles.can, { left: canX - 26, top: canY - 26, transform: drag.getTranslateTransform() }]}
          >
            <Pressable testID="garden-watering-can" accessibilityRole="button" accessibilityLabel="Sulama kabı" onPress={onWaterHint} style={styles.canButton}>
              <Image source={waterCan} resizeMode="contain" style={styles.canArt} />
              <Text style={styles.canCount}>{loveLeft}</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
      {plots.slice(PLOTS.premium).map(plot => (
        <Pressable key={plot.p.id} accessibilityRole="button" onPress={() => onSelect(plot.p.id)} style={styles.extra}>
          <Text style={styles.extraLabel}>{labelOf(plot)}</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  island: { width: '100%', aspectRatio: 1 / 0.74 },
  terrain: { position: 'absolute', width: '100%' },
  absolute: { position: 'absolute' },
  gbar: { height: 5, borderRadius: 3, backgroundColor: 'rgba(40,48,68,0.25)', overflow: 'hidden' },
  gbarFill: { height: '100%', borderRadius: 3 },
  lock: { position: 'absolute', width: 20, fontSize: 13, textAlign: 'center' },
  target: { position: 'absolute', borderRadius: 14 },
  active: { backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 2, borderColor: '#FFF6D9' },
  dropTarget: { borderWidth: 2, borderColor: '#DFF7FF', backgroundColor: 'rgba(106,202,234,0.34)' },
  can: { position: 'absolute', width: 52, height: 52, zIndex: 3 },
  canButton: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  canCount: { position: 'absolute', right: -2, top: -4, minWidth: 18, paddingHorizontal: 4, borderRadius: 9, overflow: 'hidden', backgroundColor: '#78A1BB', color: '#FFFFFF', fontSize: 11, lineHeight: 18, textAlign: 'center' },
  canArt: { width: 48, height: 48 },
  extra: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFF6D9' },
  extraLabel: { color: '#283044' },
});
