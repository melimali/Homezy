import { dosesOn, newMed } from '../meds';
import { seed } from '../logic';

const day = (s: string) => new Date(`${s}T12:00:00`).getTime();

describe('rutin hatırlatıcı tekrarları', () => {
  const base = (m: ReturnType<typeof newMed>) => ({ ...seed(), meds: [m], medLog: {} });
  it('1 hafta süren, sonra biter', () => {
    const S = base(newMed('Su iç', ['09:00'], { weeks: 1 }, day('2026-12-01')));
    expect(dosesOn(S, '2026-12-07')).toHaveLength(1);
    expect(dosesOn(S, '2026-12-08')).toHaveLength(0);
  });
  it('sonsuz: tarih sınırı yok', () => {
    const S = base(newMed('Su iç', ['09:00'], {}, day('2026-12-01')));
    expect(dosesOn(S, '2027-06-01')).toHaveLength(1);
  });
  it('belirli günler: sadece seçilen gün', () => {
    const S = base(newMed('Kitap oku', ['20:00'], { days: [1] }, day('2026-12-01')));
    expect(dosesOn(S, '2026-12-07')).toHaveLength(1); // pazartesi
    expect(dosesOn(S, '2026-12-08')).toHaveLength(0);
  });
  it('aylık: ayın günü, kısa ayda son güne kayar', () => {
    const S = base(newMed('Faturayı kontrol et', ['10:00'], { dom: 31 }, day('2026-01-01')));
    expect(dosesOn(S, '2026-03-31')).toHaveLength(1);
    expect(dosesOn(S, '2026-02-28')).toHaveLength(1);
    expect(dosesOn(S, '2026-02-27')).toHaveLength(0);
  });
});
