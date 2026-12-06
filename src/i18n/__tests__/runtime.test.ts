import { beforeAll, expect, it, jest } from '@jest/globals';

jest.mock('@/lib/supabase', () => ({ prefs: { get: () => null, set: () => {} } }));

import { setLang, tx } from '../runtime';

beforeAll(() => setLang('en'));

it('ek yuvası harfle başlayan sözcüğe uymaz ("işaretlersin" ≠ "iş" + ek)', () => {
  expect(tx('içince işaretlersin')).toBe('içince işaretlersin');
});

it('Ben turu hatırlatıcı adımı çevrilir', () => {
  expect(tx('Rutin hatırlatıcılarını buradan kurarsın. Saati gelince bildirim gelir, yapınca işaretlersin.')).toMatch(/reminders/);
});

it('iş sayıları çevrilir, boş ek de olur', () => {
  expect(tx('3 iş')).toBe('3 tasks');
  expect(tx('3 iş bitti. Moka seninle gurur duyuyor.')).not.toMatch(/Out/);
  expect(tx('3 iş bitti · +30 ⭐. Moka seninle gurur duyuyor.')).not.toMatch(/Out/);
});
