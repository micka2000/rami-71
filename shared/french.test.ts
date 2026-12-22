import { expect, it } from 'vitest';
import { de, que } from './french';

it('élide devant une voyelle, accentuée ou non', () => {
  expect([de('Ana'), de('Élodie'), de('Mamoun'), que('Omar'), que('Bob')]).toEqual(['d’Ana', 'd’Élodie', 'de Mamoun', 'qu’Omar', 'que Bob']);
});
