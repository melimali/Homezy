import { gardenCare, PLOTS, waterPlot, type Plot } from '../garden';
import { dayKey, emptyPlay } from '../play';

const now = new Date(2026, 10, 29, 12).getTime();
const bed = (id: string, options: Partial<Plot> = {}): Plot => ({
  id, flower: 'papatya', day: dayKey(now), base: 0, fert: 0, ...options,
});

it('puts ready flowers before watering regardless of the bed order', () => {
  const play = emptyPlay();
  play.garden.plots.push(bed('dry', { slot: 0 }), bed('ready', { slot: 4, bloomed: true }));

  const care = gardenCare(play, PLOTS.free, now);
  expect(care.next).toBe('harvest');
  expect(care.ready.map(entry => entry.p.id)).toEqual(['ready']);
  expect(care.waterable.map(entry => entry.p.id)).toEqual(['dry']);
  expect(care.beds[4]?.p.id).toBe('ready');
});

it('keeps watering actionable until the last eligible bed is watered', () => {
  const play = emptyPlay();
  play.garden.plots.push(bed('one'), bed('two'), bed('capped', { fert: 3 }));
  waterPlot(play, 'one', now);

  let care = gardenCare(play, PLOTS.free, now);
  expect(care.next).toBe('water');
  expect(care.watered).toBe(1);
  expect(care.waterable.map(entry => entry.p.id)).toEqual(['two']);

  waterPlot(play, 'two', now);
  care = gardenCare(play, PLOTS.free, now);
  expect(care.next).toBe('plant');
  expect(care.watered).toBe(2);
  expect(care.firstEmpty).toBe(3);
});

it('keeps locked positions and a downgraded full garden out of the planting shortcut', () => {
  const play = emptyPlay();
  play.garden.plots = Array.from({ length: PLOTS.free }, (_, i) => bed(String(i), { slot: i + 2, fert: 3 }));

  expect(gardenCare(play, PLOTS.free, now)).toMatchObject({ firstEmpty: -1, next: 'wait' });
  expect(gardenCare(play, PLOTS.premium, now)).toMatchObject({ firstEmpty: 0, next: 'plant' });
});
