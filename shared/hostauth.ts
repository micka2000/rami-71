// Authentification de l'hôte. N'importe qui connaissant le code d'une salle peut se présenter au
// service de mise en relation sous ce code si l'hôte s'absente. Pour qu'un faux hôte ne reçoive
// jamais la clé d'identité d'un invité, l'hôte signe un défi avec sa clé privée (ECDSA P-256) ;
// l'invité retient la clé publique au premier contact et refuse ensuite toute autre clé.
// Le défi contient l'adresse de l'invité chez le service (`peer`) : un faux hôte déjà assis à la table
// ne peut pas faire signer par le vrai hôte le défi d'un autre.

const ALGO = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;

function b64(bytes: ArrayBuffer | Uint8Array): string {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const b of u) s += String.fromCharCode(b);
  return btoa(s);
}
function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const u = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}
function challenge(code: string, peer: string, nonce: string) {
  return new TextEncoder().encode(JSON.stringify(['rami71-host', code, peer, nonce]));
}

export interface HostKey {
  pub: string;
  sign(code: string, peer: string, nonce: string): Promise<string>;
  /** Clé privée exportée, pour survivre à un rechargement de l'onglet de l'hôte. */
  exported: string;
}

async function wrap(pair: CryptoKeyPair): Promise<HostKey> {
  const pub = b64(await crypto.subtle.exportKey('raw', pair.publicKey));
  const exported = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey));
  return {
    pub,
    exported,
    sign: async (code, peer, nonce) => b64(await crypto.subtle.sign(SIGN, pair.privateKey, challenge(code, peer, nonce))),
  };
}

export async function newHostKey(): Promise<HostKey> {
  return wrap((await crypto.subtle.generateKey(ALGO, true, ['sign', 'verify'])) as CryptoKeyPair);
}

export async function loadHostKey(exported: string): Promise<HostKey> {
  const jwk = JSON.parse(exported) as JsonWebKey;
  const privateKey = await crypto.subtle.importKey('jwk', jwk, ALGO, true, ['sign']);
  const { d: _d, key_ops: _ops, ...pubJwk } = jwk;
  const publicKey = await crypto.subtle.importKey('jwk', { ...pubJwk, key_ops: ['verify'] }, ALGO, true, ['verify']);
  return wrap({ privateKey, publicKey });
}

export function newNonce(): string {
  return b64(crypto.getRandomValues(new Uint8Array(16)));
}

/** Vrai si `sig` est la signature du défi par la clé `pub`. Toute donnée invalide donne faux. */
export async function verifyHost(pub: string, code: string, peer: string, nonce: string, sig: string): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey('raw', unb64(pub), ALGO, false, ['verify']);
    return await crypto.subtle.verify(SIGN, key, unb64(sig), challenge(code, peer, nonce));
  } catch {
    return false;
  }
}
