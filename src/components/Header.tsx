import { useState, type ReactNode } from 'react';
import { Avatar, Badge, FilledButton, Modal, TextButton } from '../ds';
import { send, type NetState } from '../net';
import { useFullscreen } from '../fullscreen';
import { FullscreenIcon, Icon, Tool } from './icons';
import { Logo } from './Logo';
import { Rules } from './Rules';

const ISSUES_URL = 'https://github.com/micka2000/rami-71/issues/new';

/** L'état de la connexion, en une pastille. */
export function connection(net: NetState) {
  let conn = null;
  if (net.status === 'connecting') conn = <Badge variant="outline">Connexion…</Badge>;
  else if (net.status === 'closed') conn = <Badge variant="outline">Hôte injoignable, reconnexion…</Badge>;
  else if (net.role === 'host') conn = <span className="hide-sm"><Badge variant="blue">Tu héberges la salle</Badge></span>;
  else if (net.role === 'guest') conn = net.latency !== null && net.latency > 400 ? <Badge variant="live">Connexion lente</Badge> : <span className="hide-sm"><Badge variant="live">Connecté</Badge></span>;
  return conn;
}

/** En-tête partagé : marque, salle, connexion, joueurs, actions. */
export function Header({ net, context, alert = null, menu, extra = null }: { net: NetState; /** Bouton ajouté devant les autres (gestes). */ extra?: ReactNode; context: string; alert?: string | null; /** Téléphone couché et accueil : pas d'en-tête, l'écran place lui-même ses actions. */ menu?: (parts: { tools: ReactNode; leave: ReactNode; modals: ReactNode; openRules: () => void; openLeave: () => void; bugUrl: string }) => JSX.Element }) {
  const fs = useFullscreen();
  const room = net.room;
  const [confirm, setConfirm] = useState(false);
  const [rules, setRules] = useState(false);
  const [rulesTab, setRulesTab] = useState(0);
  const host = net.role === 'host';
  const inGame = room?.status === 'game';

  const conn = connection(net);

  const bugUrl = `${ISSUES_URL}?title=${encodeURIComponent('Bug : ')}&body=${encodeURIComponent(
    `Ce qui s’est passé :\n\nCe que j’attendais :\n\n---\n${context}${room ? ` · salle ${room.code}` : ''} · ${navigator.userAgent}`,
  )}`;

  function leave() {
    setConfirm(false);
    send({ type: 'leave' });
  }

  const modals = (
    <>
      <Modal open={confirm} onClose={() => setConfirm(false)} title={host ? 'Fermer la salle ?' : 'Quitter la salle ?'}
        footer={<>
          <TextButton color="ink" onClick={leave}>{host ? 'Fermer la salle' : 'Quitter'}</TextButton>
          <FilledButton onClick={() => setConfirm(false)}>Rester</FilledButton>
        </>}>
        <p className="md" style={{ margin: 0 }}>
          {host
            ? `Tu héberges la salle ${room?.code ?? ''} : si tu pars, ${inGame ? 'la partie s’arrête' : 'la salle se ferme'} pour tout le monde.`
            : inGame ? 'Tu quittes la partie en cours. Ta place reste vide jusqu’à la fin.' : `Tu quittes la salle ${room?.code ?? ''}.`}
        </p>
      </Modal>

      <Modal open={rules} onClose={() => setRules(false)} title="Règles du Rami 71">
        <Rules tab={rulesTab} onTab={setRulesTab} round={inGame && room?.game?.status === 'playing' ? room.game.roundIdx : null} alert={alert} />
      </Modal>
    </>
  );

  if (menu) {
    return menu({
      tools: <>
        {fs.kind && <Tool icon={<FullscreenIcon on={fs.on} />} text={fs.on ? 'Réduire' : 'Plein écran'} label={fs.label} onClick={fs.toggle} />}
        <Tool icon={Icon.rules} text="Règles" onClick={() => setRules(true)} />
        <Tool icon={Icon.bug} text="Signaler un bug" href={bugUrl} />
      </>,
      leave: <button type="button" className="flat-menu__leave" onClick={() => setConfirm(true)}>{Icon.leave}Quitter</button>,
      modals,
      openRules: () => setRules(true),
      openLeave: () => setConfirm(true),
      bugUrl,
    });
  }
  // Les fenêtres restent hors de l'en-tête : son z-index les coincerait sous la main et la barre d'action.
  return (
    <>
    <header className={`app-header${room ? ' is-room' : ''}`} style={{ width: '100%', minHeight: 72, boxSizing: 'border-box', padding: 'var(--space-3) var(--space-8)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4) var(--space-6)', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', color: 'var(--fg-1)', fontFamily: 'var(--font-body)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <Logo size={40} />
        <span className="h4 app-header__name" style={{ margin: 0 }}>Rami 71</span>
      </div>
      {(room || context) && <span className="label app-header__where" style={{ color: 'var(--fg-3)' }}>{room ? `Salle ${room.code}${context ? ` · ${context}` : ''}` : context}</span>}
      <div style={{ flex: '1 1 0', minWidth: 0 }} />
      {conn}
      {room && !inGame && (
        <div className="hdr-avatars" style={{ display: 'flex', gap: 'var(--space-1)' }}>
          {room.players.map((p) => <Avatar key={p.id} name={p.name} size={32} />)}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-1)' }}>
        {extra}
        {fs.kind && <TextButton size="sm" color="ink" icon={<FullscreenIcon on={fs.on} />} aria-label={fs.label} title={fs.label} onClick={fs.toggle}><span className="hide-sm">{fs.label}</span></TextButton>}
        <TextButton size="sm" color="ink" onClick={() => setRules(true)}>Règles</TextButton>
        <span className={inGame ? 'hide-sm' : undefined}><TextButton size="sm" color="ink" href={bugUrl} target="_blank" rel="noopener">Signaler un bug</TextButton></span>
        {room && <TextButton size="sm" color="ink" icon="close" onClick={() => setConfirm(true)} aria-label="Quitter"><span className={inGame ? 'hide-sm' : undefined}>Quitter</span></TextButton>}
      </div>
    </header>
    {modals}
    </>
  );
}
