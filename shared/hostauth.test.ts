import { describe, expect, it } from 'vitest';
import { loadHostKey, newHostKey, newNonce, verifyHost } from './hostauth';

describe('authentification de l’hôte', () => {
  it('la signature de l’hôte se vérifie pour ce code et ce défi seulement', async () => {
    const k = await newHostKey();
    const nonce = newNonce();
    const sig = await k.sign('RMI-ABCD', 'bob', nonce);
    expect(await verifyHost(k.pub, 'RMI-ABCD', 'bob', nonce, sig)).toBe(true);
    expect(await verifyHost(k.pub, 'RMI-ABCD', 'bob', newNonce(), sig)).toBe(false);
    expect(await verifyHost(k.pub, 'RMI-WXYZ', 'bob', nonce, sig)).toBe(false);
  });

  it('un tricheur ne peut pas relayer le défi d’un autre invité au vrai hôte', async () => {
    const k = await newHostKey();
    const nonce = newNonce();
    const relayed = await k.sign('RMI-ABCD', 'tricheur', nonce);
    expect(await verifyHost(k.pub, 'RMI-ABCD', 'bob', nonce, relayed)).toBe(false);
    const forged = await k.sign('RMI-ABCD', 'tricheur', `bob","${nonce}`);
    expect(await verifyHost(k.pub, 'RMI-ABCD', 'bob', nonce, forged)).toBe(false);
  });

  it('un faux hôte avec une autre clé ne passe pas pour l’hôte retenu', async () => {
    const real = await newHostKey();
    const fake = await newHostKey();
    const nonce = newNonce();
    const sig = await fake.sign('RMI-ABCD', 'bob', nonce);
    expect(await verifyHost(real.pub, 'RMI-ABCD', 'bob', nonce, sig)).toBe(false);
  });

  it('la clé rechargée après un rechargement de page signe pour la même clé publique', async () => {
    const k = await newHostKey();
    const again = await loadHostKey(k.exported);
    expect(again.pub).toBe(k.pub);
    const nonce = newNonce();
    expect(await verifyHost(k.pub, 'RMI-ABCD', 'bob', nonce, await again.sign('RMI-ABCD', 'bob', nonce))).toBe(true);
  });

  it('des données invalides donnent faux sans planter', async () => {
    expect(await verifyHost('pas-du-base64', 'RMI-ABCD', 'bob', 'x', 'y')).toBe(false);
    expect(await verifyHost('', '', '', '', '')).toBe(false);
  });
});
