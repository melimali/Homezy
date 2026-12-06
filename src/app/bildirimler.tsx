import { useFocusEffect, type Href } from 'expo-router';
import { useRouter } from '@/lib/nav';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { BackLink, Btn, Card, Chip, EmptyMsg, Screen, SecHead, T } from '@/components/ui';
import { notifs } from '@/domain/logic';
import type { Settings } from '@/domain/types';
import { PremiumLock } from '@/components/PremiumLock';
import { fmtMinute, getPermission, notificationsAvailable, requestPermission, rescheduleMorningSummaries, smartTimes } from '@/notifications/schedule';
import { usePurchases } from '@/purchases/PurchasesProvider';
import { useNow } from '@/hooks/useNow';
import { useStore } from '@/store/AppStore';
import { fonts, radius, useColors, useThumbColor } from '@/theme';
import { tx } from '@/i18n/runtime';

const pad = (n: number) => String(n).padStart(2, '0');

export default function Bildirimler() {
  const c = useColors();
  const router = useRouter();
  const { state: S, update } = useStore();
  const now = useNow();
  const ns = notifs(S, now);
  const s = S.settings;
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('granted');
  const { premium } = usePurchases();
  const smart = premium.active && s.smart;
  const learned = smartTimes(S);

  useFocusEffect(
    useCallback(() => {
      getPermission().then(setPerm).catch(() => {});
    }, []),
  );

  // Ayarlardan izin verip dönünce kart hemen güncellensin.
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') getPermission().then(setPerm).catch(() => {});
    });
    return () => sub.remove();
  }, []);

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update(D => void (D.settings[k] = v));

  const [hh, mm] = s.time.split(':').map(n => parseInt(n, 10));
  const shift = (dh: number, dm: number) => {
    let total = ((hh * 60 + mm + dh * 60 + dm) % 1440 + 1440) % 1440;
    total = Math.round(total / 15) * 15 % 1440;
    set('time', `${pad(Math.floor(total / 60))}:${pad(total % 60)}`);
  };

  const askPermission = async () => {
    if (perm === 'denied') {
      Linking.openSettings().catch(() => {});
      return;
    }
    const ok = await requestPermission();
    setPerm(ok ? 'granted' : 'denied');
    if (ok) rescheduleMorningSummaries(S, premium.active).catch(() => {});
  };

  const color = { late: c.late, today: c.warm, ok: c.hi };

  return (
    <Screen header={false}>
      <BackLink />
      <View>
        <T v="h1">Bildirimler</T>
        <T v="lead">
          {tx("Homezy her sabah {}'da bunları telefonuna bildirim olarak gönderir.").split('{}').flatMap((part, i) => i === 0 ? [part] : [<Text key={i} style={{ fontFamily: fonts.bodyBlack, color: c.ink }}>{s.time}</Text>, part])}
        </T>
      </View>

      {notificationsAvailable() && perm !== 'granted' && (
        <Card style={{ backgroundColor: c.accentSoft }}>
          <T v="bold">Bildirimler kapalı</T>
          <T style={{ fontSize: 14 }}>
            {perm === 'denied'
              ? 'Sabah özetini alabilmek için telefonun ayarlarından Homezy bildirimlerini aç.'
              : 'Sabah özetini alabilmek için bildirim izni ver.'}
          </T>
          <Btn label={perm === 'denied' ? 'Ayarları aç' : 'İzin ver'} kind="primary" onPress={askPermission} />
        </Card>
      )}

      <View style={{ gap: 8 }}>
        {ns.map((n, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            onPress={() => (n.url ? router.push(n.url as Href) : router.push({ pathname: '/oda/[id]', params: { id: n.rid } }))}
            style={({ pressed }) => [styles.notif, { backgroundColor: c.surface, borderColor: c.line }, pressed && { transform: [{ translateY: 1 }] }]}
          >
            <View style={[styles.dot, { backgroundColor: color[n.k] }]} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T v="bold" style={{ fontSize: 14 }}>{n.title}</T>
              <T v="small" style={{ fontSize: 13.5 }}>{n.text}</T>
            </View>
          </Pressable>
        ))}
        {!ns.length && (
          <Card>
            <EmptyMsg>Bildirim yok. Evde her şey yolunda.</EmptyMsg>
          </Card>
        )}
      </View>

      <Card>
        <SecHead title="Sabah özeti" />
        <View style={[styles.setRow, { borderTopWidth: 0 }]}>
          <View style={{ flex: 1 }}>
            <T v="bold" style={{ fontSize: 14 }}>Günlük özet saati</T>
            <T v="small">Sabah özeti bu saatte gelir</T>
          </View>
          <View style={styles.timeBox}>
            <Step label="−" a11y="Saati 15 dakika geri al" onPress={() => shift(0, -15)} />
            <Text style={[styles.time, { color: c.ink }]}>{s.time}</Text>
            <Step label="+" a11y="Saati 15 dakika ileri al" onPress={() => shift(0, 15)} />
          </View>
        </View>
        <Toggle label="Rutin hatırlatmaları" sub="Geciken ve bugün yapılacak işler, bitki sulama" value={s.routine} onChange={v => set('routine', v)} />
        {s.routine && (
          <Toggle
            label="Bildirimden cevapla ✅"
            sub="Günün en acil 3 işi ayrı bildirimle gelir; uygulamayı açmadan “Yaptım” de, puanın ve serin işlensin. “1 saat sonra” ya da “Yarın” ile ertele."
            value={s.actions}
            onChange={v => set('actions', v)}
          />
        )}
        <Toggle label="Haftalık özet 📅" sub="Pazar akşamı 19:00'da haftanın özeti" value={s.weekly} onChange={v => set('weekly', v)} />
      </Card>

      {Platform.OS === 'android' && (
        <Card>
          <SecHead title="Bildirimler gelmiyor mu? 🔋" />
          <T v="small">
            Xiaomi, Redmi, POCO, Oppo, Huawei ve Samsung telefonlar kapalı uygulamaların bildirimini pil tasarrufu için engelleyebilir. Uygulama bilgisinde “Pil” → “Kısıtlama yok” seç, Xiaomi’de ayrıca “Otomatik başlat”ı aç ve uygulamayı son kullanılanlarda kilitle (karta uzun bas → kilit).
          </T>
          <Btn label="Uygulama ayarlarını aç" small onPress={() => Linking.openSettings().catch(() => {})} />
        </Card>
      )}

      <Card>
        <SecHead title="Ev hatırlatmaları" />
        <Toggle first label="Eksik ürünler" sub="Biten ürünler ve eski buzdolabı fotoğrafı" value={s.stock} onChange={v => set('stock', v)} />
        <Toggle label="Alışveriş günü 🛒" sub="Cumartesi 10:00, listede alınmamış ürün varsa" value={s.shop} onChange={v => set('shop', v)} />
        <Toggle label="Çamaşır ve dolap" sub="Aynı yıkama türünden 3 kirli parça, mevsim değişimi, bağış önerisi" value={s.laundry} onChange={v => set('laundry', v)} />
        <Toggle label="Faturalar ve bakım 🧾" sub="Son ödeme gününe 2 gün kala, garanti bitişine 30 gün kala, kombi ve klima bakımı, mevsimlik işler" value={s.bills} onChange={v => set('bills', v)} />
        <Toggle label="Son kullanma tarihleri ⏳" sub="Buzdolabındaki ürünlere 2 gün kala" value={s.expiry} onChange={v => set('expiry', v)} />
        <Toggle label="Evcil hayvan bakımı 🐾" sub="Eklediğin mama, yıkama, aşı gibi işlerin vaktinde (“Yaptım” düğmesiyle)" value={s.pets} onChange={v => set('pets', v)} />
      </Card>

      <Card>
        <SecHead title="Alışkanlık ve hatırlatıcı" />
        <Toggle
          first
          label="Kahve hatırlatması ☕"
          sub={`Akşam ${smart && learned.streak ? fmtMinute(learned.streak) : '20:30'}'da, o gün hiçbir şey yapmadıysan`}
          value={s.streak}
          onChange={v => set('streak', v)}
        />
        <Toggle
          label="Spor hatırlatması 🏃"
          sub={`${smart && learned.sport ? fmtMinute(learned.sport) : s.sportTime}, seçtiğin günlerde`}
          value={s.sport}
          onChange={v => set('sport', v)}
        />
        <Toggle label="Rutin hatırlatıcılar 🔔" sub="Hatırlatıcı vaktinde ve 45 dakika sonra bir nazik ikinci hatırlatma (işaretlediysen gelmez)" value={s.meds} onChange={v => set('meds', v)} />
        <Toggle label="Okuma hatırlatması 📖" sub="Akşam 21:00, günlük okuma hedefin tutulmadıysa" value={s.read} onChange={v => set('read', v)} />
        <Toggle label="Su hatırlatması 💧" sub="12:00 ve 17:00, günlük hedef tutulmadıysa" value={s.water} onChange={v => set('water', v)} />
        <Toggle label="Uyku hatırlatması 🌙" sub="Yatış saatinden 30 dakika önce" value={s.sleepRemind} onChange={v => set('sleepRemind', v)} />
        <Btn label="Spor günlerini ve saatini seç" small onPress={() => router.push('/spor')} />
      </Card>

      {premium.active ? (
        <Card>
          <Toggle
            first
            label="Akıllı bildirimler 🧠"
            sub="Hatırlatmalar işlerini genelde yaptığın saate göre gelir; acil bir şey yoksa sabah özeti gelmez."
            value={s.smart}
            onChange={v => set('smart', v)}
          />
          {s.smart && (
            <T v="small">
              {learned.streak || learned.sport
                ? `Öğrendiğim saatler: seri ${learned.streak ? fmtMinute(learned.streak) : '20:30'}, spor ${learned.sport ? fmtMinute(learned.sport) : s.sportTime}.`
                : 'Birkaç gün iş ve spor yaptıkça saatlerini öğreneceğim.'}
            </T>
          )}
        </Card>
      ) : (
        <PremiumLock emoji="🧠" title="Akıllı bildirimler" text="Hatırlatmalar sabit saatte değil, işlerini genelde yaptığın saate göre gelsin; boş yere rahatsız etmesin." />
      )}
      <Card>
        <SecHead title="Görünüm" />
        <T v="small">Tema</T>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Tema">
          {([['system', '📱 Telefonu izle'], ['light', '☀️ Açık'], ['dark', '🌙 Koyu']] as const).map(([k, label]) => (
            <Chip key={k} on={(s.appearance ?? 'system') === k} label={label} onPress={() => set('appearance', k)} />
          ))}
        </View>
        <T v="small">Ev animasyonları</T>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Ev animasyonları">
          {([['auto', 'Otomatik'], ['off', 'Tam'], ['on', 'Hafif']] as const).map(([k, label]) => (
            <Chip key={k} on={(s.houseLite ?? 'auto') === k} label={label} onPress={() => set('houseLite', k)} />
          ))}
        </View>
        <Toggle label="Ses ve titreşim 🔔" sub="Dokunuşta, iş bitince ve kutlamada yumuşak bir ses" value={s.sound} onChange={v => set('sound', v)} />
        <Toggle label="Tertemiz oda kutlaması 🎉" sub="Bir odanın bütün işleri bitince kısa bir kutlama" value={s.celebrate} onChange={v => set('celebrate', v)} />
      </Card>
      <Card>
        <SecHead title="Düzen" />
        <Toggle first label="Esnek zamanlama" sub="Zamanı geçen iş hemen gecikmiş sayılmaz; sıklığının yarısı kadar gün tolerans (haftalık iş 3 gün)" value={s.flex} onChange={v => set('flex', v)} />
      </Card>
      {!notificationsAvailable() && (
        <T v="small" style={{ textAlign: 'center' }}>Burada bildirim gönderilemiyor (web önizlemesi ya da Expo Go). Telefona kurulan sürümde aynı kurallar bildirim merkezine düşer.</T>
      )}
    </Screen>
  );
}

function Step({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={4}
      style={({ pressed }) => [styles.step, { backgroundColor: c.surface2 }, pressed && { opacity: 0.7 }]}>
      <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 16, color: c.ink }}>{label}</Text>
    </Pressable>
  );
}

function Toggle({ label, sub, value, onChange, first }: { label: string; sub: string; value: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  const c = useColors();
  const thumb = useThumbColor();
  return (
    <View style={[styles.setRow, { borderTopColor: c.line }, first && { borderTopWidth: 0 }]}>
      <View style={{ flex: 1 }}>
        <T v="bold" style={{ fontSize: 14 }}>{label}</T>
        <T v="small">{sub}</T>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: c.hi, false: c.line }}
        thumbColor={thumb}
        ios_backgroundColor={c.line}
        // react-native-web varsayılan olarak yeşil bir düğme çiziyor.
        {...(Platform.OS === 'web' ? ({ activeThumbColor: thumb } as object) : null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  notif: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: radius.card, borderWidth: 0 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 5 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  time: { fontFamily: fonts.bodyBlack, fontSize: 16, fontVariant: ['tabular-nums'], minWidth: 48, textAlign: 'center' },
  step: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
