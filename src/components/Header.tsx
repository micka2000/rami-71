import { useState, type ReactNode } from 'react';
import { Avatar, Badge, FilledButton, Modal, TextButton } from '../ds';
import { send, type NetState } from '../net';
import { useFullscreen } from '../fullscreen';
import { FullscreenIcon, Icon, Tool } from './icons';
import logo from '../logo.svg';
import { ROUNDS } from '../../shared/cards';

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
export function Header({ net, context, alert = null, bare = false, extra = null }: { net: NetState; /** Bouton ajouté devant les autres (gestes). */ extra?: ReactNode; context: string; alert?: string | null; /** Seulement les boutons, pour le menu du téléphone couché. */ bare?: boolean }) {
  const fs = useFullscreen();
  const room = net.room;
  const [confirm, setConfirm] = useState(false);
  const [rules, setRules] = useState(false);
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

      <Modal open={rules} onClose={() => setRules(false)} title="Règles du Rami 71"
        footer={<FilledButton onClick={() => setRules(false)}>J’ai compris</FilledButton>}>
        {alert && <p className="label rules-alert" role="status">{alert} : ferme les règles pour jouer.</p>}
        <ul className="rules sm">
          <li>7 manches, chacune avec un objectif à poser : {ROUNDS.map((r) => r.goal).join(' ; ')}.</li>
          <li><strong>Suite</strong> : 4 cartes ou plus qui se suivent, même couleur. <strong>Brelan</strong> : 3 ou 4 cartes de même valeur, couleurs différentes.</li>
          <li>Au début de chaque manche, aucune carte n’est retournée : le premier joueur pioche dans le paquet, et sa défausse est la première carte visible.</li>
          <li>À ton tour : pioche dans le paquet ou prends la défausse, pose si tu peux, puis défausse une carte.</li>
          <li>Un joker au plus par combinaison. Pour chaque type de l’objectif, une combinaison reste sans joker jusqu’à la fin de la manche : personne ne peut y ajouter de joker. Un joker ne se défausse pas.</li>
          <li><strong>Déplacer un joker</strong> : objectif posé, à ton tour, une vraie carte de ta main peut prendre la place d’un joker de la table. Le joker ne vient jamais dans ta main : il va aussitôt dans une autre combinaison sans joker, du même type (brelan vers brelan, suite vers suite). Si aucune ne peut le recevoir, il ne bouge pas. Un joker ne sort d’une suite que si elle est complète de l’as à l’as (14 cartes).</li>
          <li><strong>Joker dans une suite</strong> : il garde sa place. Si une carte la prend au milieu, tu choisis le bout où il va. À un bout, il continue dans le même sens jusqu’à l’as, puis passe à l’autre bout.</li>
          <li><strong>Paquet vide</strong> : la défausse est remélangée une fois. S’il se vide de nouveau, la table vote pour arrêter la manche ou continuer ; à égalité, on arrête. Si plus personne ne peut finir, la manche s’arrête toute seule et chacun compte ses points.</li>
          <li><strong>Acheter</strong> : hors de ton tour, touche « Je veux acheter ». Un chrono de 12 s laisse les autres se joindre. Le joueur dont c’est le tour reste prioritaire : s’il prend la carte, l’achat est annulé. Sinon la carte va au plus proche dans l’ordre du tour, pas au plus rapide, et l’acheteur prend aussi une carte cachée du paquet. 3 achats par manche, et plus aucun une fois ton objectif posé.</li>
          <li>Objectif posé, tu peux compléter toutes les combinaisons de la table. Vider ta main termine la manche.</li>
          <li>Points restants en main : as et figures 10, joker 50, les autres à leur valeur. Le total le plus bas gagne.</li>
          <li><strong>Confidentialité</strong> : en ligne, les navigateurs se connectent directement entre eux quand c’est possible ; comme dans tout jeu en pair-à-pair, les joueurs d’une salle peuvent alors voir l’adresse IP des autres. Le service de mise en relation (PeerJS) la voit aussi, et le relais (Metered) quand il sert. Aucun compte, aucune donnée de partie conservée en dehors des navigateurs.</li>
        </ul>
      </Modal>
    </>
  );

  if (bare) {
    return (
      <>
        {fs.kind && <Tool icon={<FullscreenIcon on={fs.on} />} text={fs.on ? 'Réduire' : 'Plein écran'} label={fs.label} onClick={fs.toggle} />}
        <Tool icon={Icon.rules} text="Règles" onClick={() => setRules(true)} />
        <Tool icon={Icon.bug} text="Bug" label="Signaler un bug" href={bugUrl} />
        <Tool icon={Icon.leave} text="Quitter" tone="leave" onClick={() => setConfirm(true)} />
        {modals}
      </>
    );
  }
  // Les fenêtres restent hors de l'en-tête : son z-index les coincerait sous la main et la barre d'action.
  return (
    <>
    <header className={`app-header${room ? ' is-room' : ''}`} style={{ width: '100%', minHeight: 72, boxSizing: 'border-box', padding: 'var(--space-3) var(--space-8)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4) var(--space-6)', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', color: 'var(--fg-1)', fontFamily: 'var(--font-body)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <img src={logo} alt="" width={40} height={40} style={{ display: 'block' }} />
        <span className="h4 app-header__name" style={{ margin: 0 }}>Rami 71</span>
        <Badge variant="olive">Bêta</Badge>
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
