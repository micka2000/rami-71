import type { RoomView } from './protocol';

/** En dessous, les horloges sont considérées d'accord. */
const TOLERANCE_MS = 1500;

/**
 * Les heures d'une salle sont celles de l'hôte. Si l'horloge de l'invité est décalée, on les ramène à la sienne.
 * Le plus petit écart vu est le bon : les autres comptent un retard du réseau.
 */
export function clockSync() {
  let skew = Infinity;
  return (room: RoomView, mine: number): RoomView => {
    if (typeof room.now !== 'number') return room; // hôte resté sur une ancienne version
    skew = Math.min(skew, mine - room.now);
    if (Math.abs(skew) < TOLERANCE_MS) return room;
    const at = (t: number) => t + skew;
    const g = room.game;
    return {
      ...room,
      chat: room.chat.map((c) => ({ ...c, at: at(c.at) })),
      game: g && {
        ...g,
        turnEndsAt: g.turnEndsAt === null ? null : at(g.turnEndsAt),
        buyEndsAt: g.buyEndsAt === null ? null : at(g.buyEndsAt),
        vote: g.vote ? { ...g.vote, endsAt: at(g.vote.endsAt) } : g.vote,
        log: g.log.map((l) => ({ ...l, at: at(l.at) })),
      },
    };
  };
}
