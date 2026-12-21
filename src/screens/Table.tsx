import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Avatar, Badge, FilledButton, IconButton, OutlinedButton, Tabs, TextButton, TextField, TonalButton } from '../ds';
import { Header } from '../components/Header';
import { Backs, HandCard, MiniRow, PileCard } from '../components/PlayingCard';
import { send, type NetState } from '../net';
import { clock, plural } from '../format';
import { ROUNDS, card, handPoints, hasJoker, meldType, slotDefs, sortHand, type CardId } from '../../shared/cards';
import type { GameView, Meld, PlayerView } from '../../shared/game';
import type { RoomView } from '../../shared/protocol';

const SORT_TABS = [{ label: 'Par couleur' }, { label: 'Par valeur' }];

function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Écran 2 · Table de jeu. */
export function Table({ net, room, game }: { net: NetState; room: RoomView; game: GameView }) {
  const round = ROUNDS[game.roundIdx];
  const defs = useMemo(() => slotDefs(round), [round]);
  const me = game.players.find((p) => p.id === room.you)!;
  const myTurn = game.activeId === room.you && game.status === 'playing';
  const drew = myTurn && game.phase === 'play';

  const [selected, setSelected] = useState<CardId[]>([]);
  const [staged, setStaged] = useState<(CardId[] | null)[]>(() => defs.map(() => null));
  const [sort, setSort] = useState(0);

  // Nouvelle manche : on vide la préparation.
  useEffect(() => {
    setStaged(defs.map(() => null));
    setSelected([]);
  }, [game.roundIdx, defs]);

  // Garder la sélection et la préparation alignées sur la main reçue du serveur.
  useEffect(() => {
    const inHand = new Set(game.hand);
    setSelected((s) => s.filter((id) => inHand.has(id)));
    setStaged((st) => st.map((g) => (g && g.every((id) => inHand.has(id)) ? g : null)));
  }, [game.hand]);

  const stagedIds = new Set(staged.flatMap((g) => g ?? []));
  const handIds = sortHand(game.hand.filter((id) => !stagedIds.has(id)), sort === 0 ? 'suit' : 'rank');
  const allStaged = staged.every((g) => !!g);

  const selType = selected.length ? meldType(selected) : null;
  const selJ = hasJoker(selected);
  const freeSlot = (() => {
    if (!selType) return -1;
    const free = defs.map((d, i) => ({ d, i })).filter((x) => !staged[x.i] && x.d.type === selType && (x.d.joker || !selJ));
    free.sort((a, b) => Number(a.d.joker) - Number(b.d.joker));
    return free.length ? free[0].i : -1;
  })();

  const canDraw = myTurn && game.phase === 'draw';
  const canStage = myTurn && !me.laid && freeSlot >= 0;
  const canLay = drew && !me.laid && allStaged;
  const onlyJokers = game.hand.every((id) => card(id).joker);
  const canDiscard = drew && selected.length === 1 && (!card(selected[0]).joker || onlyJokers);
  const canAdd = drew && me.laid && selected.length > 0;

  function toggle(id: CardId) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.concat(id)));
  }
  function stage() {
    if (!canStage) return;
    setStaged((st) => st.map((g, i) => (i === freeSlot ? selected.slice() : g)));
    setSelected([]);
  }
  function unstage(i: number) {
    setStaged((st) => st.map((g, k) => (k === i ? null : g)));
  }
  function layObjective() {
    send({ type: 'lay', groups: staged.filter((g): g is CardId[] => !!g) });
  }
  function discardOne() {
    send({ type: 'discard', card: selected[0] });
    setSelected([]);
  }
  function addTo(meld: Meld) {
    send({ type: 'add', meldId: meld.id, cards: selected });
    setSelected([]);
  }

  // Sièges dans le sens horaire à partir de moi : gauche, en face, droite.
  const myIdx = game.players.findIndex((p) => p.id === room.you);
  const at = (k: number) => game.players[(myIdx + k) % game.players.length];
  const active = game.players.find((p) => p.id === game.activeId)!;

  const now = useNow(game.turnEndsAt !== null);
  const secs = game.turnEndsAt !== null ? Math.max(0, Math.ceil((game.turnEndsAt - now) / 1000)) : null;

  const top = game.discardTop;
  const myMelds = game.melds.filter((m) => m.owner === room.you);

  let selStatus: string;
  if (me.laid) selStatus = canAdd ? 'Touche une combinaison de la table pour y ajouter ta sélection' : 'Objectif posé sur la table';
  else if (allStaged) selStatus = 'Objectif complet';
  else if (!selected.length) selStatus = 'Sélectionne une combinaison dans ta main';
  else if (!selType) selStatus = 'Ni une suite (4 cartes ou plus), ni un brelan (3 ou 4 cartes)';
  else if (freeSlot < 0) selStatus = selJ ? (selType === 'suite' ? 'Suite avec joker : une suite doit rester sans joker' : 'Brelan avec joker : la place joker est déjà prise') : 'Plus de place pour ce type de combinaison';
  else selStatus = (selType === 'suite' ? 'Suite' : 'Brelan') + (selJ ? ' avec joker' : ' sans joker') + ' : prêt à valider';

  let hint: string;
  if (!myTurn) hint = game.buyable
    ? `Au tour de ${active.name}. Tu peux acheter le ${card(game.buyable).short} : tu le prends avec une carte du paquet, soit 2 cartes de plus.`
    : `Au tour de ${active.name}. Ta main est verrouillée jusqu’à ton prochain tour.`;
  else if (!drew) hint = 'Pioche ou prends la défausse pour commencer. Tu peux déjà préparer tes combinaisons.';
  else if (me.laid) hint = 'Complète les combinaisons posées si tu peux, puis défausse une carte. Ta dernière carte fermera le jeu.';
  else if (allStaged) hint = 'Pose ton objectif, puis défausse une carte. Un joker ne se défausse pas.';
  else hint = 'Valide tes combinaisons une par une, puis défausse une carte. Un joker ne se défausse pas.';

  const pts = handPoints(game.hand);
  const mid = (handIds.length - 1) / 2;

  return (
    <div className="page">
      <Header net={net} context={`Manche ${game.roundIdx + 1} / ${ROUNDS.length}`} />
      <main style={{ width: '100%', maxWidth: 1280, margin: '0 auto', boxSizing: 'border-box', padding: 'var(--space-8)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)', alignItems: 'flex-start' }}>
        <div style={{ flex: '999 1 760px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>

          <section aria-label="Table de jeu" style={{ position: 'relative', paddingBottom: 72 }}>
            <div className="felt-rim">
              <div className="felt">
                <div style={{ gridColumn: '1 / -1', justifySelf: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <TopSeat room={room} p={at(2)} active={game.activeId === at(2).id} />
                </div>
                <SideSeat room={room} p={at(1)} active={game.activeId === at(1).id} col={1} />

                <div style={{ gridColumn: 2, gridRow: 2, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-6)', position: 'relative' }}>
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-3)' }}>
                    <span className="label on-felt">Combinaisons posées</span>
                    {game.melds.length === 0 && <span className="xs on-felt">Aucune pour l’instant</span>}
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'var(--space-3) var(--space-6)' }}>
                      {game.melds.map((m) => {
                        const owner = m.owner === room.you ? 'Toi' : (room.players.find((p) => p.id === m.owner)?.name ?? '?');
                        const inner = <><MiniRow ids={m.cards} /><span className="xs on-felt">{owner}</span></>;
                        return canAdd
                          ? <button key={m.id} type="button" className="meld" aria-label={`Ajouter ta sélection à la combinaison de ${owner}`} onClick={() => addTo(m)}>{inner}</button>
                          : <div key={m.id} className="meld">{inner}</div>;
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-8)' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <button type="button" className="deck" aria-label={`Piocher une carte, ${game.deckCount} restantes`} disabled={!canDraw} onClick={() => send({ type: 'draw', source: 'deck' })}>
                        <span aria-hidden="true" style={{ width: '100%', height: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'var(--radius-sm)', background: 'var(--color-olive)', border: '2px solid var(--color-olive-deep)', color: 'var(--color-ink)', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, letterSpacing: '-0.03em' }}>71</span>
                      </button>
                      <span className="label on-felt" style={{ paddingTop: 6 }}>Pioche · {game.deckCount}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)' }}>
                      {top
                        ? <PileCard id={top} label={`Prendre le ${card(top).short}`} disabled={!canDraw} onClick={() => send({ type: 'draw', source: 'discard' })} />
                        : <span style={{ width: 68, height: 98, boxSizing: 'border-box', borderRadius: 'var(--radius-md)', border: '2px dashed var(--color-sky)' }} />}
                      <span className="label on-felt" style={{ paddingTop: 6 }}>Défausse</span>
                      <FilledButton size="sm" color="olive" disabled={!game.buyable} onClick={() => send({ type: 'buy' })}>Acheter · {me.achats} / 3</FilledButton>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: '8px 18px', borderRadius: 'var(--radius-pill)', ...(myTurn ? { background: 'var(--color-olive)', color: 'var(--color-ink)' } : { background: 'var(--color-blue-dim)', color: 'var(--color-white)' }) }}>
                    <span className="label" style={{ fontSize: 14 }}>{myTurn ? 'À toi de jouer' : `Au tour de ${active.name}`}</span>
                    {secs !== null && <span className="label" style={{ fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>· {secs} s</span>}
                  </div>
                </div>

                <SideSeat room={room} p={at(3)} active={game.activeId === at(3).id} col={3} />
              </div>
            </div>

            <div role="group" aria-label="Ta main" style={{ position: 'absolute', left: 0, right: 0, bottom: 24, height: 110, display: 'flex', justifyContent: 'center', alignItems: 'flex-end' }}>
              {handIds.map((id, i) => {
                const d = i - mid;
                const on = selected.includes(id);
                const y = Math.round(d * d * 0.5) - (on ? 26 : 0);
                return (
                  <HandCard key={id} id={id} selected={on} disabled={!myTurn} onPick={() => toggle(id)}
                    style={{ marginLeft: i === 0 ? 0 : -30, transform: `translateY(${y}px) rotate(${(d * 2.2).toFixed(1)}deg)`, transformOrigin: '50% 100%', zIndex: i + 1 }} />
                );
              })}
            </div>
          </section>

          <section aria-label="Ton objectif" className="panel" style={{ borderRadius: 'var(--radius-lg)', padding: 'var(--space-6)', gap: 'var(--space-6)' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-4)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                <h2 className="h3" style={{ margin: 0 }}>Objectif : {round.goal}</h2>
                <span className="sm" style={{ color: 'var(--fg-3)' }}>{plural(game.hand.length, 'carte')} en main · {pts} pts si la manche finissait</span>
              </div>
              <Tabs variant="pill" label="Trier ta main" tabs={SORT_TABS} active={sort} onChange={setSort} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(180px, 1fr))`, gap: 'var(--space-4)' }}>
              {defs.map((d, i) => {
                const g = me.laid ? myMelds[i]?.cards ?? null : staged[i];
                return (
                  <div key={i} style={{ boxSizing: 'border-box', minHeight: 132, padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', ...(g ? { background: 'var(--bg-accent-subtle)', border: '1.5px solid var(--color-blue)' } : { background: 'var(--bg-surface-2)', border: '1.5px dashed var(--border-control)' }) }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-2)' }}>
                      <span className="label" style={{ fontSize: 14, color: 'var(--fg-1)' }}>{d.type === 'suite' ? 'Suite' : 'Brelan'}</span>
                      <span className="xs" style={{ color: 'var(--fg-3)' }}>{d.joker ? 'joker autorisé' : 'sans joker'}</span>
                    </div>
                    {g ? (
                      <>
                        <div style={{ paddingTop: 'var(--space-1)' }}><MiniRow ids={g} /></div>
                        <div><TextButton size="sm" color="ink" disabled={me.laid} onClick={() => unstage(i)}>Remettre en main</TextButton></div>
                      </>
                    ) : (
                      <span className="sm" style={{ color: 'var(--fg-3)' }}>{d.type === 'suite' ? '4 cartes ou plus qui se suivent, même couleur' : '3 ou 4 cartes de même valeur'}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 'var(--space-4) var(--space-6)' }}>
              <div style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                <span className="label" style={{ color: 'var(--fg-accent)' }} aria-live="polite">{selStatus}</span>
                <span className="sm" style={{ color: 'var(--fg-2)' }}>{hint}</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                <OutlinedButton disabled={!canDraw} onClick={() => send({ type: 'draw', source: 'deck' })}>Piocher</OutlinedButton>
                <TonalButton disabled={!canStage} onClick={stage}>Valider la combinaison</TonalButton>
                <FilledButton disabled={!canLay} onClick={layObjective}>Poser l’objectif</FilledButton>
                <TextButton disabled={!canDiscard} onClick={discardOne}>Défausser</TextButton>
              </div>
            </div>
          </section>
        </div>

        <aside style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <section className="panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-3)' }}>
            <h2 className="h4" style={{ margin: 0 }}>{game.roundIdx === 0 ? 'Scores' : `Scores après la manche ${game.roundIdx}`}</h2>
            <table className="sm" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th scope="col" className="label" style={{ textAlign: 'left', color: 'var(--fg-3)', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>Joueur</th>
                  <th scope="col" className="label" style={{ textAlign: 'right', color: 'var(--fg-3)', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>Points</th>
                </tr>
              </thead>
              <tbody>
                {game.players.map((p) => (
                  <tr key={p.id}>
                    <td style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>{p.id === room.you ? `${p.name} (toi)` : p.name}</td>
                    <td style={{ padding: '8px 0', borderBottom: '1px solid var(--border-subtle)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{p.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <span className="xs" style={{ color: 'var(--fg-3)' }}>As et figures 10, joker 50. Le total le plus bas gagne après 7 manches.</span>
          </section>

          <section className="panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-3)' }}>
            <h2 className="h4" style={{ margin: 0 }}>Objectifs des 7 manches</h2>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {ROUNDS.map((r, i) => (
                <li key={i} aria-current={i === game.roundIdx ? 'step' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: '6px 10px', borderRadius: 'var(--radius-sm)', background: i === game.roundIdx ? 'var(--bg-accent-subtle)' : undefined }}>
                  <span className="label" style={{ width: 18, color: 'var(--fg-3)', fontVariantNumeric: 'tabular-nums' }}>{i + 1}</span>
                  <span className="sm" style={{ flex: 1 }}>{r.goal}</span>
                  <span className="xs" style={{ color: 'var(--fg-3)' }}>{r.cards} cartes</span>
                </li>
              ))}
            </ol>
            <span className="xs" style={{ color: 'var(--fg-3)' }}>Suite : 4 cartes ou plus qui se suivent, même couleur. Brelan : 3 ou 4 cartes de même valeur, couleurs différentes. Une combinaison de chaque type reste sans joker.</span>
          </section>

          <section className="panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-3)' }}>
              <h2 className="h4" style={{ margin: 0 }}>Journal</h2>
              <Badge variant="live">En direct</Badge>
            </div>
            <ol aria-live="polite" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              {game.log.slice(0, 7).map((l, i) => (
                <li key={`${l.at}-${i}`} style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'baseline' }}>
                  <span className="xs" style={{ color: 'var(--fg-3)', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>{clock(l.at)}</span>
                  <span className="sm">{l.text}</span>
                </li>
              ))}
            </ol>
          </section>

          <Chat room={room} />
        </aside>
      </main>
    </div>
  );
}

function seatInfo(room: RoomView, p: PlayerView) {
  const lp = room.players.find((x) => x.id === p.id);
  const meta = `${plural(p.count, 'carte')} · ${plural(p.achats, 'achat')}` + (lp && !lp.connected ? ' · déconnecté' : '');
  return { meta, badge: p.laid ? 'olive' : 'sky', status: p.laid ? 'Objectif posé' : 'Pas encore posé' };
}

function TopSeat({ room, p, active }: { room: RoomView; p: PlayerView; active: boolean }) {
  const s = seatInfo(room, p);
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', padding: '6px 14px 6px 6px', borderRadius: 'var(--radius-pill)', background: 'var(--color-blue-dim)', boxShadow: active ? '0 0 0 3px var(--color-olive)' : undefined }}>
        <Avatar name={p.name} size={36} decorative />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="label" style={{ fontSize: 14, color: 'var(--color-white)' }}>{p.name}</span>
          <span className="xs on-felt">{s.meta}</span>
        </div>
        <Badge variant={s.badge}>{s.status}</Badge>
      </div>
      <Backs count={p.count} w={26} hgt={38} overlap={17} />
    </>
  );
}

function SideSeat({ room, p, active, col }: { room: RoomView; p: PlayerView; active: boolean; col: number }) {
  const s = seatInfo(room, p);
  return (
    <div style={{ gridColumn: col, gridRow: 2, alignSelf: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-2)', textAlign: 'center' }}>
      <div style={{ borderRadius: 'var(--radius-pill)', boxShadow: active ? '0 0 0 3px var(--color-olive)' : '0 0 0 2px var(--color-blue-light)' }}>
        <Avatar name={p.name} size={48} decorative />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span className="label" style={{ fontSize: 14, color: 'var(--color-white)' }}>{p.name}</span>
        <span className="xs on-felt">{s.meta}</span>
      </div>
      <Badge variant={s.badge}>{s.status}</Badge>
      <Backs count={p.count} w={22} hgt={32} overlap={15} />
    </div>
  );
}

function Chat({ room }: { room: RoomView }) {
  const [text, setText] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    send({ type: 'chat', text });
    setText('');
  }
  return (
    <section className="panel" style={{ padding: 'var(--space-6)', gap: 'var(--space-3)' }}>
      <h2 className="h4" style={{ margin: 0 }}>Discussion</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {room.chat.length === 0 && <p className="sm" style={{ margin: 0, color: 'var(--fg-3)' }}>Personne n’a encore écrit.</p>}
        {room.chat.slice(-6).map((c) => (
          <p key={c.id} className="sm" style={{ margin: 0 }}><strong style={{ fontFamily: 'var(--font-label)' }}>{c.from === room.you ? 'Toi' : c.name}</strong> {c.text}</p>
        ))}
      </div>
      <form onSubmit={submit} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <TextField label="Message" placeholder="Écris à la table" value={text} onChange={setText} />
        </div>
        <IconButton icon="send" label="Envoyer" variant="filled" type="submit" />
      </form>
    </section>
  );
}
