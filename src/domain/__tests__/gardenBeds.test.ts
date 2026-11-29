import { dayKey } from '@/domain/play';
import { gardenBeds, pinGardenBeds, PLOTS, type Plot } from '@/domain/garden';

const plot = (id: string, slot?: number): Plot => ({
  id, slot, flower: 'papatya', day: dayKey(new Date(2026, 10, 29).getTime()), base: 0, fert: 0,
});

it('keeps a planted flower in the bed the gardener picked', () => {
  const first = plot('first');
  const second = plot('second', 4);
  const third = plot('third');
  const beds = gardenBeds([first, second, third]);

  expect(beds.slice(0, 6)).toEqual([first, third, undefined, undefined, second, undefined]);
});

it('keeps old plants in their beds when a neighbor is harvested', () => {
  const first = plot('first');
  const neighbor = plot('neighbor');
  pinGardenBeds([first, neighbor]);

  expect(gardenBeds([neighbor]).slice(0, 2)).toEqual([undefined, neighbor]);
});

it('places conflicting, invalid and older entries without losing any plants', () => {
  const plots = [plot('valid', 7), plot('duplicate', 7), plot('negative', -1),
    ...Array.from({ length: PLOTS.premium }, (_, i) => plot(String(i)))];
  const beds = gardenBeds(plots);

  expect(beds[7]).toBe(plots[0]);
  expect(beds[0]).toBe(plots[1]);
  expect(beds[1]).toBe(plots[2]);
  expect(beds.filter(Boolean)).toHaveLength(plots.length);
  expect(new Set(beds.filter(Boolean))).toEqual(new Set(plots));
});
