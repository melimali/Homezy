import { waterPlot } from '../garden';
import { dayKey, emptyPlay } from '../play';

const now = new Date(2026, 10, 28, 12).getTime();

function garden(fert = 0, bloomed = false) {
  const play = emptyPlay();
  play.garden.plots.push({ id: 'bed', flower: 'papatya', base: 0, day: dayKey(now), fert, bloomed });
  return play;
}

it('uses one daily watering per bed and adds exactly one growth', () => {
  const play = garden();
  expect(waterPlot(play, 'bed', now)?.id).toBe('papatya');
  expect(waterPlot(play, 'bed', now)).toBeUndefined();
  expect(play.garden.plots[0].fert).toBe(1);
  expect(play.garden.loved?.plotIds).toEqual(['bed']);
  expect(waterPlot(play, 'bed', new Date(2026, 10, 29, 12).getTime())?.id).toBe('papatya');
});

it('leaves missing, finished and capped beds untouched', () => {
  expect(waterPlot(garden(), 'unknown', now)).toBeUndefined();
  expect(waterPlot(garden(0, true), 'bed', now)).toBeUndefined();
  const capped = garden(3);
  expect(waterPlot(capped, 'bed', now)).toBeUndefined();
  expect(capped.garden.plots[0].fert).toBe(3);
});
