import type { CSSProperties, ReactNode } from 'react';
import { card, type CardId } from '../../shared/cards';

function tone(id: CardId) {
  const c = card(id);
  return c.joker ? 'pcard--joker' : c.red ? 'pcard--red' : '';
}

/** Petite carte : combinaisons posées, emplacements d'objectif. */
export function MiniCard({ id, first }: { id: CardId; first: boolean }) {
  const c = card(id);
  return (
    <span role="img" aria-label={c.aria} className={`pcard pcard--mini ${tone(id)}`} style={{ marginLeft: first ? 0 : -12 }}>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 18, gap: 1 }}>
        <span className="pcard__rank" style={{ fontSize: 14 }}>{c.label}</span>
        <span aria-hidden="true" style={{ fontSize: 11, lineHeight: 1 }}>{c.symbol}</span>
      </span>
      <span aria-hidden="true" style={{ alignSelf: 'flex-end', fontSize: 16, lineHeight: 1 }}>{c.symbol}</span>
    </span>
  );
}

export function MiniRow({ ids }: { ids: CardId[] }) {
  return <div style={{ display: 'flex' }}>{ids.map((id, i) => <MiniCard key={id} id={id} first={i === 0} />)}</div>;
}

/** Carte de la main, en éventail. */
export function HandCard(props: { id: CardId; selected: boolean; fresh: boolean; disabled: boolean; onPick: () => void; onDouble?: () => void; style: CSSProperties }) {
  const c = card(props.id);
  return (
    <button type="button" aria-label={c.aria + (props.fresh ? ', nouvelle carte' : '')} aria-pressed={props.selected} disabled={props.disabled}
      onClick={props.onPick} onDoubleClick={props.onDouble}
      className={`pcard pcard--hand ${tone(props.id)}${props.fresh ? ' is-fresh' : ''}`} style={props.style}>
      <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        <span className="pcard__rank">{c.label}</span>
        <span aria-hidden="true" className="pcard__pip">{c.symbol}</span>
      </span>
      <span aria-hidden="true" className="pcard__big">{c.symbol}</span>
    </button>
  );
}

/** Carte du haut de la défausse. */
export function PileCard({ id, label, disabled, live, onClick }: { id: CardId; label: string; disabled: boolean; live: boolean; onClick: () => void }) {
  const c = card(id);
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={`pcard pcard--pile ${tone(id)}${live ? ' is-live' : ''}`}>
      <span className="pcard__rank" style={{ fontSize: 18 }}>{c.label}</span>
      <span aria-hidden="true" style={{ alignSelf: 'center', fontSize: 30, lineHeight: 1 }}>{c.symbol}</span>
      <span aria-hidden="true" style={{ height: 12 }} />
    </button>
  );
}

/** Dos de cartes d'un adversaire. */
export function Backs({ count, w, hgt, overlap }: { count: number; w: number; hgt: number; overlap: number }): ReactNode {
  return (
    <div aria-hidden="true" className="seat__backs" style={{ display: 'flex', paddingTop: 'var(--space-1)' }}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="back" style={{ width: w, height: hgt, marginLeft: i ? -overlap : 0 }} />
      ))}
    </div>
  );
}
