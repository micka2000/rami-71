import { Avatar, Badge, TextButton } from '../ds';
import { send, type NetState } from '../net';

const ISSUES_URL = 'https://github.com/micka2000/rami-71/issues/new';

/** En-tête partagé : marque, salle, connexion, joueurs, actions. */
export function Header({ net, context }: { net: NetState; context: string }) {
  const room = net.room;
  let conn = null;
  if (net.status === 'connecting') conn = <Badge variant="outline">Connexion…</Badge>;
  else if (net.status === 'closed') conn = <Badge variant="outline">Hôte injoignable, reconnexion…</Badge>;
  else if (net.role === 'host') conn = <Badge variant="live">Tu héberges la salle</Badge>;
  else if (net.role === 'guest') conn = <Badge variant="live">{net.latency !== null ? `Connecté · ${net.latency} ms` : 'Connecté'}</Badge>;

  const bugUrl = `${ISSUES_URL}?title=${encodeURIComponent('Bug : ')}&body=${encodeURIComponent(
    `Ce qui s’est passé :\n\nCe que j’attendais :\n\n---\n${context}${room ? ` · salle ${room.code}` : ''} · ${navigator.userAgent}`,
  )}`;

  return (
    <header style={{ width: '100%', minHeight: 72, boxSizing: 'border-box', padding: 'var(--space-3) var(--space-8)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4) var(--space-6)', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)', color: 'var(--fg-1)', fontFamily: 'var(--font-body)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span aria-hidden="true" style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--color-blue)', color: 'var(--color-white)', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, letterSpacing: '-0.03em' }}>71</span>
        <span className="h4" style={{ margin: 0 }}>Rami 71</span>
        <Badge variant="olive">Bêta</Badge>
      </div>
      <span className="label" style={{ color: 'var(--fg-3)' }}>{room ? `Salle ${room.code} · ${context}` : context}</span>
      <div style={{ flex: '1 1 0', minWidth: 0 }} />
      {conn}
      {room && (
        <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
          {room.players.map((p) => <Avatar key={p.id} name={p.name} size={32} />)}
        </div>
      )}
      <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
        <TextButton size="sm" color="ink" href={bugUrl} target="_blank" rel="noopener">Signaler un bug</TextButton>
        {room && <TextButton size="sm" color="ink" icon="close" onClick={() => send({ type: 'leave' })}>Quitter</TextButton>}
      </div>
    </header>
  );
}
