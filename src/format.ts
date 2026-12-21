import type { LobbyPlayer, RoomView } from '../shared/protocol';

export function clock(at: number): string {
  const d = new Date(at);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/** Prénom affiché ; « (toi) » pour soi. */
export function who(room: RoomView, id: string, opts: { me?: string } = {}): string {
  const p = room.players.find((x) => x.id === id);
  const name = p?.name ?? 'Joueur parti';
  return id === room.you ? (opts.me ?? `${name} (toi)`) : name;
}

export function plural(n: number, word: string, many = word + 's'): string {
  return `${n} ${n > 1 ? many : word}`;
}

export function presence(p: LobbyPlayer): string {
  if (!p.connected) return 'Déconnecté';
  return p.latency !== null && p.latency > 400 ? 'En ligne · connexion lente' : 'En ligne';
}
