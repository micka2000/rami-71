import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ROUNDS } from '../../shared/cards';
import type { RoomView } from '../../shared/protocol';
import { send } from '../net';
import { Icon } from './icons';

const TABS = [
  { label: 'Scores', icon: Icon.scores },
  { label: 'Journal', icon: Icon.journal },
  { label: 'Messages', icon: Icon.chat },
  { label: 'Réglages', icon: Icon.settings },
];
export const CHAT_TAB = 2;

/**
 * Menu de la table, aux couleurs du tapis : onglets à la verticale, contenu à côté.
 * Sur téléphone et en plein écran il passe par-dessus la table ; en fenêtre (`dock`) il se range à côté et on continue de jouer.
 * Il reste monté une fois fermé, pour garder un message commencé.
 */
export function FlatMenu({ dock, open, onClose, tab, onTab, unread, alert, panels, leave, modals }: {
  dock: boolean; open: boolean; onClose: () => void; tab: number; onTab: (i: number) => void; unread: number; alert: string; panels: ReactNode[];
  /** « Quitter », visible depuis tous les onglets. */ leave: ReactNode; modals: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open || dock) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('.flat-menu__close')?.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      // Une fenêtre ouverte par-dessus (règles, quitter) se ferme d'abord.
      if (e.key === 'Escape' && !box.current?.querySelector('.mb-modal')) close.current();
    };
    // En phase de capture : on regarde avant que la fenêtre du dessus ne se ferme.
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, [open, dock]);
  function onArrow(e: KeyboardEvent) {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (tab + step + TABS.length) % TABS.length;
    onTab(next);
    box.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  }
  return (
    <div ref={box} {...(dock ? { role: 'complementary' } : { role: 'dialog', 'aria-modal': true })} aria-label="Menu de la partie" className={`flat-menu${dock ? ' flat-menu--dock' : ''}`} hidden={!open}>
      {!dock && <button type="button" className="flat-menu__veil" tabIndex={-1} aria-label="Fermer le menu et revenir à la table" onClick={onClose} />}
      <div className="flat-menu__panel">
        <div className="flat-menu__rail">
          <button type="button" className="flat-menu__close" aria-label="Fermer le menu" onClick={onClose}>{Icon.close}</button>
          <div className="flat-menu__tabs" role="tablist" aria-orientation="vertical" aria-label="Menu de la partie" onKeyDown={onArrow}>
            {TABS.map((t, i) => (
              <button key={t.label} type="button" role="tab" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} className="flat-menu__tab" onClick={() => onTab(i)}
                aria-label={i === CHAT_TAB && unread ? `${t.label}, ${unread} non lu${unread > 1 ? 's' : ''}` : undefined}>
                {t.icon}{t.label}
                {i === CHAT_TAB && unread > 0 && <span className="flat-menu__unread" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
        <div className="flat-menu__body">
          <div className="flat-menu__head"><h2>{TABS[tab].label}</h2>{leave}</div>
          {alert && <span className="label flat-menu__alert" role="status">{alert}</span>}
          {panels.map((p, i) => <div key={i} role="tabpanel" aria-label={TABS[i].label} className="flat-menu__page" hidden={i !== tab}>{p}</div>)}
        </div>
      </div>
      {modals}
    </div>
  );
}

type Game = NonNullable<RoomView['game']>;
const pts = (n: number) => `${n} pt${n > 1 ? 's' : ''}`;
const short = (r: (typeof ROUNDS)[number]) => [r.brelans && `${r.brelans}B`, r.suites && `${r.suites}S`].filter(Boolean).join(' ');

/** Où j'en suis par rapport aux autres. Le total le plus bas mène. */
function standing(game: Game, you: string) {
  const mine = game.players.find((p) => p.id === you)!.total;
  const others = game.players.filter((p) => p.id !== you);
  const best = others.reduce((a, b) => (b.total < a.total ? b : a));
  const ahead = others.filter((p) => p.total < mine).length;
  if (ahead) return `${ahead + 1}e, à ${pts(mine - best.total)} de ${best.name}`;
  return best.total === mine ? 'À égalité en tête' : `En tête, ${pts(best.total - mine)} d’avance`;
}

/** Scores : mon total, l'écart avec les autres, puis les 7 manches. */
export function MenuScores({ game, you, hand, buys }: { game: Game; you: string; hand: number; buys: string }) {
  const rows = [...game.players].sort((a, b) => a.total - b.total);
  const max = Math.max(1, ...rows.map((p) => p.total));
  const played = game.roundIdx;
  const mine = game.players.find((p) => p.id === you)!;
  const name = (p: { id: string; name: string }) => (p.id === you ? 'Toi' : p.name);
  return (
    <div className="menu-scores">
      <div className="menu-scores__me">
        <b>{mine.total}<small>{mine.total > 1 ? 'pts' : 'pt'}</small></b>
        <p><strong>{played ? standing(game, you) : 'Première manche'}</strong>Ta main vaut {pts(hand)}<br />{buys.charAt(0).toUpperCase() + buys.slice(1)}</p>
      </div>
      <ul className="menu-scores__bars">
        {rows.map((p) => (
          <li key={p.id} className={p.id === you ? 'is-me' : undefined}>
            <span>{name(p)}</span><i aria-hidden="true"><i style={{ width: `${(p.total / max) * 100}%` }} /></i><b>{p.total}</b>
          </li>
        ))}
      </ul>
      <ol className="menu-scores__rounds" aria-label="Les 7 manches">
        {ROUNDS.map((r, i) => (
          <li key={i} aria-current={i === played ? 'step' : undefined}><b>{i + 1}</b><span className="mb-visually-hidden">{r.goal}</span><span aria-hidden="true">{short(r)}</span></li>
        ))}
      </ol>
      <p className="menu-scores__key">S : suite, B : brelan. Le total le plus bas gagne.</p>
      {played > 0 && (
        <table className="menu-scores__table">
          <caption>Points par manche</caption>
          <thead><tr><th scope="col">Joueur</th>{Array.from({ length: played }, (_, i) => <th key={i} scope="col">M{i + 1}</th>)}</tr></thead>
          <tbody>{rows.map((p) => <tr key={p.id}><th scope="row">{name(p)}</th>{Array.from({ length: played }, (_, i) => <td key={i}>{p.scores[i] ?? '–'}</td>)}</tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

const CARD = /((?:10|[2-9AJQK])[♠♥♣♦])/;
/** Les coups qui changent la partie. */
const STRONG = /^ (?:a acheté|a posé|ferme le jeu)/;

/** Journal : un coup par ligne, les coups forts mis en avant. */
export function MenuLog({ game, you, clock }: { game: Game; you: string; clock: (at: number) => string }) {
  return (
    <ol className="menu-log">
      {game.log.map((l, i) => {
        const p = game.players.find((x) => x.id === l.who && l.text.startsWith(x.name + ' '));
        const rest = p ? l.text.slice(p.name.length) : l.text;
        return (
          <li key={`${l.at}-${i}`} className={p && STRONG.test(rest) ? 'is-strong' : undefined}>
            <span>
              {p && <strong>{p.id === you ? 'Toi ·' : p.name}</strong>}
              {rest.split(CARD).map((t, k) => (k % 2 ? <span key={k} className={`menu-log__card${/[♥♦]/.test(t) ? ' is-red' : ''}`}>{t}</span> : t))}
            </span>
            <time>{clock(l.at)}</time>
          </li>
        );
      })}
    </ol>
  );
}

/** Discussion : les messages défilent, le champ reste en bas. */
export function MenuChat({ room, text, setText, open }: { room: RoomView; text: string; setText: (t: string) => void; open: boolean }) {
  const list = useRef<HTMLDivElement>(null);
  const last = room.chat.at(-1)?.id;
  useEffect(() => { if (open && list.current) list.current.scrollTop = list.current.scrollHeight; }, [open, last]);
  const field = useRef<HTMLInputElement>(null);
  const [typing, setTyping] = useState(false);
  // Le clavier couvre le bas de l'écran : le menu remonte juste au-dessus. L'iPhone pousse la page pour montrer
  // le champ et la laisse parfois décalée : les touches tombaient à côté et le jeu semblait figé.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!typing || !vv) return;
    const root = document.documentElement;
    const fit = () => {
      const kb = Math.max(0, root.clientHeight - vv.height * vv.scale);
      root.style.setProperty('--kb', `${kb > 80 ? Math.round(kb) : 0}px`);
      window.scrollTo(0, 0);
    };
    fit();
    vv.addEventListener('resize', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      root.style.removeProperty('--kb');
      window.scrollTo(0, 0);
      setTimeout(() => window.scrollTo(0, 0), 300); // une fois le clavier replié
    };
  }, [typing]);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    send({ type: 'chat', text });
    setText('');
    // Au doigt, le clavier se replie et rend l'écran.
    if (matchMedia('(pointer: coarse)').matches) field.current?.blur();
  }
  return (
    <div className="menu-chat">
      <div ref={list} className="menu-chat__list">
        {room.chat.length === 0 && <p className="menu-chat__empty">Personne n’a encore écrit. Lance la discussion !</p>}
        {room.chat.map((c) => (
          <p key={c.id} className={c.from === room.you ? 'is-me' : undefined}>
            {c.from === room.you ? <span className="mb-visually-hidden">Toi : </span> : <strong>{c.name}</strong>}{c.text}
          </p>
        ))}
      </div>
      <form onSubmit={submit}>
        <input ref={field} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={280} aria-label="Message" placeholder="Écris à la table" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send" autoComplete="off" />
        <button type="submit" aria-label="Envoyer">{Icon.send}</button>
      </form>
    </div>
  );
}
