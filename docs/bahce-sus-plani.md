# Bahçe süsleri: işe yarar hale getirme planı

Durum: SADECE PLAN, kod yok. Dal: integration/tum-pr (60ef894). Kaynak: `src/app/bahce.tsx`, `src/domain/items.ts` (`DECOR`), `src/domain/garden.ts`, `src/components/GardenIsland.tsx`, `docs/moka-bahce-plan.md` (bölüm 6, 8).

## 1. Şimdi ne var, neden işe yaramıyor

| Süs | Fiyat | Kodda ne yapıyor |
|---|---|---|
| Sulama kabı | 60 | Hiçbir şey. Kap zaten herkese bedava (`GardenIsland.tsx` her zaman çiziyor). Satın almak kazandırmıyor. |
| Uğur böceği evi | 90 | Sahnenin sağ altına 🐞 emojisi koyar (`bahce.tsx:217`). Ada üzerine değil, etkisi yok. |
| Hamak | 120 | Sağ alta "🌴🪢🌴" yazısı (`bahce.tsx:218`). Moka kullanmıyor. |
| Sera camı (Premium) | 180 | Sahnenin kenarına ince bir çerçeve çizgisi (`styles.glass`, `bahce.tsx:215`). Kullanıcının dediği "ekrana çerçeve" bu. Kış etkisi yok. |

Kök sebepler:
1. **Dünyada değil, ekranda.** Süsler ada üzerine oturmuyor, ekran köşesine yapışık emoji. Dokunulmuyor, Moka görmüyor.
2. **Hiçbir sistemle bağlı değil.** Büyüme (`growth`), sulama (`waterPlot`), solma (`plantsWilted`), mood, seri: hiçbiri `owned` süsü okumuyor.
3. **Geri bildirim yok.** Satın alınca sadece emoji beliriyor; "ne değişti" hissi yok. `moka-bahce-plan.md` bölüm 6'daki "süsler yuvaya oturur" hiç yapılmadı.
4. **Karşılığı belirsiz.** 60-180 puan harcanıyor, karşılığında ne işe yaradığı yazmıyor.

## 2. Seçenekler

### A. Görünür dünya nesneleri (yuvaya otur)
Her süs adada sabit bir yuvaya çizilir (ada resmi + `assets/bahce/dekor/`). Sulama kabı sağ ön, uğur böceği evi sol arka, hamak iki ağaç arası, sera yatakların üstü yarı saydam. Dokununca küçük bilgi balonu ("Uğur böcekleri geldi"). Yeni ChatGPT görselleri gerekir (yuva başına 1, bölüm 9 listesi). Sadece güzel; tek başına yetmez.
- Artı: Melih'in "çerçeve" şikâyetini kapatır. Eksi: işlev yok.

### B. Süse gerçek işlev (puan/büyüme etkisi)
Her süs küçük, sınırlı bir bonus verir. Kaçak ekonomi olmasın diye hepsi günlük tavanlı:
| Süs | İşlev |
|---|---|
| Sulama kabı | Kap artık satın alınan şey. Almayan: günde 1 yatağa sevgi. Alan: günde 3 yatağa (`isPlotLovedToday` sınırı genişler). Ücretsiz kap = el ile, alınan = "büyük kap". |
| Uğur böceği evi | Günde 1 kez "böcek hediyesi": rastgele küçük sürpriz (3-5 puan ya da 1 gübre). Her gün bahçeye girme nedeni. Dokun = topla. |
| Hamak | Moka hamakta dinlenir. Gece/uykulu mood'da Moka orada uyur. İşlev: seri dondurma değil, sadece "Moka dinlendi" ile ertesi gün ilk işe +1 büyüme. |
| Sera | Kış aylarında (Ara-Şub) solma yok ve büyüme +%10. Premium farkı net olur. |
- Artı: satın alma anlamlı olur. Eksi: denge ayarı gerekir, sunucu tarafında kural (`play_spend`) doğrulaması.

### C. Moka etkileşimi
Moka süslerle oynar: sulama kabını taşır (mevcut `el_sulama` poz sprite'ı var), uğur böceği evinin yanında durur, hamakta uyur, sera varken kışın içeride dolaşır. Dokun = balon ("Hamak çok rahat!"). `Wander` ile yatak/süs arası yürür. Mevcut `MokaHeldItem` pozları kullanılır, yeni poz yalnız hamak için.
- Artı: sevimlilik, "yaşayan bahçe". Eksi: animasyon işi büyük.

### D. Seri ile açılan ücretsiz süsler
Puan harcamadan seri 7/30/100 gün: çit, gül kemeri, fener zinciri. Seri kopunca süsler KALIR, sadece çiçekler solar. Günlük disiplin çekirdek değerine bağlar.
- Artı: bahçeye her gün girme nedeni. Eksi: yeni görseller.

### E. Süsleri kaldır / sadeleştir
Süs sekmesini kaldır, puan sadece çiçeğe gitsin. En ucuz, ama kazanç ve çeşit azalır. Önerilmez.

## 3. Öneri

**A + B (hafif) + D, C'nin yalnızca sulama kabı ve hamak kısmı.** Sebep: Melih'in şikâyeti hem "görünmüyor" hem "işe yaramıyor". A görseli çözer, B anlam verir, D günlük kullanım getirir. C tam yapılırsa pahalı; ilk etapta kap + hamak yeter.

Karar bekleyen: sera kış bonusu oranı, uğur böceği hediye miktarı (puan mı gübre mi), yeni süs fiyatları (Melih'te).

## 4. Aşamalar

1. **Çerçeveyi kaldır, ada yuvaları.** `styles.glass` ve emoji `decor` bloğunu sil. `GardenIsland` içine `slots` tablosu (süs id → u,v ada koordinatı). Geçici emoji yerine mevcut `assets/bahce/dekor/` resimleri. Dokun = bilgi balonu. Süs sekmesindeki kartlara "ne işe yarar" satırı.
2. **İşlevler (B).** `garden.ts`: `decorBonus(P)` tek yerde. `waterPlot` günlük sınırı kap sahipliğine göre, sera için `growth` kış çarpanı, uğur böceği `claimBug()` günde 1. Hepsi `Play.log` tavanı içinde (`GROW_PER_DAY`). Sunucu: `play_spend` ve günlük hak için yeni migration; Melih go verene kadar UYGULANMAZ.
3. **Moka ve hamak (C).** Moka'yı hamağa/kaba taşı, gece uyku. `expo` yeni paket yok; `motion.tsx` `Float`/`Squish`.
4. **Seri süsleri (D).** `houseProgress` seri değerinden `streakDecor(progress)` türet; veri saklamaya gerek yok (hesaplanır). Görseller ChatGPT'den.
5. **Metin/çeviri.** 9 dilde yeni satırlar (`src/i18n/bahce.ts`), erişilebilirlik etiketleri.
6. **Test.** `GardenIsland.test.ts` yuva koordinatları; garden.ts birim testleri (bonus tavanları); typecheck + lint.

## 5. Risk
- Bonuslar puan enflasyonu yaratabilir: günlük tavan şart, Premium 1,5x ile çarpılmaz.
- Native modül gerekmez; yeni paket yok (emülatör yeniden derleme gerekmez).
- Yeni görseller Melih'ten (ChatGPT), gelene kadar emoji yedek.
