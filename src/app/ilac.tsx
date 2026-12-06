import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Image, Linking, StyleSheet, Text, View } from 'react-native';

import { Squish } from '@/components/motion';
import { BackLink, Btn, Card, Chip, EmptyMsg, Field, Screen, SecHead, Sheet, T, XBtn } from '@/components/ui';
import { MOKA_ASSETS } from '@/constants/moka';
import { adherence, dosesOn, doseState, history, markDose, MED_DISCLAIMER, missedNow, mokaMedLine, newMed, removeMed, type Dose, type RepeatOpts } from '@/domain/meds';
import { dayKey, dayTs } from '@/domain/play';
import { useNow } from '@/hooks/useNow';
import { getPermission, notificationsAvailable, requestPermission, rescheduleMorningSummaries } from '@/notifications/schedule';
import { useStore } from '@/store/AppStore';
import { dateLocale, tx } from '@/i18n/runtime';
import { fonts, radius, useColors } from '@/theme';

const pad = (n: number) => String(n).padStart(2, '0');
const PRESETS: [string, string][] = [['🌅 Sabah', '08:00'], ['☀️ Öğle', '13:00'], ['🌆 Akşam', '19:00'], ['🌙 Gece', '22:30']];
/** Pazartesiden başlayan hafta günleri; değerler Date.getDay() (0 pazar). */
const WEEK: [number, string][] = [[1, 'Pt'], [2, 'Sa'], [3, 'Ça'], [4, 'Pe'], [5, 'Cu'], [6, 'Ct'], [0, 'Pz']];

const repeatLabel = (m: { days: number[]; dom?: number; until?: string }) => {
  const base = m.dom
    ? `${tx('her ayın')} ${m.dom}.`
    : m.days.length ? WEEK.filter(([d]) => m.days.includes(d)).map(([, l]) => l).join(' ') : tx('her gün');
  return m.until ? `${base} · ${tx('son gün')} ${new Date(dayTs(m.until)).toLocaleDateString(dateLocale())}` : base;
};

const shiftTime = (t: string, dm: number) => {
  const [h, m] = t.split(':').map(n => parseInt(n, 10));
  const total = ((((h || 0) * 60 + (m || 0) + dm) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
};

/**
 * Rutin hatırlatıcı: başlık, saatler ve tekrar (her gün, belirli günler, aylık; 1-4 hafta ya da sonsuza kadar) seç,
 * bugünün vakitlerini "Tamam" / "Atla" ile işaretle, son 7 günün özetine bak. Veri sadece telefonda kalır.
 */
export default function Ilac() {
  const c = useColors();
  const now = useNow();
  const { state: S, update } = useStore();
  const today = dayKey(now);
  const doses = dosesOn(S, today);
  const missed = missedNow(S, now);
  const dueNow = doses.filter(d => doseState(d, now) === 'due');
  const allDone = doses.length > 0 && doses.every(d => d.mark);
  const hist = history(S, 7, now);
  const pct = adherence(hist);
  // Bugün sekmesindeki "+ Hatırlatıcı kur" doğrudan ekleme penceresini açar (/ilac?add=1).
  const { add } = useLocalSearchParams<{ add?: string }>();
  const [open, setOpen] = useState(add === '1');
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('granted');
  const refreshPerm = useCallback(() => { getPermission().then(setPerm).catch(() => {}); }, []);
  useFocusEffect(refreshPerm);
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st === 'active') refreshPerm(); });
    return () => sub.remove();
  }, [refreshPerm]);
  const askPermission = async () => {
    if (perm === 'denied') { Linking.openSettings().catch(() => {}); return; }
    const ok = await requestPermission().catch(() => false);
    setPerm(ok ? 'granted' : 'denied');
    if (ok) rescheduleMorningSummaries(S).catch(() => {});
  };

  const mark = (d: Dose, s: 'taken' | 'skipped' | null) => update(D => void markDose(D, today, d.key, s));

  return (
    <Screen header={false}>
      <BackLink />
      <View>
        <T v="eyebrow">Hatırlatıcılarım</T>
        <T v="h1">Rutin hatırlatıcı 🔔</T>
        <T v="lead">Başlık, saat ve tekrarı sen seç; vaktinde hatırlatırım.</T>
      </View>

      {notificationsAvailable() && perm !== 'granted' && (
        <Card style={{ backgroundColor: c.accentSoft }}>
          <T v="bold">Bildirimler kapalı</T>
          <T style={{ fontSize: 14 }}>
            {perm === 'denied' ? 'Hatırlatıcıların gelmesi için telefonun ayarlarından Homezy bildirimlerini aç.' : 'Hatırlatıcıların gelmesi için bildirim izni ver.'}
          </T>
          <Btn label={perm === 'denied' ? 'Ayarları aç' : 'İzin ver'} kind="primary" onPress={askPermission} />
        </Card>
      )}

      {S.meds.length > 0 && (
        <Card style={{ backgroundColor: missed.length ? c.todaySoft : c.accentSoft }}>
          <View style={st.moka}>
            <Image source={MOKA_ASSETS[missed.length ? 'wink' : 'happy']} style={st.mokaImg} resizeMode="contain" accessibilityIgnoresInvertColors />
            <T v="bold" style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>{mokaMedLine(missed, dueNow, allDone)}</T>
          </View>
        </Card>
      )}

      <Card>
        <SecHead title="Bugün" right={doses.length ? `${doses.filter(d => d.mark?.s === 'taken').length}/${doses.length}` : undefined} />
        {!S.meds.length ? (
          <EmptyMsg>Henüz hatırlatıcı kurmadın. İlkini kurunca vaktinde hatırlatırım.</EmptyMsg>
        ) : !doses.length ? (
          <T v="small">Bugün için hatırlatıcı yok 🔔</T>
        ) : (
          <View style={{ gap: 10 }}>
            {doses.map(d => {
              const state = doseState(d, now);
              const bg = state === 'taken' ? c.okSoft : state === 'missed' ? c.todaySoft : c.surface2;
              return (
                <View key={d.key} style={[st.dose, { backgroundColor: bg }]}>
                  <Text style={{ lineHeight: 31, fontSize: 24 }}>{state === 'taken' ? '✅' : state === 'skipped' ? '⏭️' : '🔔'}</Text>
                  <View style={{ flexGrow: 1, flexBasis: 130, flexShrink: 1 }}>
                    <T v="bold" style={{ fontSize: 15 }}>{d.med.name}</T>
                    <T v="small">
                      {d.time}
                      {state === 'skipped' ? ' · atladın' : state === 'missed' ? ' · vakti geçti' : state === 'due' ? ' · şimdi' : ''}
                    </T>
                  </View>
                  {d.mark ? (
                    <Btn small label="Geri al" onPress={() => mark(d, null)} />
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <Btn small kind="primary" label="Tamam" onPress={() => mark(d, 'taken')} />
                      <Btn small label="Atla" onPress={() => mark(d, 'skipped')} />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
        <Btn kind={S.meds.length ? 'soft' : 'primary'} label="+ Hatırlatıcı kur" onPress={() => setOpen(true)} />
      </Card>

      {S.meds.length > 0 && (
        <>
          <Card>
            <SecHead title="Son 7 gün" right={pct == null ? undefined : `%${pct} tamamlandı`} />
            <View style={st.week}>
              {hist.map(h => {
                const ratio = h.total ? h.taken / h.total : 0;
                return (
                  <View key={h.day} style={{ alignItems: 'center', gap: 4, flex: 1 }}>
                    <View style={[st.barBox, { backgroundColor: c.surface2 }]}>
                      {h.total > 0 && <View style={[st.bar, { height: `${Math.max(8, ratio * 100)}%`, backgroundColor: ratio >= 1 ? c.ok : ratio > 0 ? c.hi : c.line }]} />}
                    </View>
                    <Text style={[st.dayLabel, { color: h.day === today ? c.ink : c.muted }]}>
                      {new Date(dayTs(h.day)).toLocaleDateString(dateLocale(), { weekday: 'narrow' })}
                    </Text>
                    <Text style={[st.dayLabel, { color: c.muted, fontSize: 12 }]}>{h.total ? `${h.taken}/${h.total}` : '–'}</Text>
                  </View>
                );
              })}
            </View>
          </Card>

          <Card>
            <SecHead title="Hatırlatıcılarım" />
            {S.meds.map(m => (
              <View key={m.id} style={st.medRow}>
                <View style={{ flex: 1 }}>
                  <T v="bold" style={{ fontSize: 15 }}>{m.name}</T>
                  <T v="small">{m.times.join(', ')} · {repeatLabel(m)}</T>
                </View>
                <XBtn label={`${m.name} hatırlatıcısını sil`} onPress={() => update(D => void removeMed(D, m.id))} />
              </View>
            ))}
          </Card>
        </>
      )}

      <T v="tiny" style={{ textAlign: 'center' }}>{MED_DISCLAIMER}</T>

      <AddSheet open={open} onClose={() => setOpen(false)} onSave={(n, t, o) => {
        update(D => void D.meds.push(newMed(n, t, o, Date.now())));
        setOpen(false);
      }} />
    </Screen>
  );
}

type Mode = 'daily' | 'weekdays' | 'monthly';
const DURATIONS: [string, number | undefined][] = [['♾️ Sonsuza kadar', undefined], ['1 hafta', 1], ['2 hafta', 2], ['4 hafta', 4]];

function AddSheet({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (name: string, times: string[], o: RepeatOpts) => void }) {
  const c = useColors();
  const [name, setName] = useState('');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [mode, setMode] = useState<Mode>('daily');
  const [days, setDays] = useState<number[]>([]);
  const [dom, setDom] = useState(1);
  const [weeks, setWeeks] = useState<number | undefined>(undefined);
  const togglePreset = (t: string) => setTimes(x => (x.includes(t) ? x.filter(y => y !== t) : [...x, t].sort()));
  const ok = name.trim().length > 0 && times.length > 0 && (mode !== 'weekdays' || days.length > 0);
  const reset = () => { setName(''); setTimes(['08:00']); setMode('daily'); setDays([]); setDom(1); setWeeks(undefined); };

  return (
    <Sheet open={open} onClose={onClose} scroll pose="happy">
      <T v="h2">Yeni hatırlatıcı</T>
      <View style={st.wrap}>
        {['Su iç', 'Çiçekleri sula', 'Faturayı kontrol et', 'Kitap oku', 'Birini ara'].map(n => <Chip key={n} label={n} on={name === tx(n)} onPress={() => setName(tx(n))} />)}
      </View>
      <Field value={name} onChangeText={setName} placeholder="Başlık (ör. Çiçekleri sula)" maxLength={40} accessibilityLabel="Başlık" />
      <T v="h3">Hangi vakitler?</T>
      <View style={st.wrap}>
        {PRESETS.map(([label, t]) => <Chip key={t} label={label} on={times.includes(t)} onPress={() => togglePreset(t)} />)}
      </View>
      {times.map((t, i) => (
        <View key={`${i}-${t}`} style={st.timeRow}>
          <Squish onPress={() => setTimes(x => x.map((y, j) => (j === i ? shiftTime(y, -15) : y)))} accessibilityLabel="15 dakika geri" style={[st.step, { backgroundColor: c.surface2 }]}>
            <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 18, color: c.ink }}>−</Text>
          </Squish>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 22, color: c.ink, minWidth: 64, textAlign: 'center' }}>{t}</Text>
          <Squish onPress={() => setTimes(x => x.map((y, j) => (j === i ? shiftTime(y, 15) : y)))} accessibilityLabel="15 dakika ileri" style={[st.step, { backgroundColor: c.surface2 }]}>
            <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 18, color: c.ink }}>+</Text>
          </Squish>
        </View>
      ))}
      <T v="h3">Ne sıklıkla?</T>
      <View style={st.wrap}>
        <Chip label="Her gün" on={mode === 'daily'} onPress={() => setMode('daily')} />
        <Chip label="Belirli günler" on={mode === 'weekdays'} onPress={() => setMode('weekdays')} />
        <Chip label="Her ay" on={mode === 'monthly'} onPress={() => setMode('monthly')} />
      </View>
      {mode === 'weekdays' && (
        <View style={st.wrap}>
          {WEEK.map(([d, l]) => (
            <Chip key={d} label={l} on={days.includes(d)} onPress={() => setDays(x => (x.includes(d) ? x.filter(y => y !== d) : [...x, d]))} />
          ))}
        </View>
      )}
      {mode === 'monthly' && (
        <View style={st.timeRow}>
          <Squish onPress={() => setDom(x => (x <= 1 ? 31 : x - 1))} accessibilityLabel="Bir gün geri" style={[st.step, { backgroundColor: c.surface2 }]}>
            <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 18, color: c.ink }}>−</Text>
          </Squish>
          <Text style={{ fontFamily: fonts.displayBold, fontSize: 22, color: c.ink, minWidth: 96, textAlign: 'center' }}>{`${tx('her ayın')} ${dom}.`}</Text>
          <Squish onPress={() => setDom(x => (x >= 31 ? 1 : x + 1))} accessibilityLabel="Bir gün ileri" style={[st.step, { backgroundColor: c.surface2 }]}>
            <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 18, color: c.ink }}>+</Text>
          </Squish>
        </View>
      )}
      <T v="h3">Ne kadar sürsün?</T>
      <View style={st.wrap}>
        {DURATIONS.map(([label, w]) => <Chip key={label} label={label} on={weeks === w} onPress={() => setWeeks(w)} />)}
      </View>
      <T v="tiny">{MED_DISCLAIMER}</T>
      <Btn kind="primary" label="Ekle" disabled={!ok} onPress={() => {
        onSave(name, times, { days: mode === 'weekdays' ? days : [], dom: mode === 'monthly' ? dom : undefined, weeks });
        reset();
      }} />
    </Sheet>
  );
}

const st = StyleSheet.create({
  moka: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mokaImg: { width: 56, height: 56 },
  dose: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderRadius: radius.tile, padding: 12 },
  week: { flexDirection: 'row', gap: 6 },
  barBox: { width: '100%', height: 70, borderRadius: 12, justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 12 },
  dayLabel: { fontFamily: fonts.bodyBold, fontSize: 12 },
  medRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
