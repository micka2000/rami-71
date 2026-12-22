import { de } from '../../shared/french';
import { useEffect, useRef } from 'react';
import { Avatar, Badge, FilledButton, OutlinedButton, Progress } from '../ds';
import { Header } from '../components/Header';
import { send, type NetState } from '../net';
import { plural } from '../format';
import { play } from '../sound';
import { ROUNDS, card, type CardId } from '../../shared/cards';
import type { GameView } from '../../shared/game';
import type { RoomView } from '../../shared/protocol';

const ord = (n: number) => (n === 1 ? '1er' : `${n}e`);

/** Cartes restantes, avec la couleur des cartes rouges. */
function Leftover({ ids }: { ids: CardId[] }) {
  if (!ids.length) return <span>Main vidée</span>;
  return (
    <span className="leftover">
      {ids.map((id) => {
        const c = card(id);
        return <span key={id} className={c.red ? 'is-red' : undefined} aria-label={c.aria}>{c.joker ? 'Joker' : c.short}</span>;
      })}
    </span>
  );
}

/** Écran 3 · Fin de manche (et fin de partie après la manche 7). */
export function Results({ net, room, game }: { net: NetState; room: RoomView; game: GameView }) {
  const n = game.roundIdx + 1;
  const finished = game.status === 'finished';
  const isHost = room.hostId === room.you;
  const who = (id: string) => (id === room.you ? 'toi' : game.players.find((p) => p.id === id)?.name ?? '?');
  const Who = (id: string) => (id === room.you ? 'Toi' : who(id));
  const winner = game.roundWinner;

  // Classement : total le plus bas en tête, rang partagé en cas d'égalité.
  const ranked = game.players.slice().sort((a, b) => a.total - b.total);
  const rankOf = (total: number) => 1 + ranked.filter((p) => p.total < total).length;
  const lead = ranked[0];
  const second = ranked[1];
  const winners = ranked.filter((p) => p.total === lead.total);
  const me = game.players.find((p) => p.id === room.you);
  const cols = Math.max(...game.players.map((p) => p.scores.length));
  const left = ROUNDS.length - n;
  const next = ROUNDS[n];

  // Prêts pour la manche suivante : sur les joueurs réellement assis.
  const iAmReady = game.nextReady.includes(room.you);
  const online = (id: string) => room.players.find((p) => p.id === id)?.connected ?? false;
  const waiting = game.players.filter((p) => !game.nextReady.includes(p.id));
  const absent = waiting.filter((p) => !online(p.id));
  const others = waiting.filter((p) => p.id !== room.you).map((p) => p.name);
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} et ${xs[xs.length - 1]}` : xs[0] ?? '');
  const waitingText = !waiting.length ? 'Tout le monde est prêt'
    : iAmReady ? `On attend ${list(others)}`
    : others.length ? `On attend ${list([...others, 'toi'])}` : 'Tout le monde t’attend';

  const title = finished
    ? winners.length > 1
      ? (winners.some((p) => p.id === room.you) ? `Tu partages la victoire avec ${winners.filter((p) => p.id !== room.you).map((p) => p.name).join(' et ')}.` : `Égalité : ${winners.map((p) => p.name).join(' et ')} gagnent la partie.`)
      : lead.id === room.you ? 'Tu gagnes la partie.' : `${lead.name} gagne la partie.`
    : winner ? (winner === room.you ? 'Tu as vidé ta main.' : `${who(winner)} a vidé sa main.`) : game.endReason === 'blocked' ? 'Plus personne ne pouvait finir : on compte les points.' : game.endReason === 'vote' ? 'La table a arrêté la manche : on compte les points.' : 'Plus de cartes à piocher.';

  // Une phrase rien que pour toi : ce que tu as marqué et où tu en es.
  let mine = '';
  if (me) {
    const r = rankOf(me.total);
    const others = ranked.filter((p) => p.id !== me.id);
    const where = r === 1
      ? (others[0] && others[0].total === me.total ? `à égalité avec ${others[0].name}` : others[0] ? `${plural(others[0].total - me.total, 'pt')} d’avance sur ${others[0].name}` : '')
      : `à ${plural(me.total - lead.total, 'pt')} ${de(lead.name)}`;
    const last = me.scores[me.scores.length - 1] ?? 0;
    mine = finished
      ? `Tu finis ${ord(r)}${where ? `, ${where}` : ''}.`
      : `Tu marques ${plural(last, 'pt')} cette manche · tu es ${ord(r)}${where ? `, ${where}` : ''}.`;
  }

  const intro = finished
    ? `${ROUNDS.length} manches jouées. Le total le plus bas l’emporte : ${winners.length === 1 && lead.id === room.you ? 'tu' : winners.map((p) => Who(p.id)).join(' et ')} ${winners.length > 1 ? (winners.some((p) => p.id === room.you) ? 'finissez' : 'finissent') : lead.id === room.you ? 'finis' : 'finit'} avec ${plural(lead.total, 'pt')}${second && second.total > lead.total ? `, ${second.total - lead.total} de moins que ${who(second.id)}` : ''}.`
    : (winner
      ? `${winner === room.you ? 'Tu as' : `${who(winner)} a`} posé l’objectif puis fermé le jeu avec la dernière carte. Les autres comptent leurs cartes en main`
      : game.endReason === 'blocked' ? 'Aucune carte encore en jeu ne permettait de vider une main. Chacun compte ses cartes en main'
      : 'La pioche est épuisée. Chacun compte ses cartes en main')
      + ' : as et figures 10, joker 50. Le total le plus bas gagne après la manche 7.';

  // Le titre reçoit le focus à l'arrivée : clavier et lecteur d'écran savent où ils sont.
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h1.current?.focus();
    const iWon = finished ? winners.some((p) => p.id === room.you) : winner === room.you;
    play(iWon ? 'win' : 'roundEnd');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const primary = finished ? (isHost ? () => send({ type: 'backToLobby' }) : null) : () => send({ type: 'nextReady', ready: !iAmReady });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== 'Enter' || !primary || t.closest('input, textarea, button, a, [role=dialog]')) return;
      e.preventDefault();
      primary();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const th = { color: 'var(--fg-3)', padding: '8px 12px', borderBottom: '1px solid var(--border-subtle)' } as const;
  const td = { padding: '14px 12px', borderBottom: '1px solid var(--border-subtle)' } as const;

  return (
    <div className="page">
      <Header net={net} context={finished ? 'Partie terminée' : `Fin de la manche ${n} / ${ROUNDS.length}`} />
      <main className="main-pad results-main" style={{ width: '100%', maxWidth: 1280, margin: '0 auto', boxSizing: 'border-box', padding: 'var(--space-12) var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
          <h1 ref={h1} tabIndex={-1} className="display results-title" style={{ margin: 0 }}>{title}</h1>
          {mine && <p className="h4 results-mine" style={{ margin: 0 }}>{mine}</p>}
          <p className="body" style={{ margin: 0, color: 'var(--fg-2)', maxWidth: '60ch' }}>{intro}</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)', alignItems: 'flex-start' }}>
          <section className="panel" style={{ flex: '999 1 640px', minWidth: 0, boxSizing: 'border-box', padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
            <h2 className="h3" style={{ margin: 0 }}>{finished ? 'Classement final' : 'Classement'}</h2>

            <table className="sm score-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th scope="col" className="label" style={{ ...th, textAlign: 'left', paddingLeft: 8, width: 40 }}>Rang</th>
                  <th scope="col" className="label" style={{ ...th, textAlign: 'left' }}>Joueur</th>
                  {Array.from({ length: cols }, (_, i) => <th key={i} scope="col" className="label" style={{ ...th, textAlign: 'right' }} title={`Manche ${i + 1}`}>M{i + 1}</th>)}
                  <th scope="col" className="label" style={{ ...th, textAlign: 'left' }}>Cartes restantes</th>
                  <th scope="col" className="label" style={{ ...th, textAlign: 'right', paddingRight: 8 }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((p) => {
                  const mineRow = p.id === room.you;
                  return (
                    <tr key={p.id} style={mineRow ? { background: 'var(--bg-accent-subtle)' } : undefined}>
                      <td style={{ ...td, paddingLeft: 8, fontFamily: 'var(--font-display)', fontWeight: 800 }}>{ord(rankOf(p.total))}</td>
                      <th scope="row" style={{ ...td, textAlign: 'left', fontWeight: 400 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                          <Avatar name={p.name} size={32} decorative />
                          <span className="h4" style={{ margin: 0, fontSize: 16 }}>{mineRow ? `${p.name} (toi)` : p.name}</span>
                          {p.id === winner && <Badge variant="olive">A fermé</Badge>}
                        </span>
                      </th>
                      {Array.from({ length: cols }, (_, i) => (
                        <td key={i} style={{ ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: i === cols - 1 ? 'var(--fg-1)' : 'var(--fg-2)' }}>{p.scores[i] ?? '–'}</td>
                      ))}
                      <td style={{ ...td, color: 'var(--fg-2)' }}><Leftover ids={game.revealed?.[p.id] ?? []} /></td>
                      <td style={{ ...td, textAlign: 'right', paddingRight: 8, fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>{p.total}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Téléphone : une ligne par joueur, le total en grand, le détail replié. */}
            <ol className="score-list">
              {ranked.map((p) => {
                const hand = game.revealed?.[p.id] ?? [];
                const last = p.scores[p.scores.length - 1] ?? 0;
                return (
                  <li key={p.id} className={p.id === room.you ? 'is-me' : undefined}>
                    <div className="score-list__row">
                      <span className="score-list__rank">{ord(rankOf(p.total))}</span>
                      <Avatar name={p.name} size={32} decorative />
                      <span className="score-list__name">
                        <span className="h4" style={{ margin: 0, fontSize: 16 }}>{p.id === room.you ? `${p.name} (toi)` : p.name}</span>
                        <span className="xs" style={{ color: 'var(--fg-2)' }}>{p.id === winner ? 'A fermé · 0 pt' : `+${plural(last, 'pt')} cette manche`}</span>
                      </span>
                      <span className="score-list__total">{p.total}</span>
                    </div>
                    <details className="score-list__more">
                      <summary className="xs">{hand.length ? `Détail · ${plural(hand.length, 'carte restante', 'cartes restantes')}` : 'Détail des manches'}</summary>
                      <div className="xs" style={{ color: 'var(--fg-2)' }}>Manches : {p.scores.join(' · ')}</div>
                      {hand.length > 0 && <div className="xs"><Leftover ids={hand} /></div>}
                    </details>
                  </li>
                );
              })}
            </ol>
          </section>

          <aside className="results-aside" style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
            {!finished && (
              <section style={{ background: 'var(--bg-accent)', color: 'var(--color-white)', borderRadius: 'var(--radius-md)', padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                <span className="label" style={{ color: 'var(--color-sky)' }}>En tête de la partie</span>
                <span className="h2" style={{ margin: 0, color: 'var(--color-white)' }}>{Who(lead.id)}, {plural(lead.total, 'pt')}</span>
                <span className="sm" style={{ color: 'var(--color-sky)' }}>
                  {second && lead.total === second.total ? `À égalité avec ${who(second.id)}` : second ? `${plural(second.total - lead.total, 'pt')} d’avance sur ${who(second.id)}` : ''}
                  {`, ${plural(left, 'manche')} à jouer.`}
                </span>
              </section>
            )}

            {finished ? (
              <section className="panel results-panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
                <h2 className="h4" style={{ margin: 0 }}>Une revanche ?</h2>
                <span className="sm" style={{ color: 'var(--fg-2)' }}>
                  {isHost ? 'Les mêmes joueurs retrouvent la salle d’attente, prêts pour une nouvelle partie.' : `En attente ${de(room.players.find((p) => p.host)?.name ?? 'l’hôte')} : c’est l’hôte qui relance la partie.`}
                </span>
                {isHost && (
                  <div className="results-buttons">
                    <FilledButton onClick={() => send({ type: 'backToLobby' })}>Rejouer avec cette table<kbd className="kbd-hint">Entrée</kbd></FilledButton>
                  </div>
                )}
              </section>
            ) : (
              <section className="panel results-panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
                <h2 className="h4" style={{ margin: 0 }}>Manche {n + 1} : {next.goal}</h2>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
                  <span className="sm" role="status" style={{ color: 'var(--fg-2)' }}>
                    {waitingText}
                  </span>
                  <span className="label" style={{ color: 'var(--fg-3)', whiteSpace: 'nowrap' }}>{next.cards} cartes · 3 achats</span>
                </div>
                <Progress value={game.nextReady.length / game.players.length} label={`${game.nextReady.length} joueurs prêts sur ${game.players.length}`} height={6} />
                <ul className="ready-list">
                  {game.players.map((p) => {
                    const ok = game.nextReady.includes(p.id);
                    return (
                      <li key={p.id}>
                        <span>{p.id === room.you ? 'Toi' : p.name}</span>
                        <Badge variant={ok ? 'olive' : 'outline'}>{ok ? 'Prêt' : online(p.id) ? 'En attente' : 'Déconnecté'}</Badge>
                      </li>
                    );
                  })}
                </ul>
                <div className="results-buttons">
                  <FilledButton trailingIcon={iAmReady ? undefined : 'arrow'} color={iAmReady ? 'ink' : 'blue'} onClick={() => send({ type: 'nextReady', ready: !iAmReady })}>
                    {iAmReady ? 'Je ne suis plus prêt' : 'Je suis prêt'}<kbd className="kbd-hint">Entrée</kbd>
                  </FilledButton>
                  {isHost && absent.length > 0 && (
                    <OutlinedButton onClick={() => send({ type: 'skipAbsent' })}>Lancer sans {absent.map((p) => p.name).join(' ni ')}</OutlinedButton>
                  )}
                </div>
              </section>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
