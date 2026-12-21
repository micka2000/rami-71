import { Avatar, Badge, FilledButton, Progress, TextButton } from '../ds';
import { Header } from '../components/Header';
import { send, type NetState } from '../net';
import { plural } from '../format';
import { ROUNDS, card } from '../../shared/cards';
import type { GameView } from '../../shared/game';
import { MAX_PLAYERS, type RoomView } from '../../shared/protocol';

/** Écran 3 · Fin de manche (et fin de partie après la manche 7). */
export function Results({ net, room, game }: { net: NetState; room: RoomView; game: GameView }) {
  const n = game.roundIdx + 1;
  const finished = game.status === 'finished';
  const name = (id: string) => game.players.find((p) => p.id === id)?.name ?? '?';
  const winner = game.roundWinner;
  const ranked = game.players.slice().sort((a, b) => a.total - b.total);
  const lead = ranked[0];
  const second = ranked[1];
  const left = ROUNDS.length - n;
  const iAmReady = game.nextReady.includes(room.you);
  const isHost = room.hostId === room.you;
  const next = ROUNDS[n];
  const th = { color: 'var(--fg-3)', padding: '8px 12px', borderBottom: '1px solid var(--border-subtle)' } as const;
  const td = { padding: '14px 12px', borderBottom: '1px solid var(--border-subtle)' } as const;

  const title = finished
    ? (lead.id === room.you ? 'Tu gagnes la partie.' : `${lead.name} gagne la partie.`)
    : winner ? (winner === room.you ? 'Tu as vidé ta main.' : `${name(winner)} a vidé sa main.`) : 'Plus de cartes à piocher.';
  const intro = (winner
    ? (winner === room.you
      ? 'Tu as posé ton objectif puis fermé le jeu avec ta dernière carte. '
      : `${name(winner)} a posé son objectif puis fermé le jeu avec sa dernière carte. `)
    : 'La pioche est épuisée. ')
    + (winner ? 'Les autres comptent leurs' : 'Chacun compte ses') + ' cartes en main : as et figures 10, joker 50. Le total le plus bas gagne après la manche 7.';

  return (
    <div className="page">
      <Header net={net} context={finished ? 'Partie terminée' : `Fin de la manche ${n}`} />
      <main style={{ width: '100%', maxWidth: 1280, margin: '0 auto', boxSizing: 'border-box', padding: 'var(--space-12) var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', alignItems: 'flex-start' }}>
          <Badge variant="blue">{finished ? 'Partie terminée' : `Manche ${n} sur ${ROUNDS.length} terminée`}</Badge>
          <h1 className="display" style={{ margin: 0 }}>{title}</h1>
          <p className="body" style={{ margin: 0, color: 'var(--fg-2)', maxWidth: 640 }}>{intro}</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)', alignItems: 'flex-start' }}>
          <section className="panel" style={{ flex: '999 1 640px', minWidth: 0, boxSizing: 'border-box', padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
            <h2 className="h3" style={{ margin: 0 }}>Tableau des scores</h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="sm" style={{ width: '100%', minWidth: 560, borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th scope="col" className="label" style={{ ...th, textAlign: 'left', paddingLeft: 0 }}>Joueur</th>
                    {Array.from({ length: n }, (_, i) => <th key={i} scope="col" className="label" style={{ ...th, textAlign: 'right' }}>Manche {i + 1}</th>)}
                    <th scope="col" className="label" style={{ ...th, textAlign: 'left' }}>Cartes restantes</th>
                    <th scope="col" className="label" style={{ ...th, textAlign: 'right', paddingRight: 0 }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {game.players.map((p) => {
                    const hand = game.revealed?.[p.id] ?? [];
                    return (
                      <tr key={p.id}>
                        <th scope="row" style={{ ...td, textAlign: 'left', fontWeight: 400, paddingLeft: 0 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                            <Avatar name={p.name} size={32} decorative />
                            <span className="h4" style={{ margin: 0, fontSize: 16 }}>{p.id === room.you ? `${p.name} (toi)` : p.name}</span>
                          </span>
                        </th>
                        {p.scores.map((s, i) => (
                          <td key={i} style={{ ...td, textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: i === p.scores.length - 1 ? 'var(--fg-1)' : 'var(--fg-2)' }}>{s}</td>
                        ))}
                        <td style={{ ...td, color: 'var(--fg-2)' }}>{hand.length ? hand.map((id) => card(id).joker ? 'Joker' : card(id).short).join(' ') : 'Main vidée'}</td>
                        <td style={{ ...td, textAlign: 'right', paddingRight: 0, fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>{p.total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <aside style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
            <section style={{ background: 'var(--bg-accent)', color: 'var(--color-white)', borderRadius: 'var(--radius-md)', padding: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <span className="label" style={{ color: 'var(--color-sky)' }}>{finished ? 'Vainqueur' : 'En tête de la partie'}</span>
              <span className="h2" style={{ margin: 0, color: 'var(--color-white)' }}>{lead.name}, {lead.total} pts</span>
              <span className="sm" style={{ color: 'var(--color-sky)' }}>
                {lead.total === second.total ? `À égalité avec ${second.name}` : `${plural(second.total - lead.total, 'pt')} d’avance sur ${second.name}`}
                {finished ? '.' : `, ${plural(left, 'manche')} à jouer.`}
              </span>
            </section>

            {finished ? (
              <section className="panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
                <h2 className="h4" style={{ margin: 0 }}>Une revanche ?</h2>
                <span className="sm" style={{ color: 'var(--fg-2)' }}>{isHost ? 'Ramène la salle au salon pour relancer une partie avec les mêmes joueurs.' : 'L’hôte peut ramener la salle au salon pour une nouvelle partie.'}</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                  {isHost && <FilledButton trailingIcon="arrow" onClick={() => send({ type: 'backToLobby' })}>Nouvelle partie</FilledButton>}
                  <TextButton onClick={() => send({ type: 'leave' })}>Quitter la salle</TextButton>
                </div>
              </section>
            ) : (
              <section className="panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-4)' }}>
                <h2 className="h4" style={{ margin: 0 }}>Manche {n + 1} : {next.goal}</h2>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
                  <span className="sm" style={{ color: 'var(--fg-2)' }}>{game.nextReady.length} joueur{game.nextReady.length > 1 ? 's' : ''} prêt{game.nextReady.length > 1 ? 's' : ''} sur {MAX_PLAYERS}</span>
                  <span className="label" style={{ color: 'var(--fg-3)' }}>{next.cards} cartes · 3 achats</span>
                </div>
                <Progress value={game.nextReady.length / MAX_PLAYERS} label={`Joueurs prêts pour la manche ${n + 1}`} height={6} />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                  <FilledButton trailingIcon={iAmReady ? undefined : 'arrow'} color={iAmReady ? 'ink' : 'blue'} onClick={() => send({ type: 'nextReady', ready: !iAmReady })}>{iAmReady ? 'Je ne suis plus prêt' : 'Je suis prêt'}</FilledButton>
                  <TextButton onClick={() => send({ type: 'leave' })}>Retour au salon</TextButton>
                </div>
              </section>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
