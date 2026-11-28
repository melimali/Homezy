import { bestStreak, claimBug, growth, hasGlass, loveLeft, streakDecor, waterPlot } from '../garden';
import { dayKey, emptyPlay } from '../play';

const NOW = new Date(2026, 11, 10, 12).getTime(); // Aralık: kış
const JUNE = new Date(2026, 5, 10, 12).getTime();
const mk = (owned: string[] = []) => {
  const P = emptyPlay();
  P.owned = owned;
  P.garden.plots = ['a', 'b', 'c'].map(id => ({ id, flower: 'papatya', day: dayKey(NOW), base: 0, fert: 0 }));
  return P;
};

describe('bahçe süsleri', () => {
  it('sulama kabı olmadan günde 2, kapla 5 saksıya sevgi', () => {
    const P = mk();
    expect(waterPlot(P, 'a', NOW)).toBeTruthy();
    expect(waterPlot(P, 'b', NOW)).toBeTruthy();
    expect(loveLeft(P, NOW)).toBe(0);
    expect(waterPlot(P, 'c', NOW)).toBeUndefined();
    expect(loveLeft(mk(['sulama']), NOW)).toBe(5);
  });
  it('uğur böceği günde bir kez +1 verir', () => {
    const P = mk(['ugurbocegi']);
    expect(claimBug(P, NOW)).toBeTruthy();
    expect(P.garden.plots[0].fert).toBe(1);
    expect(claimBug(P, NOW)).toBeUndefined();
    expect(claimBug(mk(), NOW)).toBeUndefined();
  });
  it('sera sadece kışın etkili', () => {
    const P = mk(['sera']);
    P.garden.plots[0].fert = 3;
    expect(hasGlass(P, NOW)).toBe(true);
    expect(hasGlass(P, JUNE)).toBe(false);
    expect(growth(P, P.garden.plots[0], NOW)).toBe(4);
  });
  it('seri süsleri', () => {
    expect(streakDecor(6)).toHaveLength(0);
    expect(streakDecor(30).map(d => d.id)).toEqual(['cit', 'kemer']);
    expect(bestStreak(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-09'])).toBe(3);
  });
});
