import { memo, type CSSProperties, type KeyboardEventHandler, type PointerEventHandler, type ReactNode } from 'react';
import { card, type CardId } from '../../shared/cards';
import { CardArt, Pip } from './CardArt';

function tone(id: CardId) {
  const c = card(id);
  return c.joker ? 'pcard--joker' : c.red ? 'pcard--red' : '';
}

/** Rang et couleur dans le coin : la seule partie visible quand les cartes se chevauchent. */
function Corner({ id }: { id: CardId }) {
  const c = card(id);
  if (c.joker) return <span className="pcard__corner pcard__joker" aria-hidden="true">{[...'JOKER'].map((l) => <span key={l}>{l}</span>)}</span>;
  return <span className="pcard__corner"><span className="pcard__rank">{c.label}</span><Pip symbol={c.symbol} className="pcard__pip" /></span>;
}

/** Petite carte : combinaisons posées, emplacements d'objectif. */
export const MiniCard = memo(function MiniCard({ id, first }: { id: CardId; first: boolean }) {
  const c = card(id);
  return (
    <span role="img" data-card={id} aria-label={c.aria} className={`pcard pcard--mini${first ? '' : ' is-next'} ${tone(id)}`}>
      <span className="pcard__corner">
        <span className="pcard__rank">{c.label}</span>
        <Pip symbol={c.symbol} className="pcard__pip" />
      </span>
      <Pip symbol={c.symbol} className="pcard__foot" />
    </span>
  );
});

export function MiniRow({ ids }: { ids: CardId[] }) {
  return <div style={{ display: 'flex' }}>{ids.map((id, i) => <MiniCard key={id} id={id} first={i === 0} />)}</div>;
}

/** Carte de la main, en éventail. */
export function HandCard(props: { id: CardId; selected: boolean; fresh: boolean; disabled: boolean; onPick: () => void; onDouble?: () => void; held?: boolean; onPointerDown?: PointerEventHandler<HTMLElement>; onKeyDown?: KeyboardEventHandler<HTMLElement>; style: CSSProperties }) {
  const c = card(props.id);
  return (
    <button type="button" aria-label={c.aria + (props.fresh ? ', nouvelle carte' : '')} aria-pressed={props.selected} disabled={props.disabled}
      data-card={props.id} onClick={props.onPick} onDoubleClick={props.onDouble} onPointerDown={props.onPointerDown} onKeyDown={props.onKeyDown}
      className={`pcard pcard--hand ${tone(props.id)}${props.fresh ? ' is-fresh' : ''}${props.held ? ' is-held' : ''}`} style={props.style}>
      <Corner id={props.id} />
      <CardArt joker={c.joker} label={c.label} symbol={c.symbol} />
    </button>
  );
}

/** Carte dessinée seule, sans bouton : fond de l'accueil et animation d'installation. */
export const CardFace = memo(function CardFace({ id }: { id: CardId }) {
  const c = card(id);
  return <span className={`pcard pcard--pile ${tone(id)}`}><Corner id={id} /><CardArt joker={c.joker} label={c.label} symbol={c.symbol} /></span>;
});

/** Carte du haut de la défausse. */
export function PileCard({ id, label, disabled, live, onClick }: { id: CardId; label: string; disabled: boolean; live: boolean; onClick: () => void }) {
  const c = card(id);
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={`pcard pcard--pile ${tone(id)}${live ? ' is-live' : ''}`}>
      <Corner id={id} />
      <CardArt joker={c.joker} label={c.label} symbol={c.symbol} />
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
