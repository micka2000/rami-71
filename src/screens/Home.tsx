import { useEffect, useState } from 'react';
import { Avatar, Badge, Chip, FilledButton, OutlinedButton, Progress, TextButton, TextField, TonalButton } from '../ds';
import { Header } from '../components/Header';
import { notify, savedName, send, setName, type NetState } from '../net';
import { presence } from '../format';
import { MAX_PLAYERS, type RoomView } from '../../shared/protocol';

const FIXED_RULES = ['7 manches à objectifs', '2 jeux + jokers', '12 puis 14 cartes', '3 achats par manche', 'Sens horaire'];

/** Écran 1 · Salon d'attente : rejoindre ou créer une salle, puis attendre les joueurs. */
export function Home({ net }: { net: NetState }) {
  const fromLink = new URLSearchParams(location.search).get('salle') ?? '';
  const [code, setCode] = useState(fromLink);
  const [name, setNameField] = useState(savedName());
  const nameOk = name.trim().length > 0;

  // Arrivé par un lien de salle avec un prénom déjà connu : on rejoint directement.
  useEffect(() => {
    if (fromLink && nameOk && net.role === 'idle' && !net.room) send({ type: 'join', code: fromLink });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function commitName() {
    if (nameOk && name.trim() !== savedName()) setName(name.trim());
  }
  function join() {
    commitName();
    send({ type: 'join', code });
  }
  const joining = net.role === 'guest' && !net.room;

  // Dans une salle sur téléphone, la salle passe en haut de l'écran.
  useEffect(() => {
    if (net.room && window.matchMedia('(max-width: 720px)').matches) window.scrollTo({ top: 0 });
  }, [!!net.room]);

  function create() {
    commitName();
    send({ type: 'create' });
  }

  return (
    <div className="page">
      <Header net={net} context="Salon d'attente" />
      <main className="home-main" style={{ width: '100%', maxWidth: 1280, margin: '0 auto', boxSizing: 'border-box', padding: 'var(--space-16) var(--space-8)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-12)', alignItems: 'flex-start' }}>
        <section className={`home-intro${net.room ? ' in-room' : ''}`} style={{ flex: '1 1 440px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', alignItems: 'flex-start' }}>
            <Badge variant="olive">{fromLink ? `Invitation · salle ${fromLink}` : 'Bêta publique · v0.1'}</Badge>
            <h1 className="display" style={{ margin: 0 }}>{fromLink ? 'On t’attend pour une partie de Rami 71.' : 'Rami 71, à plusieurs et en ligne.'}</h1>
            <p className="body" style={{ margin: 0, color: 'var(--fg-2)', maxWidth: 520 }}>{fromLink
              ? 'Entre ton prénom puis touche Rejoindre. Le code de la salle est déjà rempli.'
              : 'Crée une salle, partage le code et joue en temps réel à 4. Sept manches, un objectif de suites et de brelans par manche, trois achats pour t’aider.'}</p>
          </div>

          <div className="panel" style={{ padding: 'var(--space-8)', gap: 'var(--space-6)' }}>
            <h2 className="h3" style={{ margin: 0 }}>Rejoindre une partie</h2>
            <TextField label="Ton prénom" placeholder="Comment la table t’appelle" value={name} onChange={setNameField}
              inputProps={{ onBlur: commitName, autoComplete: 'given-name', maxLength: 24, autoFocus: !!fromLink && !nameOk, onKeyDown: (e: { key: string }) => { if (e.key === 'Enter' && code.trim() && nameOk) join(); } }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <TextField label="Code de la salle" placeholder="RMI-XXXX" helper="Reçu par lien ou par message" value={code} onChange={setCode}
                  inputProps={{ autoCapitalize: 'characters', onKeyDown: (e: { key: string }) => { if (e.key === 'Enter' && code.trim() && nameOk) join(); } }} />
              </div>
              <div style={{ paddingTop: 6 }}>
                <FilledButton size="lg" trailingIcon={joining ? undefined : 'arrow'} disabled={!code.trim() || !nameOk || joining} onClick={join}>{joining ? 'Connexion…' : 'Rejoindre'}</FilledButton>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
              <div className="rule" />
              <span className="label" style={{ color: 'var(--fg-3)' }}>ou</span>
              <div className="rule" />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'center' }}>
              <OutlinedButton size="lg" icon="add" disabled={!nameOk} onClick={create}>Créer une salle</OutlinedButton>
              <TextButton size="lg" disabled={!nameOk} onClick={() => { commitName(); send({ type: 'solo' }); }}>Jouer contre des bots</TextButton>
            </div>
            <span className="sm" style={{ color: 'var(--fg-3)' }}>Un ami a déjà créé la salle ? Ouvre son lien ou entre son code plus haut : ne crée pas de nouvelle salle.</span>
          </div>
        </section>

        {net.room && <RoomPanel room={net.room} />}
      </main>
    </div>
  );
}

function RoomPanel({ room }: { room: RoomView }) {
  const me = room.players.find((p) => p.id === room.you)!;
  const host = room.players.find((p) => p.host)!;
  const isHost = me.host;
  const ready = room.players.filter((p) => p.ready).length;
  const waiting = room.players.find((p) => !p.ready && p.id !== room.you && p.connected);
  const canStart = isHost && room.players.length === MAX_PLAYERS && ready === MAX_PLAYERS;
  const free = MAX_PLAYERS - room.players.length;

  // Sur téléphone, le menu de partage du système (WhatsApp, SMS…) ; sinon, copie du lien.
  const canShare = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  async function copyLink() {
    const url = `${location.origin}${import.meta.env.BASE_URL}?salle=${room.code}`;
    if (canShare) {
      try {
        await navigator.share({ title: 'Rami 71', text: `Rejoins ma partie de Rami 71, salle ${room.code} :`, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      notify({ variant: 'blue', title: 'Lien copié', message: url });
    } catch {
      notify({ variant: 'sky', title: 'Copie impossible', message: url });
    }
  }

  return (
    <section className="panel" style={{ flex: '1 1 480px', minWidth: 0, boxSizing: 'border-box', padding: 'var(--space-8)', gap: 'var(--space-6)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 'var(--space-4)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span className="label" style={{ color: 'var(--fg-3)' }}>Ta salle</span>
          <h2 className="h2" style={{ margin: 0 }}>{room.code}</h2>
        </div>
        <TonalButton icon="share" onClick={copyLink}>{canShare ? 'Partager le lien' : 'Copier le lien'}</TonalButton>
      </div>
      <p className="sm" style={{ margin: 0, color: 'var(--fg-2)' }}>
        {isHost ? 'Tu es l’hôte : toi seul peux changer les règles et lancer la partie.' : `L’hôte, ${host.name}, choisit les règles et lance la partie.`}
      </p>

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {room.players.map((p) => (
          <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)', background: 'var(--bg-surface-2)' }}>
            <Avatar name={p.name} size={40} decorative />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span className="h4" style={{ margin: 0 }}>{p.id === room.you ? `${p.name} (toi)` : p.name}</span>
              <span className="xs" style={{ color: 'var(--fg-3)' }}>{p.bot ? 'Joueur automatique' : p.host ? 'Hôte · héberge la salle' : presence(p)}</span>
            </div>
            {p.bot && isHost && <TextButton size="sm" color="ink" icon="close" onClick={() => send({ type: 'removeBot', id: p.id })}>Retirer</TextButton>}
            <Badge variant={p.bot ? 'olive' : p.ready ? 'blue' : 'outline'}>{p.bot ? 'Bot' : p.ready ? 'Prêt' : 'En attente'}</Badge>
          </li>
        ))}
        {Array.from({ length: free }, (_, i) => (
          <li key={`free${i}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-3) var(--space-4)', borderRadius: 'var(--radius-md)', border: '1.5px dashed var(--border-control)' }}>
            <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: '50%', border: '1.5px dashed var(--border-control)', boxSizing: 'border-box' }} />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span className="h4" style={{ margin: 0, color: 'var(--fg-3)' }}>Place libre</span>
              <span className="xs" style={{ color: 'var(--fg-3)' }}>Partage le code {room.code}</span>
            </div>
            {isHost && <TextButton size="sm" icon="add" onClick={() => send({ type: 'addBot' })}>Ajouter un bot</TextButton>}
          </li>
        ))}
      </ul>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <span className="label" style={{ color: 'var(--fg-3)' }}>Règles de la salle</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {FIXED_RULES.map((r) => <Chip key={r} type="filter" label={r} selected onChange={() => {}} />)}
          <Chip type="filter" label="45 s par tour" selected={room.rules.timer}
            onChange={(on: boolean) => isHost ? send({ type: 'setRules', rules: { timer: on } }) : notify({ variant: 'sky', title: 'Seul l’hôte change les règles' })} />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', paddingTop: 'var(--space-4)', borderTop: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-4)' }}>
          <span className="sm" style={{ color: 'var(--fg-2)' }}>{ready} joueur{ready > 1 ? 's' : ''} prêt{ready > 1 ? 's' : ''} sur {MAX_PLAYERS}</span>
          <span className="label" style={{ color: 'var(--fg-3)' }}>{MAX_PLAYERS} joueurs requis</span>
        </div>
        <Progress value={ready / MAX_PLAYERS} label="Joueurs prêts" height={6} />
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 'var(--space-3)', paddingTop: 'var(--space-2)' }}>
          {waiting && <TextButton size="lg" color="ink" onClick={() => { send({ type: 'nudge', target: waiting.id }); notify({ variant: 'blue', title: `Relance envoyée à ${waiting.name}` }); }}>Relancer {waiting.name}</TextButton>}
          {isHost
            ? <FilledButton size="lg" trailingIcon="arrow" disabled={!canStart} onClick={() => send({ type: 'start' })}>Lancer la partie</FilledButton>
            : <FilledButton size="lg" trailingIcon={me.ready ? undefined : 'arrow'} color={me.ready ? 'ink' : 'blue'} onClick={() => send({ type: 'ready', ready: !me.ready })}>{me.ready ? 'Je ne suis plus prêt' : 'Je suis prêt'}</FilledButton>}
        </div>
      </div>
    </section>
  );
}
