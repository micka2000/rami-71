import { de } from '../../shared/french';
import { useEffect, useRef, useState } from 'react';
import { Avatar, Badge, FilledButton, OutlinedButton, Progress, Switch, TextButton, TextField, TonalButton } from '../ds';
import { FeltPicker } from '../components/FeltPicker';
import { Header } from '../components/Header';
import { clearJoinError, notify, savedName, send, setName, type NetState } from '../net';
import { presence } from '../format';
import { RELEASES, VERSION } from '../changelog';
import { MAX_PLAYERS, type RoomView } from '../../shared/protocol';

const FIXED_RULES = '7 manches à objectifs · 2 jeux et 4 jokers · 12 puis 14 cartes · 3 achats par manche · sens horaire';
const NUDGE_COOLDOWN_MS = 30_000;

/** Écran 1 · Salon : rejoindre ou créer une salle, puis attendre les joueurs. */
export function Home({ net }: { net: NetState }) {
  const fromLink = new URLSearchParams(location.search).get('salle') ?? '';
  const [code, setCode] = useState(fromLink);
  const [name, setNameField] = useState(savedName());
  const [nameError, setNameError] = useState(false);
  const [ownRoom, setOwnRoom] = useState(false);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const nameOk = name.trim().length > 0;

  // Arrivé par un lien de salle avec un prénom déjà connu : on rejoint directement.
  useEffect(() => {
    if (fromLink && nameOk && net.role === 'idle' && !net.room) send({ type: 'join', code: fromLink });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dans une salle sur téléphone, la salle passe en haut de l'écran.
  useEffect(() => {
    if (net.room) window.scrollTo({ top: 0 });
  }, [!!net.room]);

  /** Sans prénom, on le demande au lieu d'ignorer le clic. */
  function needName(): boolean {
    if (nameOk) {
      if (name.trim() !== savedName()) setName(name.trim());
      return false;
    }
    setNameError(true);
    nameRef.current?.focus();
    return true;
  }
  function join() {
    if (needName()) return;
    if (!code.trim()) return;
    send({ type: 'join', code });
  }
  function create() {
    if (!needName()) send({ type: 'create' });
  }
  function solo() {
    if (!needName()) send({ type: 'solo' });
  }
  const joining = net.role === 'guest' && !net.room;
  const invited = !!fromLink && !ownRoom;
  const onEnter = (e: { key: string }) => { if (e.key === 'Enter') join(); };

  // Dans une salle, l'écran devient la salle : plus de formulaire d'accueil qui pourrait la remplacer.
  if (net.room) {
    return (
      <div className="page">
        <Header net={net} context="en attente" />
        <main className="home-main" style={{ width: '100%', maxWidth: 720, margin: '0 auto', boxSizing: 'border-box', padding: 'var(--space-12) var(--space-8)' }}>
          <RoomPanel room={net.room} />
        </main>
      </div>
    );
  }

  return (
    <div className="page">
      <Header net={net} context="" />
      <main className="home-main" style={{ width: '100%', maxWidth: 1280, margin: '0 auto', boxSizing: 'border-box', padding: 'var(--space-16) var(--space-8)', display: 'flex', flexWrap: 'wrap', gap: 'var(--space-12)', alignItems: 'flex-start' }}>
        <section className="home-hero" style={{ flex: '1 1 440px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', alignItems: 'flex-start' }}>
          <Badge variant="olive">{invited ? `Invitation · salle ${fromLink}` : `Bêta publique · v${VERSION}`}</Badge>
          <h1 className="display" style={{ margin: 0 }}>{invited ? 'On t’attend pour une partie de Rami 71.' : 'Rami 71, à\u00a0plusieurs et en ligne.'}</h1>
          <p className="body" style={{ margin: 0, color: 'var(--fg-2)', maxWidth: 520 }}>{invited
            ? 'Entre ton prénom puis touche Rejoindre. Le code de la salle est déjà rempli.'
            : 'Crée une salle, partage le lien et joue en temps réel à 4. Sept manches, un objectif de suites et de brelans par manche, trois achats pour t’aider.'}</p>
        </section>

        <div className="panel" style={{ flex: '1 1 440px', minWidth: 0, boxSizing: 'border-box', padding: 'var(--space-8)', gap: 'var(--space-6)' }}>
          <h2 className="h3" style={{ margin: 0 }}>{invited ? `Rejoindre la salle ${fromLink}` : 'Jouer'}</h2>
          <TextField label="Ton prénom" helper="C’est ainsi que la table t’appellera" value={name}
            onChange={(v: string) => { setNameField(v); if (v.trim()) setNameError(false); }}
            error={nameError} errorText="Entre ton prénom pour commencer"
            inputProps={{ ref: nameRef, autoComplete: 'given-name', maxLength: 20, autoFocus: !!fromLink && !nameOk, onKeyDown: (e: { key: string }) => { if (e.key === 'Enter' && invited) join(); } }} />

          {invited ? (
            <>
              {net.joinError && <p role="alert" className="sm join-error">{net.joinError}</p>}
              <FilledButton size="lg" trailingIcon={joining ? undefined : 'arrow'} disabled={joining} onClick={join}>{joining ? 'Connexion…' : `Rejoindre la salle ${fromLink}`}</FilledButton>
              <span className="sm" style={{ color: 'var(--fg-3)' }}>
                Pas invité à cette partie ? <TextButton size="sm" color="ink" onClick={() => { setOwnRoom(true); setCode(''); history.replaceState(null, '', location.pathname); }}>Crée ta propre salle</TextButton>
              </span>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <TextField label="Code de la salle" placeholder="RMI-XXXX" value={code} onChange={(v: string) => { setCode(v); clearJoinError(); }}
                    error={!!net.joinError} errorText={net.joinError ?? undefined}
                    inputProps={{ autoCapitalize: 'characters', onKeyDown: onEnter }} />
                </div>
                <div style={{ paddingTop: 6 }}>
                  {code.trim()
                    ? <FilledButton size="lg" trailingIcon={joining ? undefined : 'arrow'} disabled={joining} onClick={join}>{joining ? 'Connexion…' : 'Rejoindre'}</FilledButton>
                    : <OutlinedButton size="lg" disabled>Rejoindre</OutlinedButton>}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
                <div className="rule" />
                <span className="label" style={{ color: 'var(--fg-3)' }}>ou</span>
                <div className="rule" />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'center' }}>
                {code.trim()
                  ? <OutlinedButton size="lg" icon="add" onClick={create}>Créer une salle</OutlinedButton>
                  : <FilledButton size="lg" icon="add" onClick={create}>Créer une salle</FilledButton>}
                <TonalButton size="lg" onClick={solo}>Jouer contre des bots</TonalButton>
              </div>
              <FeltPicker />
              <span className="sm" style={{ color: 'var(--fg-3)' }}>Un ami a déjà créé la salle ? Ouvre son lien ou entre son code : ne crée pas de nouvelle salle.</span>
            </>
          )}
        </div>

        {!invited && <WhatsNew />}
      </main>
    </div>
  );
}

/** Les nouveautés de chaque version, pour les joueurs. */
function WhatsNew() {
  const [all, setAll] = useState(false);
  const shown = all ? RELEASES : RELEASES.slice(0, 1);
  return (
    <section aria-labelledby="whatsnew" className="whatsnew">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-3)' }}>
        <h2 id="whatsnew" className="h3" style={{ margin: 0 }}>Nouveautés</h2>
        <TextButton size="sm" color="ink" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Masquer les versions précédentes' : `Toutes les versions (${RELEASES.length})`}</TextButton>
      </div>
      <ol className="releases">
        {shown.map((r) => (
          <li key={r.version} className="release">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 'var(--space-2) var(--space-3)' }}>
              <Badge variant={r.version === VERSION ? 'olive' : 'outline'}>v{r.version}</Badge>
              <h3 className="h4" style={{ margin: 0 }}>{r.title}</h3>
              <span className="xs" style={{ color: 'var(--fg-3)' }}>{r.date}</span>
            </div>
            <ul className="sm release__list">
              {r.changes.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

function RoomPanel({ room }: { room: RoomView }) {
  const me = room.players.find((p) => p.id === room.you)!;
  const host = room.players.find((p) => p.host)!;
  const isHost = me.host;
  const ready = room.players.filter((p) => p.ready).length;
  const waiting = room.players.find((p) => !p.ready && p.id !== room.you && p.connected && !p.bot);
  const full = room.players.length === MAX_PLAYERS;
  const canStart = isHost && full && ready === MAX_PLAYERS;
  const free = MAX_PLAYERS - room.players.length;
  const url = `${location.origin}${import.meta.env.BASE_URL}?salle=${room.code}`;
  const [nudgedAt, setNudgedAt] = useState(0);
  const [now, setNow] = useState(Date.now());

  // Titre de l'onglet et arrivée des joueurs : visibles depuis WhatsApp ou un autre onglet.
  useEffect(() => {
    document.title = `(${ready}/${MAX_PLAYERS} prêts) Rami 71`;
    return () => { document.title = 'Rami 71 · Bêta'; };
  }, [ready]);
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ids = new Set(room.players.map((p) => p.id));
    if (known.current) {
      const arrived = room.players.find((p) => !known.current!.has(p.id) && !p.bot && p.id !== room.you);
      if (arrived) notify({ variant: 'blue', title: `${arrived.name} a rejoint la salle` });
    }
    known.current = ids;
  }, [room.players, room.you]);
  useEffect(() => {
    if (!nudgedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [nudgedAt]);
  const nudgeWait = Math.max(0, Math.ceil((nudgedAt + NUDGE_COOLDOWN_MS - now) / 1000));

  // Sur téléphone, le menu de partage du système (WhatsApp, SMS…) ; sinon, copie du lien.
  const canShare = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  async function copyLink() {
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
      notify({ variant: 'blue', title: 'Lien copié', message: 'Colle-le dans ta conversation.' });
    } catch {
      notify({ variant: 'sky', title: 'Copie impossible', message: 'Sélectionne le lien affiché dans la salle et copie-le.' });
    }
  }
  function fillWithBots() {
    for (let i = 0; i < free; i++) send({ type: 'addBot' });
  }

  // Ce qui bloque le lancement, ou ce qu'on attend.
  const notReady = room.players.filter((p) => !p.ready);
  let blocker: string;
  if (!full) blocker = isHost ? `Il manque ${free} joueur${free > 1 ? 's' : ''} : partage le lien ou complète avec des bots.` : `Il manque ${free} joueur${free > 1 ? 's' : ''}. ${host.name} complète la table.`;
  else if (notReady.length) blocker = `${notReady.map((p) => (p.id === room.you ? 'toi' : p.name)).join(', ')} : pas encore prêt${notReady.length > 1 ? 's' : ''}.`;
  else blocker = isHost ? 'Tout le monde est prêt : tu peux lancer.' : `Tout le monde est prêt : ${host.name} va lancer la partie.`;
  if (!isHost && me.ready && notReady.length) blocker = `Tu es prêt. ${host.name} lancera la partie quand la table sera prête.`;

  return (
    <section className="panel room-panel" style={{ boxSizing: 'border-box', padding: 'var(--space-8)', gap: 'var(--space-6)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 'var(--space-4)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span className="label" style={{ color: 'var(--fg-3)' }}>{isHost ? 'Ta salle' : `Salle ${de(host.name)}`}</span>
          <h1 className="h2" style={{ margin: 0 }}>{room.code}</h1>
        </div>
        <TonalButton icon="share" onClick={copyLink}>{canShare ? 'Partager le lien' : 'Copier le lien'}</TonalButton>
      </div>
      <input className="invite-link sm" readOnly value={url} aria-label="Lien d’invitation" onFocus={(e) => e.currentTarget.select()} />
      <p className="sm" style={{ margin: 0, color: 'var(--fg-2)' }}>
        {isHost ? 'Tu es l’hôte : garde cet onglet ouvert pendant la partie, c’est lui qui fait tourner le jeu.' : `L’hôte, ${host.name}, choisit les règles et lance la partie.`}
      </p>

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {room.players.map((p) => (
          <li key={p.id} className="seat-row">
            <Avatar name={p.name} size={40} decorative />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span className="h4" style={{ margin: 0, overflowWrap: 'anywhere' }}>{p.id === room.you ? `${p.name} (toi)` : p.name}</span>
              <span className="xs" style={{ color: 'var(--fg-2)' }}>{p.bot ? 'Bot' : p.host ? 'Hôte' : presence(p)}</span>
            </div>
            <Badge variant={p.bot ? 'olive' : p.ready ? 'blue' : 'outline'}>{p.bot ? 'Prêt' : p.ready ? 'Prêt' : 'En attente'}</Badge>
            {!p.host && isHost && <TextButton size="sm" color="ink" icon="close" aria-label={`Retirer ${p.name}`} onClick={() => send({ type: 'removeBot', id: p.id })}>Retirer</TextButton>}
          </li>
        ))}
        {Array.from({ length: free }, (_, i) => (
          <li key={`free${i}`} className="seat-row seat-row--free">
            <span aria-hidden="true" style={{ width: 40, height: 40, flexShrink: 0, borderRadius: '50%', border: '1.5px dashed var(--border-control)', boxSizing: 'border-box' }} />
            <span className="h4" style={{ margin: 0, color: 'var(--fg-3)' }}>Place libre</span>
          </li>
        ))}
      </ul>
      {isHost && free > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <OutlinedButton icon="add" onClick={() => send({ type: 'addBot' })}>Ajouter un bot</OutlinedButton>
          {free > 1 && <TextButton color="ink" onClick={fillWithBots}>Compléter avec des bots</TextButton>}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <span className="label" style={{ color: 'var(--fg-3)' }}>Règles</span>
        <p className="sm" style={{ margin: 0, color: 'var(--fg-2)' }}>{FIXED_RULES}.</p>
        {isHost
          ? (
            // Toute la ligne bascule le chrono : une cible confortable au doigt.
            <div className="switch-hit" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) send({ type: 'setRules', rules: { timer: !room.rules.timer } }); }}>
              <Switch label="Chrono : 45 s par tour" description="Au bout du temps, le jeu pioche et défausse pour le joueur." on={room.rules.timer} onChange={(on: boolean) => send({ type: 'setRules', rules: { timer: on } })} />
            </div>
          )
          : <p className="sm" style={{ margin: 0, color: 'var(--fg-2)' }}>{room.rules.timer ? 'Chrono : 45 s par tour.' : 'Pas de chrono.'}</p>}
      </div>

      <FeltPicker />

      <div className="room-actions">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--space-4)' }}>
          <span className="sm" role="status" style={{ color: 'var(--fg-1)' }}>{blocker}</span>
          <span className="label" style={{ color: 'var(--fg-3)', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{ready}/{MAX_PLAYERS} prêts</span>
        </div>
        <Progress value={ready / MAX_PLAYERS} label="Joueurs prêts" height={6} />
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 'var(--space-3)' }}>
          {waiting && (
            <TextButton color="ink" disabled={nudgeWait > 0} onClick={() => { send({ type: 'nudge', target: waiting.id }); setNudgedAt(Date.now()); setNow(Date.now()); notify({ variant: 'blue', title: `Relance envoyée à ${waiting.name}` }); }}>
              {nudgeWait > 0 ? `Relancer ${waiting.name} (${nudgeWait} s)` : `Relancer ${waiting.name}`}
            </TextButton>
          )}
          {isHost
            ? <FilledButton size="lg" trailingIcon="arrow" disabled={!canStart} onClick={() => send({ type: 'start' })}>Lancer la partie</FilledButton>
            : me.ready
              ? <TextButton color="ink" onClick={() => send({ type: 'ready', ready: false })}>Je ne suis plus prêt</TextButton>
              : <FilledButton size="lg" trailingIcon="arrow" onClick={() => send({ type: 'ready', ready: true })}>Je suis prêt</FilledButton>}
        </div>
      </div>
    </section>
  );
}
