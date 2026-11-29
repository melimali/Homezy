import { useBusy } from '@/components/BusyOverlay';
import { useRouter } from '@/lib/nav';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { PlantArt } from '@/components/GardenArt';
import { GardenIcon, GreenhouseArt, type GardenIconName } from '@/components/GardenIcon';
import { LofiPlayerModal } from '@/components/LofiPlayerModal';
import { useToast } from '@/components/Toast';
import { GardenDecor } from '@/components/GardenDecor';
import { GardenIsland } from '@/components/GardenIsland';
import { GardenMoka, type GardenReaction } from '@/components/GardenMoka';
import { GardenScene, phaseOf } from '@/components/GardenScene';
import Svg, { Ellipse as SEllipse } from 'react-native-svg';
import { Shower, Sway, Wander } from '@/components/gardenFx';
import { Appear, Burst, Pulse, useReduceMotion } from '@/components/motion';
import { BackLink, Btn, Card, EmptyMsg, Screen, Sheet, T } from '@/components/ui';
import {
  FERT_CAP, FERTS, bestStreak, claimBug, FLOWER, FLOWERS, hasGlass, loveLeft, loveLimit, PLOTS, STAGE_NAMES, fedToday, gardenBeds, gardenCare, gardenRank, growth,
  monthFlower, pinGardenBeds, plantsWilted, stageOf, waterPlot, type Flower, type GardenBedProgress, type Plot,
} from '@/domain/garden';
import { DECOR, PERSONAS, type Extra } from '@/domain/items';
import { dayKey, houseProgress } from '@/domain/play';
import { uid } from '@/domain/logic';
import { tx } from '@/i18n/runtime';
import { useNow } from '@/hooks/useNow';
import { sfx } from '@/lib/sfx';
import { useSky } from '@/lib/weather';
import { usePlay } from '@/play/usePlay';
import { usePurchases } from '@/purchases/PurchasesProvider';
import { useStore } from '@/store/AppStore';
import { fonts, radius, useColors } from '@/theme';

type Tab = 'cicek' | 'gubre' | 'sus' | 'album';

const GARDEN_TABS: { k: Tab; icon: GardenIconName; label: string }[] = [
  { k: 'cicek', icon: 'seed', label: 'Tohumlar' },
  { k: 'gubre', icon: 'fertilizer', label: 'Gübre' },
  { k: 'sus', icon: 'decor', label: 'Süsler' },
  { k: 'album', icon: 'album', label: 'Albüm' },
];
const PHASE_LABELS = { dawn: 'Sabah', day: 'Gündüz', dusk: 'Akşam', night: 'Gece' } as const;
const seedList = [...FLOWERS].sort((a, b) => a.price - b.price);
const decorList = [...DECOR].sort((a, b) => a.price - b.price);
const birdHouse = require('../../assets/ev3d/bahce/kus_evi.webp');
const shadeTree = require('../../assets/ev3d/bahce/agac_yuvarlak.webp');
const fill = (key: string, ...values: (string | number)[]) => values.reduce<string>((out, value) => out.replace('{}', () => String(value)), tx(key));

/**
 * Moka'nın bahçesi: puanları harcamanın ikinci yeri. Tohum al, saksıya ek, her gün iş yaptıkça büyüsün,
 * açınca albüme al; albümdeki çiçekler 3B evin bahçesinde saksı olarak durur. Kurallar src/domain/garden.ts'te.
 */
export default function Bahce() {
  const c = useColors();
  const router = useRouter();
  const now = useNow();
  const { height: viewportHeight } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(0);
  const toast = useToast();
  const { state: S, update, get } = useStore();
  const { spend } = usePlay();
  const P = S.play;
  const G = P.garden;
  const { premium } = usePurchases();
  const [tab, setTab] = useState<Tab | null>(null);
  const [mokaTalks, setMokaTalks] = useState(true);
  const [watering, setWatering] = useState(false);
  const [waterMode, setWaterMode] = useState(false);
  const [waterFx, setWaterFx] = useState<Record<string, number>>({});
  const [harvestFx, setHarvestFx] = useState(0);
  const [reaction, setReaction] = useState<GardenReaction | null>(null);
  const [selected, select] = useState<string | null>(null);
  const [seedBed, setSeedBed] = useState<number | null>(null);
  const [planting, setPlanting] = useState<string | null>(null);
  const purchasePending = useRef(false);
  const [detailFlower, setDetailFlower] = useState<Flower | null>(null);
  const [lofiOpen, setLofiOpen] = useState(false);
  useBusy(planting !== null);

  useEffect(() => {
    if (!reaction) return;
    const timer = setTimeout(() => setReaction(null), 2400);
    return () => clearTimeout(timer);
  }, [reaction]);

  const openTools = (next: Tab, slot: number | null = null) => {
    setWaterMode(false);
    setSeedBed(slot);
    setTab(next);
  };
  const closeTools = () => {
    if (purchasePending.current) return;
    setTab(null);
    setSeedBed(null);
    setDetailFlower(null);
  };
  const goPremium = () => {
    if (purchasePending.current) return;
    closeTools();
    router.push('/premium');
  };

  // Açan her çiçekte yıldız saçılsın: açılıştaki sayıdan fazlası (albüme almak sayıyı değiştirmez).
  const blooms = G.plots.filter(p => p.bloomed).length + Object.values(G.album).reduce((s, n) => s + n, 0);
  const [blooms0] = useState(blooms);
  const fire = Math.max(0, blooms - blooms0) + harvestFx;
  const maxPlots = premium.active ? PLOTS.premium : PLOTS.free;
  const full = G.plots.length >= maxPlots;
  const month = monthFlower(now);
  const sky = useSky();
  const hour = new Date(now).getHours();
  const phase = phaseOf(hour, sky);

  const progress = houseProgress(P.days, now, P.frozen);
  const wilt = plantsWilted(progress) && !hasGlass(P, now);
  const bugReady = P.owned.includes('ugurbocegi') && P.garden.bug !== dayKey(now);
  const claimBugToday = () => {
    const res: { flower?: Flower } = {};
    update(draft => { res.flower = claimBug(draft.play, now); });
    if (res.flower) { sfx('party'); toast(`🐞 Uğur böceği ${res.flower.name} saksısına +1 büyüme getirdi!`); }
    else toast(tx('Büyüyen saksı yok. Önce bir tohum ek 🌱'));
  };
  const care = useMemo(() => gardenCare(P, maxPlots, now), [P, maxPlots, now]);
  const focused = care.occupied.find(entry => entry.p.id === selected);
  const activeWater = waterMode && care.waterable.length > 0;
  const readyCount = care.ready.length;

  // Hedefe ulaşan saksı açar: bir kere kutlama.
  const fresh = care.ready.filter(x => !x.p.bloomed).map(x => x.p.id).join(',');
  useEffect(() => {
    if (!fresh) return;
    const ids = fresh.split(',');
    update(D => {
      for (const p of D.play.garden.plots) if (ids.includes(p.id)) p.bloomed = true;
    });
    const names = ids.map(id => FLOWER[G.plots.find(p => p.id === id)?.flower ?? '']?.name).filter(Boolean);
    sfx('party');
    toast(`🌸 ${names.join(', ')} açtı! Albüme alabilirsin.`);
  }, [fresh, update, toast, G.plots]);

  const growing = care.occupied.filter(x => x.f && !x.ready);
  const hasHammock = P.owned.includes('hamak');
  const message = activeWater ? fill('{} yatak kaldı. Sulamak için mavi yatağa dokun.', care.waterable.length)
    : reaction ? fill(
      reaction.kind === 'water' ? '{} sulandı · +1 büyüme' : reaction.kind === 'harvest' ? '{} albümünde!' : '{} ekildi!',
      tx(reaction.flower),
    )
      : tx(readyCount ? 'Açan çiçekleri albümüne alabilirsin.'
        : wilt && G.plots.length ? 'Bir iş tamamla, çiçekler yeniden canlansın.'
          : growing.length ? 'Her tamamlanan iş çiçeklerine büyüme verir.'
            : 'Boş bir yatağa dokun, ilk tohumunu ek.');

  const rank = gardenRank(G.album);
  const albumTypesCount = FLOWERS.filter(f => G.album[f.id] > 0).length;
  const nextGoal = [3, 6, 10, 14].find(n => n > albumTypesCount);
  const butterflies = [
    { top: '30%', left: '18%', color: '#F2A7C3' },
    { top: '40%', left: '62%', color: '#FFD76A' },
    { top: '25%', left: '70%', color: '#9CC8F0' },
  ].slice(0, phase === 'night' || sky.kind !== 'clear' ? 0 : Math.min(3, Math.max(1, Math.ceil(blooms / 2)))) as { top: `${number}%`; left: `${number}%`; color: string }[];
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!line) return;
    const timer = setTimeout(() => setLine(null), 6000);
    return () => clearTimeout(timer);
  }, [line]);
  const mokaSays = (seed: number) => { sfx('coin'); setLine(tx(MOKA_LINES[seed % MOKA_LINES.length])); setMokaTalks(true); };

  const waterBed = (id: string) => {
    const at = Date.now();
    const result: { flower?: Flower } = {};
    const updated = update(draft => { result.flower = waterPlot(draft.play, id, at); });
    if (!result.flower) {
      if (loveLeft(get().play, at) <= 0) toast(fill('Bugünlük sevgi bitti ({} saksı). Sulama kabı süsüyle 5 saksıya verirsin 🚿', loveLimit(get().play)));
      return;
    }
    sfx('tap');
    if (!gardenCare(updated.play, maxPlots, at).waterable.length) setWaterMode(false);
    setWaterFx(effect => ({ ...effect, [id]: (effect[id] ?? 0) + 1 }));
    setReaction({ kind: 'water', flower: result.flower.name });
  };

  const harvestBed = (id: string) => {
    const result: { flower?: Flower } = {};
    const updated = update(draft => {
      const { garden } = draft.play;
      const index = garden.plots.findIndex(p => p.id === id);
      if (index < 0) return;
      const plot = garden.plots[index];
      const flower = FLOWER[plot.flower];
      if (!flower || growth(draft.play, plot) < flower.grow) return;
      pinGardenBeds(garden.plots);
      garden.plots.splice(index, 1);
      garden.album[flower.id] = (garden.album[flower.id] ?? 0) + 1;
      result.flower = flower;
    });
    if (!result.flower) return;
    sfx('coin');
    setHarvestFx(count => count + 1);
    setReaction({ kind: 'harvest', flower: result.flower.name });
    setWaterFx(current => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
    select(gardenCare(updated.play, maxPlots).ready[0]?.p.id ?? null);
  };

  const selectBed = (id: string) => {
    const entry = care.occupied.find(item => item.p.id === id);
    if (activeWater && entry?.waterable) {
      waterBed(id);
      return;
    }
    setWaterMode(false);
    select(current => current === id ? null : id);
  };

  const tapCan = () => {
    if (activeWater) { setWaterMode(false); return; }
    if (focused?.waterable) { waterBed(focused.p.id); return; }
    if (!care.waterable.length) { toast(tx('Şu an sulanacak yatak yok.')); return; }
    select(null);
    setWaterMode(true);
  };

  const openNext = () => {
    if (care.next === 'harvest') {
      setWaterMode(false);
      select(care.ready[0].p.id);
    } else if (care.next === 'water') {
      tapCan();
    } else if (care.next === 'plant') {
      openTools('cicek', care.firstEmpty);
    } else {
      openTools('album');
    }
  };

  const plantSeed = async (f: Flower) => {
    if (purchasePending.current) return;
    const current = get().play.garden.plots;
    const occupied = gardenBeds(current);
    const firstOpen = occupied.findIndex((p, slot) => !p && slot < maxPlots);
    if (current.length >= maxPlots || firstOpen < 0) {
      toast(tx('Bütün saksılar dolu. Açan çiçeği albüme al, yer açılsın 🌸'));
      return;
    }
    const chosen = seedBed !== null && seedBed < maxPlots && !occupied[seedBed] ? seedBed : firstOpen;
    purchasePending.current = true;
    setPlanting(f.id);
    const id = `${f.id}-${uid()}`;
    try {
      const result = await spend(f.id, draft => {
        const play = draft.play;
        const currentBeds = pinGardenBeds(play.garden.plots);
        const fallback = currentBeds.findIndex((p, slot) => !p && slot < maxPlots);
        const slot = !currentBeds[chosen] ? chosen : fallback >= 0 ? fallback : undefined;
        const today = dayKey();
        play.garden.plots.push({ id, slot, flower: f.id, day: today, base: play.log[today]?.length ?? 0, fert: 0 });
      });
      if (!result.ok) { toast(result.error); return; }
      sfx('coin');
      setDetailFlower(null);
      setTab(null);
      setSeedBed(null);
      select(id);
      setReaction({ kind: 'plant', flower: f.name });
    } finally {
      purchasePending.current = false;
      setPlanting(null);
    }
  };

  return (
    <Screen header={false} tone="sage" scrollEnabled={!watering} scrollRef={scroll} onScrollY={y => { scrollY.current = y; }}>
      <BackLink label="" right={
        <View style={styles.hud}>
          <View style={[styles.hudPill, { backgroundColor: c.surface, borderColor: c.line }]}>
            <GardenIcon name="star" color={c.warm} size={19} />
            <Pulse on={P.points}><T v="bold" noTx>{P.points.toLocaleString()}</T></Pulse>
          </View>
          {progress.streak > 0 && (
            <View style={[styles.hudPill, { backgroundColor: c.surface, borderColor: c.line }]}>
              <T v="small" noTx>{fill('{} günlük seri', progress.streak)}</T>
            </View>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx('Pikap (ASMR)')}
            onPress={() => setLofiOpen(true)}
            style={({ pressed }) => [styles.hudPill, { backgroundColor: c.surface, borderColor: c.line, opacity: pressed ? 0.7 : 1 }]}
          >
            <GardenIcon name="note" color={c.ink} />
          </Pressable>
        </View>
      } />

      <View style={styles.bed}>
        <GardenScene hour={hour} sky={sky} blooms={readyCount} />
        <View style={styles.sceneHeading} pointerEvents="none">
          <T v="tiny" style={styles.scenePhase}>{PHASE_LABELS[phase]}</T>
          <T v="h1" accessibilityRole="header" style={styles.sceneTitle}>Moka&apos;nın bahçesi</T>
          <View style={styles.sceneStats}>
            <View style={[styles.sceneTag, { flexDirection: 'column', alignItems: 'flex-start', gap: 4 }]}>
              <T v="tiny" style={styles.sceneTagText}>{rank.title} · {albumTypesCount}{nextGoal ? ` / ${nextGoal}` : ''} {tx('çiçek türü')}</T>
              {nextGoal && <View style={styles.rankBar}><View style={[styles.rankFill, { width: `${albumTypesCount / nextGoal * 100}%` }]} /></View>}
            </View>
            <View style={styles.sceneTag}>
              <GardenIcon name="beds" color="#FFF0CA" size={16} />
              <T v="tiny" noTx style={styles.sceneTagText}>{fill('{}/{} yatak dolu', G.plots.length, maxPlots)}</T>
            </View>
            {readyCount > 0 && (
              <View style={styles.sceneTag}>
                <GardenIcon name="star" color="#FFD991" size={16} />
                <T v="tiny" noTx style={styles.sceneTagText}>{fill('{} çiçek hazır', readyCount)}</T>
              </View>
            )}
          </View>
        </View>

        {butterflies.map((b, i) => (
          <Butterfly key={i} top={b.top} left={b.left} color={b.color} delay={i * 900} onTap={() => mokaSays(i + blooms)} />
        ))}
        <View style={styles.islandStage}>
          {P.owned.includes('sera') && <View pointerEvents="none" style={styles.greenhouse}><GreenhouseArt /></View>}
          {P.owned.includes('ugurbocegi') && (
            <Pressable accessibilityRole="button" accessibilityLabel={tx('Uğur böceği evi')} style={styles.birdHouse}
              onPress={() => (bugReady ? claimBugToday() : toast(tx('Uğur böcekleri yarın yine bir hediye getirir 🐞')))}>
              <Image accessible={false} source={birdHouse} style={styles.birdHouseArt} resizeMode="contain" />
              <Text style={styles.ladybug}>{bugReady ? '🐞✨' : '🐞'}</Text>
            </Pressable>
          )}
          {hasHammock && (
            <View pointerEvents="none" style={styles.hammock}>
              <Image accessible={false} source={shadeTree} style={styles.shadeTree} resizeMode="contain" />
              <Text style={styles.hammockArt}>🪢</Text>
            </View>
          )}
          <GardenIsland
            plots={care.beds}
            capacity={maxPlots}
            selected={selected}
            seedBed={seedBed}
            waterMode={activeWater}
            wilt={wilt}
            dim={phase === 'night' ? 0.84 : phase === 'dusk' ? 0.94 : 1}
            onSelect={selectBed}
            onEmpty={slot => openTools('cicek', slot)}
            onLocked={goPremium}
            onWater={waterBed}
            onDragChange={setWatering}
            waterFx={waterFx}
            onWaterMode={tapCan}
            loveLeft={loveLeft(P, now)}
            renderDecor={width => (
              <GardenDecor width={width} owned={[]} best={bestStreak(P.days)} night={phase === 'night'} glass={false}
                bugReady={false} onBug={claimBugToday} onTip={toast} />
            )}
          />
        </View>

        <View style={styles.guide}>
          <GardenMoka
            fur={P.mokaFur}
            pose={readyCount ? 'cheer' : wilt && G.plots.length ? 'sad' : phase === 'night' && !mokaTalks ? 'sleepy' : 'happy'}
            reaction={reaction}
            expanded={mokaTalks}
            onPress={() => mokaSays(Math.floor(Math.random() * MOKA_LINES.length))}
          />
          {(mokaTalks || activeWater || !!reaction) && (
            <View style={[styles.bubble, activeWater && styles.waterBubble]} pointerEvents="none">
              <T v="small" noTx style={styles.bubbleT} accessibilityLiveRegion="polite">{line ?? message}</T>
            </View>
          )}
        </View>
        <Burst fire={fire} />
      </View>

      {focused?.f ? (
        <View key={focused.p.id} onLayout={({ nativeEvent: { layout } }) => {
          const offset = layout.y + layout.height - viewportHeight + 38;
          if (offset > scrollY.current + 6) scroll.current?.scrollTo({ y: offset, animated: !reduceMotion });
        }}>
          <PlotActions
            bed={focused}
            onWater={() => waterBed(focused.p.id)}
            onHarvest={() => harvestBed(focused.p.id)}
            onDone={() => select(null)}
            onOpenDetail={setDetailFlower}
            onFertilize={() => openTools('gubre')}
          />
        </View>
      ) : <GardenCareCard care={care} activeWater={activeWater} onNext={openNext} onStop={() => setWaterMode(false)} />}

      <View style={[styles.dock, { backgroundColor: c.surface, borderColor: c.line }]}>
        {GARDEN_TABS.map(({ k, icon, label }) => (
          <Pressable
            key={k}
            testID={`garden-tools-${k}`}
            accessibilityRole="button"
            accessibilityLabel={tx(label)}
            accessibilityState={{ expanded: tab === k }}
            onPress={() => openTools(k)}
            style={({ pressed }) => [styles.tool, { opacity: pressed ? 0.68 : 1 }]}
          >
            <View style={[styles.toolIcon, { backgroundColor: k === 'cicek' ? c.accentSoft : k === 'gubre' ? c.glow : k === 'sus' ? c.lavenderSoft : c.roseSoft }]}>
              <GardenIcon name={icon} color={k === 'cicek' ? c.ok : k === 'gubre' ? c.glowInk : c.ink} />
            </View>
            <T v="tiny" style={styles.toolName}>{label}</T>
          </Pressable>
        ))}
      </View>

      <LofiPlayerModal open={lofiOpen} onClose={() => setLofiOpen(false)} />

      <Sheet open={tab !== null || detailFlower !== null} onClose={closeTools} pose="plants" scroll>
        <View style={styles.panelHeading}>
          <T v="h2" accessibilityRole="header" style={styles.panelTitle}>
            {detailFlower?.name ?? GARDEN_TABS.find(item => item.k === tab)?.label}
          </T>
          <GardenClose onPress={closeTools} disabled={planting !== null} />
        </View>
        {detailFlower ? (
          <View style={styles.detail}>
            <PlantArt flower={detailFlower} stage={5} size={112} />
            <View style={styles.detailFacts}>
              <T v="small" noTx>{fill('{} büyümede açar', detailFlower.grow)}</T>
              <T v="small" noTx>{fill('Albümde {} adet', G.album[detailFlower.id] ?? 0)}</T>
            </View>
            {!!detailFlower.story && (
              <Card style={{ width: '100%', gap: 8, backgroundColor: c.surface2 }}>
                <T v="small">{detailFlower.story}</T>
              </Card>
            )}
            {tab && <Btn kind="soft" label="Geri" onPress={() => setDetailFlower(null)} block />}
          </View>
        ) : (
          <>
            {tab === 'cicek' && (
              <View style={styles.panelList}>
                {full ? <T v="small">Bütün saksılar dolu. Açan çiçeği albüme al, yer açılsın 🌸</T>
                  : seedBed !== null && <T v="small" noTx>{fill('Yatak {} için tohum seç', seedBed + 1)}</T>}
                {seedList.map(f => (
                  <SeedRow key={f.id} f={f} month={f.id === month.id} disabled={full || planting !== null} loading={planting === f.id}
                    premium={premium.active} points={P.points} onSelect={setDetailFlower} onPlant={plantSeed} onPremium={goPremium} />
                ))}
              </View>
            )}
            {tab === 'gubre' && (
              <View style={styles.panelList}>
                <T v="small">Gübre bir saksıyı hızlandırır, ama bir çiçeğin en fazla yarısını verebilir: gerisi iş yaparak büyür.</T>
                {growing.length ? (
                  [...growing].sort((a, b) => Number(b.p.id === selected) - Number(a.p.id === selected))
                    .map(x => <FertRow key={x.p.id} plot={x.p} />)
                ) : (
                  <EmptyMsg pose="plants">Büyüyen bir saksı yok. Önce bir tohum ek 🌱</EmptyMsg>
                )}
              </View>
            )}
            {tab === 'sus' && (
              <View style={styles.panelList}>
                <View style={styles.grid}>
                  {decorList.map(d => <ExtraCard key={d.id} x={d} onPremium={goPremium} />)}
                </View>
                <T v="h3">Ev kişiliği</T>
                <Personas onPremium={goPremium} />
              </View>
            )}
            {tab === 'album' && (
              <>
                <View style={[styles.collection, { backgroundColor: c.accentSoft }]}>
                  <T v="bold" style={{ flex: 1 }}>{rank.title}</T>
                  <T v="bold" noTx>{albumTypesCount} / {FLOWERS.length}</T>
                  <GardenProgress value={albumTypesCount} max={FLOWERS.length} label="Albüm" />
                </View>
                <Album onSelect={setDetailFlower} onSeeds={() => openTools('cicek')} />
              </>
            )}
          </>
        )}
      </Sheet>
    </Screen>
  );
}


function GardenClose({ onPress, disabled = false }: { onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tx('Kapat')}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.close, { backgroundColor: c.surface2, opacity: disabled || pressed ? 0.55 : 1 }]}
    >
      <GardenIcon name="close" color={c.ink} />
    </Pressable>
  );
}

function GardenProgress({ value, max, label }: { value: number; max: number; label: string }) {
  const c = useColors();
  const amount = Math.max(0, Math.min(value, max));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={tx(label)}
      accessibilityValue={{ min: 0, now: amount, max }}
      style={[styles.bar, { backgroundColor: c.line }]}
    >
      <View style={[styles.barFill, { width: `${max ? amount / max * 100 : 0}%`, backgroundColor: c.accent }]} />
    </View>
  );
}

const CARE_COPY = {
  harvest: { icon: 'star', title: 'Hasat zamanı', action: 'Çiçeği gör' },
  water: { icon: 'water', title: 'Sırada sulama', action: 'Yatak seç' },
  plant: { icon: 'seed', title: 'Ekim için yer var', action: 'Tohum seç' },
  wait: { icon: 'check', title: 'Bugünkü bakım tamam', action: 'Albümü aç' },
} as const;

function GardenCareCard({ care, activeWater, onNext, onStop }: {
  care: ReturnType<typeof gardenCare>;
  activeWater: boolean;
  onNext: () => void;
  onStop: () => void;
}) {
  const c = useColors();
  const copy = activeWater ? CARE_COPY.water : CARE_COPY[care.next];
  const note = activeWater ? fill('{} yatak kaldı', care.waterable.length)
    : care.next === 'harvest' ? fill('{} çiçek hazır', care.ready.length)
      : care.next === 'water' ? fill('{} yatak sulanabilir', care.waterable.length)
        : care.next === 'plant' ? fill('Yatak {} ekime hazır', care.firstEmpty + 1)
          : care.watered ? fill('{} yatak bugün sulandı', care.watered) : tx('Çiçeklerin büyümeye devam ediyor.');
  const accent = activeWater || care.next === 'water' ? c.accentSoft : care.next === 'harvest' ? c.glow : c.sageSoft;

  return (
    <View style={[styles.careCard, { backgroundColor: c.surface, borderColor: c.line }]}>
      <View style={styles.careBody}>
        <View style={[styles.careIcon, { backgroundColor: accent }]}>
          <GardenIcon name={copy.icon} color={care.next === 'harvest' && !activeWater ? c.glowInk : c.ok} />
        </View>
        <View style={styles.plotCopy}>
          <T v="bold" accessibilityRole="header">{activeWater ? 'Sulama modu' : copy.title}</T>
          <T v="tiny" noTx>{note}</T>
        </View>
      </View>
      <Btn small kind={activeWater ? 'soft' : 'primary'} label={activeWater ? 'Bitir' : copy.action} onPress={activeWater ? onStop : onNext} />
    </View>
  );
}

function PlotActions({ bed, onDone, onOpenDetail, onWater, onFertilize, onHarvest }: {
  bed: GardenBedProgress;
  onDone: () => void;
  onOpenDetail: (f: Flower) => void;
  onWater: () => void;
  onFertilize: () => void;
  onHarvest: () => void;
}) {
  const c = useColors();
  const { p: plot, f, g, ready: complete, watered: lovedToday, waterable } = bed;
  if (!f) return null;
  const stage = stageOf(g, f.grow);

  return (
    <Appear>
      <View style={[styles.plotCard, { backgroundColor: c.surface, borderColor: c.line }]}>
        <View style={styles.plotHeading}>
          <View style={[styles.plotArt, { backgroundColor: complete ? c.glow : c.accentSoft }]}>
            <PlantArt flower={f} stage={stage} size={46} />
          </View>
          <View style={styles.plotCopy}>
            <T v="h3">{f.name}</T>
            <T v="tiny" noTx>{tx(STAGE_NAMES[stage])} · {g}/{f.grow}</T>
          </View>
          <GardenClose onPress={onDone} />
        </View>
        <GardenProgress value={g} max={f.grow} label={f.name} />
        {complete && <T v="small">Açtı! Albüme alınca saksı boşalır, çiçek evinin bahçesine geçer.</T>}
        {!complete && <T v="small" noTx accessibilityLiveRegion="polite">{lovedToday ? tx('Bugün sulandı') : fill('Açmasına {} büyüme kaldı', f.grow - g)}</T>}
        <View style={styles.plotButtons}>
          {complete ? (
            <Btn kind="primary" label="Albüme al" onPress={onHarvest} style={styles.primaryAction} />
          ) : (
            <>
              {waterable && <Btn kind="primary" label="Sula · +1" onPress={onWater} style={styles.primaryAction} />}
              {plot.fert < FERT_CAP(f) && <Btn kind="soft" label="Gübre" onPress={onFertilize} />}
            </>
          )}
          <Btn kind="soft" label="Detay" onPress={() => onOpenDetail(f)} />
        </View>
      </View>
    </Appear>
  );
}

function SeedRow({ f, month, disabled, loading, points, premium, onSelect, onPlant, onPremium }: {
  f: Flower; month: boolean; disabled: boolean; loading: boolean; points: number; premium: boolean;
  onSelect: (f: Flower) => void; onPlant: (f: Flower) => void; onPremium: () => void;
}) {
  const c = useColors();
  const locked = f.premium && !premium;
  const short = f.price > points;

  return (
    <View style={[styles.row, { backgroundColor: month ? c.glow : c.surface2 }]}>
      <Pressable
        onPress={() => onSelect(f)}
        disabled={loading}
        accessibilityRole="button"
        accessibilityLabel={fill('{} detaylarını gör', tx(f.name))}
        style={({ pressed }) => [styles.seedInfo, { opacity: pressed ? 0.65 : 1 }]}
      >
        <View style={[styles.seedArt, { backgroundColor: month ? c.surface : c.accentSoft }]}>
          <PlantArt flower={f} stage={5} size={37} />
        </View>
        <View style={styles.plotCopy}>
          <T v="bold" style={{ color: month ? c.glowInk : c.ink }}>{f.name}</T>
          <T v="tiny" noTx style={{ color: month ? c.glowInk : c.muted }}>
            {fill(month ? 'Ayın çiçeği · {} büyümede açar' : '{} büyümede açar', f.grow)}
          </T>
        </View>
      </Pressable>
      {locked ? (
        <Btn small label="Premium" onPress={onPremium} />
      ) : (
        <Btn small kind={short || disabled ? 'soft' : 'primary'} label={`⭐ ${f.price}`}
          accessibilityLabel={fill('{} ek · {} puan', tx(f.name), f.price)}
          loading={loading} disabled={short || disabled} onPress={() => onPlant(f)} />
      )}
    </View>
  );
}

function FertRow({ plot }: { plot: Plot }) {
  const c = useColors();
  const now = useNow();
  const toast = useToast();
  const { state: S } = useStore();
  const { spend } = usePlay();
  const [busy, setBusy] = useState<string | null>(null);
  const pending = useRef(false);
  useBusy(!!busy);
  const [rain, setRain] = useState<{ n: number; e: string }>({ n: 0, e: '💧' });
  const f = FLOWER[plot.flower]!;
  const room = Math.max(0, FERT_CAP(f) - plot.fert);
  const g = growth(S.play, plot, now);

  const feed = async (id: string) => {
    if (pending.current) return;
    const fert = FERTS.find(x => x.id === id)!;
    const gain = Math.min(fert.grow, room, f.grow - g);
    if (gain <= 0) return;
    pending.current = true;
    setBusy(id);
    try {
      const r = await spend(id, D => {
        const G = D.play.garden;
        const today = dayKey();
        if (G.fed.day !== today) G.fed = { day: today, n: {} };
        G.fed.n[id] = (G.fed.n[id] ?? 0) + 1;
        const p = G.plots.find(x => x.id === plot.id);
        if (p) p.fert += fert.grow;
      });
      if (!r.ok) return toast(r.error);
      sfx('done');
      setRain(r => ({ n: r.n + 1, e: fert.emoji }));
      toast(`${fert.emoji} ${f.name} +${gain} büyüdü!`);
    } finally {
      pending.current = false;
      setBusy(null);
    }
  };

  return (
    <View style={[styles.row, { backgroundColor: c.surface2, alignItems: 'flex-start', overflow: 'hidden' }]}>
      <Shower fire={rain.n} emoji={rain.e} />
      <Sway deg={3} dur={2400}><PlantArt flower={f} stage={stageOf(g, f.grow)} size={44} /></Sway>
      <View style={{ flex: 1, gap: 8 }}>
        <T v="bold">{f.name}</T>
        <GardenProgress label={f.name} value={g} max={f.grow} />
        {room === 0 ? (
          <Text style={[styles.rowS, { color: c.muted }]}>Gübre sınırı doldu, gerisi işlerle 💪</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FERTS.map(x => {
              const used = fedToday(S.play.garden, x.id, now);
              const out = used >= x.perDay;
              const gain = Math.min(room, x.grow, f.grow - g);
              return (
                <Btn
                  key={x.id}
                  small
                  kind={out || S.play.points < x.price ? 'soft' : 'primary'}
                  loading={busy === x.id}
                  disabled={!!busy || out || S.play.points < x.price}
                  label={out ? `${x.emoji} yarın` : `${x.emoji} +${gain} · ⭐${x.price}`}
                  accessibilityLabel={`${x.name}, ${x.price} puan, artı ${gain} büyüme, bugün ${x.perDay - used} hak`}
                  onPress={() => feed(x.id)}
                />
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

/** Bir kere alınan süs ya da kişilik kartı. */
function ExtraCard({ x, onOwned, onPremium }: { x: Extra; onOwned?: { on: boolean; pick: () => void }; onPremium: () => void }) {
  const c = useColors();
  const toast = useToast();
  const { state: S } = useStore();
  const { buy } = usePlay();
  const { premium } = usePurchases();
  const [busy, setBusy] = useState(false);
  useBusy(!!busy);
  const owned = x.price === 0 || S.play.owned.includes(x.id);
  const locked = x.premium && !premium.active;
  const short = x.price - S.play.points;

  const doBuy = async () => {
    setBusy(true);
    const r = await buy(x.id, null);
    setBusy(false);
    if (!r.ok) return toast(r.error);
    sfx('coin');
    toast(`${x.emoji} ${x.name} senin!`);
    onOwned?.pick();
  };

  return (
    <Card style={[styles.item, { backgroundColor: onOwned?.on ? c.glow : c.surface2 }]}>
      {x.id === 'sulama'
        ? <Image source={require('../../assets/bahce/dekor/sulama_kabi.webp')} resizeMode="contain" style={{ width: 56, height: 47 }} />
        : <Text style={{ lineHeight: 47, fontSize: 36 }}>{x.emoji}</Text>}
      <T v="bold" style={{ textAlign: 'center', fontSize: 14 }}>{x.name}</T>
      <T v="tiny" style={{ textAlign: 'center' }}>{x.about}</T>
      {owned ? (
        onOwned ? (
          <Btn small kind={onOwned.on ? 'primary' : 'soft'} label={onOwned.on ? '✓ Seçili' : 'Seç'} onPress={onOwned.pick} />
        ) : (
          <Text style={[styles.tag, { color: c.ok }]}>✓ Bahçende</Text>
        )
      ) : locked ? (
        <Btn small label="Premium" onPress={onPremium} />
      ) : (
        <Btn small kind={short > 0 ? 'soft' : 'primary'} label={`⭐ ${x.price}`} loading={busy} disabled={short > 0} onPress={doBuy} />
      )}
    </Card>
  );
}

function Personas({ onPremium }: { onPremium: () => void }) {
  const { state: S, update } = useStore();
  const pick = (id: string) => () => update(D => void (D.play.persona = PERSONAS.find(p => p.id === id)!.persona));
  return (
    <View style={{ gap: 10 }}>
      <T v="small">Kişilik evinin pencere ışığını, süslerini ve sözlerini değiştirir. Bir kere alınır, sonra istediğin zaman geçiş yaparsın.</T>
      <View style={styles.grid}>
        {PERSONAS.map(p => <ExtraCard key={p.id} x={p} onPremium={onPremium} onOwned={{ on: S.play.persona === p.persona, pick: pick(p.id) }} />)}
      </View>
    </View>
  );
}

function Album({ onSelect, onSeeds }: { onSelect: (f: Flower) => void; onSeeds: () => void }) {
  const c = useColors();
  const { state: S } = useStore();
  const album = S.play.garden.album;
  const list = FLOWERS.filter(f => album[f.id]);
  if (!list.length) {
    return (
      <>
        <EmptyMsg pose="cozy_plant">Albüm boş. İlk çiçeğin açınca buraya gelecek 🌸</EmptyMsg>
        <Btn kind="soft" label="Tohumlar" onPress={onSeeds} block />
      </>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.albumGrid}>
        {FLOWERS.map(f => (
          <Pressable
            key={f.id}
            onPress={() => onSelect(f)}
            accessibilityRole="button"
            accessibilityLabel={fill('{} detaylarını gör', tx(f.name))}
            style={({ pressed }) => [styles.albumCell, { backgroundColor: album[f.id] ? c.accentSoft : c.surface2, opacity: pressed ? 0.66 : 1 }]}
          >
            <PlantArt flower={f} stage={album[f.id] ? 5 : 0} size={40} />
            <Text style={[styles.plotName, { color: c.ink }]} numberOfLines={1}>{album[f.id] ? f.name : '?'}</Text>
            {(album[f.id] ?? 0) > 1 && <Text style={[styles.plotStage, { color: c.muted }]}>×{album[f.id]}</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const MOKA_LINES = [
  'Bahçede çalışmak bana iyi geliyor 🌿',
  'Her iş bir çiçeğe su demek 💧',
  'Bak, kelebekler geldi! Çiçek açtıkça artarlar 🦋',
  'Yarın da gelirsen yeni bir tohum ekeriz 🌱',
  'En çok papatyayı seviyorum. Sen?',
  'Albümü doldurursan yeni unvan alırız 📖',
];

/** Çizim kelebek: açan çiçek sayısı kadar bahçede dolaşır, dokununca Moka konuşur. */
function Butterfly({ top, left, color, delay, onTap }: { top: `${number}%`; left: `${number}%`; color: string; delay: number; onTap: () => void }) {
  return (
    <Wander range={26} dur={4200 + delay} style={{ position: 'absolute', top, left, zIndex: 3 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={tx('Kelebek')} hitSlop={12} onPress={onTap}>
        <Sway deg={14} dur={500 + delay / 10}>
          <Svg width={26} height={20} viewBox="0 0 26 20">
            <SEllipse cx={8} cy={7} rx={7} ry={6} fill={color} />
            <SEllipse cx={18} cy={7} rx={7} ry={6} fill={color} />
            <SEllipse cx={9} cy={14} rx={5} ry={4} fill={color} fillOpacity={0.8} />
            <SEllipse cx={17} cy={14} rx={5} ry={4} fill={color} fillOpacity={0.8} />
            <SEllipse cx={13} cy={10} rx={1.3} ry={7} fill="#283044" />
          </Svg>
        </Sway>
      </Pressable>
    </Wander>
  );
}

const styles = StyleSheet.create({
  rankBar: { height: 5, width: 120, borderRadius: 3, backgroundColor: 'rgba(255,240,202,0.25)', overflow: 'hidden' },
  rankFill: { height: '100%', borderRadius: 3, backgroundColor: '#9CCB7A' },
  hud: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
  hudPill: { minHeight: 48, minWidth: 48, paddingHorizontal: 12, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, borderWidth: 1 },
  bed: { backgroundColor: '#263C3A', borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(234,249,229,0.22)' },
  sceneHeading: { alignItems: 'flex-start', paddingTop: 23, paddingHorizontal: 20, paddingBottom: 12, gap: 2 },
  scenePhase: { color: '#F5DEB1', fontFamily: fonts.bodyBlack, letterSpacing: 1.2 },
  sceneTitle: { color: '#FFF8E8', fontFamily: fonts.displayBold, fontSize: 34, fontWeight: 'normal', lineHeight: 42, maxWidth: '87%' },
  sceneStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 5 },
  sceneTag: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, backgroundColor: 'rgba(19,31,35,0.75)', paddingHorizontal: 9, paddingVertical: 5, borderWidth: 1, borderColor: 'rgba(252,233,181,0.23)' },
  sceneTagText: { color: '#FBF4E6', fontFamily: fonts.bodyBold },
  islandStage: { width: '100%', maxWidth: 430, alignSelf: 'center', position: 'relative', minHeight: 110 },
  greenhouse: { position: 'absolute', top: '10%', right: 13 },
  birdHouse: { position: 'absolute', left: 18, top: '6%' },
  birdHouseArt: { width: 58, height: 60 },
  ladybug: { position: 'absolute', left: 2, bottom: 1, fontSize: 15 },
  hammock: { position: 'absolute', left: 18, top: '28%', width: 58, alignItems: 'center' },
  hammockArt: { fontSize: 25, position: 'absolute', right: 0, bottom: 0 },
  shadeTree: { width: 65, height: 74 },
  guide: { marginTop: -5, minHeight: 87, paddingHorizontal: 12, paddingBottom: 9, gap: 4, flexDirection: 'row', alignItems: 'center' },
  bubble: { flex: 1, backgroundColor: '#FFF4DD', paddingHorizontal: 13, paddingVertical: 10, borderRadius: 17, borderBottomLeftRadius: 5 },
  waterBubble: { backgroundColor: '#D7F2EA' },
  bubbleT: { color: '#34493E', fontFamily: fonts.bodyBold },
  dock: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderRadius: radius.card, padding: 8, gap: 4 },
  tool: { flex: 1, minWidth: 63, minHeight: 70, alignItems: 'center', justifyContent: 'center', padding: 3, gap: 3 },
  toolIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  toolName: { textAlign: 'center', fontFamily: fonts.bodyBlack },
  panelHeading: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  panelTitle: { flex: 1 },
  panelList: { gap: 8 },
  close: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  careCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, borderWidth: 1, borderRadius: radius.card },
  careBody: { flex: 1, minWidth: 134, flexDirection: 'row', alignItems: 'center', gap: 9 },
  careIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  detail: { alignItems: 'center', gap: 12 },
  detailFacts: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  plotCard: { padding: 14, gap: 10, borderWidth: 1, borderRadius: radius.card },
  plotHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  plotArt: { width: 53, height: 53, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  plotCopy: { flex: 1, minWidth: 0 },
  plotButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  primaryAction: { flexGrow: 1 },
  collection: { borderRadius: 16, padding: 12, columnGap: 8, rowGap: 6, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  plotName: { fontFamily: fonts.bodyBlack, fontSize: 12, textAlign: 'center' },
  plotStage: { fontFamily: fonts.bodyBold, fontSize: 12 },
  bar: { height: 7, width: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.tile, padding: 8 },
  seedInfo: { flex: 1, minHeight: 48, alignItems: 'center', flexDirection: 'row', gap: 7 },
  seedArt: { width: 43, height: 43, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  rowS: { fontFamily: fonts.bodyBold, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' },
  item: { width: '47.5%', alignItems: 'center', padding: 14, gap: 8 },
  tag: { fontFamily: fonts.bodyBlack, fontSize: 13.5, textAlign: 'center' },
  albumGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  albumCell: { width: '31%', minHeight: 72, alignItems: 'center', borderRadius: radius.tile, padding: 8, gap: 2 },
});
