import { de } from '../../shared/french';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge, Modal, Progress, Switch, TextButton } from '../ds';
import { Deal } from '../components/Deal';
import { FeltPicker } from '../components/FeltPicker';
import { Header, connection } from '../components/Header';
import { Icon } from '../components/icons';
import { InstallSheet } from '../components/InstallSheet';
import { MUST_INSTALL, useInstall } from '../install';
import { barsFollowFelt } from '../notch';
import { Logo } from '../components/Logo';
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
  const [askCode, setAskCode] = useState(false);
  const codeRef = useRef<HTMLInputElement | null>(null);
  const install = useInstall();
  const [sheet, setSheet] = useState(false);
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

  // iPhone et iPad : le pop-up d'installation s'ouvre tout seul sur l'accueil. Pas pour un invité, attendu à une table.
  const guest = !!fromLink && !ownRoom;
  useEffect(() => {
    if (guest || !install.phone || install.phone === 'android') return;
    const t = setTimeout(() => setSheet(true), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest]);
  useEffect(() => { if (askCode) codeRef.current?.focus(); }, [askCode]);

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
  const invited = guest;
  const withCode = askCode || (!invited && (!!net.joinError || !!code.trim()));

  // Dans une salle, l'écran devient la salle : plus de formulaire d'accueil qui pourrait la remplacer.
  if (net.room) return <Lobby net={net}><RoomPanel room={net.room} net={net} /></Lobby>;

  const nameField = (
    <>
      <input ref={nameRef} className="lobby__input" aria-label="Ton prénom" placeholder="Ton prénom" value={name} maxLength={20} autoComplete="given-name"
        autoFocus={!!fromLink && !nameOk} aria-invalid={nameError || undefined} aria-describedby={nameError ? 'name-error' : undefined}
        onChange={(e) => { setNameField(e.target.value); if (e.target.value.trim()) setNameError(false); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && invited) join(); }} />
      {nameError && <p id="name-error" role="alert" className="lobby__error">Entre ton prénom pour commencer</p>}
    </>
  );

  return (
    <Lobby net={net} sheet={sheet && install.phone && <InstallSheet phone={install.phone} onClose={MUST_INSTALL ? undefined : () => setSheet(false)} />}>
      {invited ? (
        <>
          <h1>On t’attend&nbsp;!</h1>
          <p className="lobby__lead">Tu es invité à la salle {fromLink}. Mets ton prénom et installe-toi.</p>
          <div className="lobby__form">
            {nameField}
            {net.joinError && <p role="alert" className="lobby__error">{net.joinError}</p>}
            <button type="button" className="lb lb--main" disabled={joining} onClick={join}>{joining ? 'Connexion…' : 'Rejoindre la table'}</button>
            <button type="button" className="lb lb--text" onClick={() => { setOwnRoom(true); setCode(''); clearJoinError(); history.replaceState(null, '', location.pathname); }}>Aller à l’accueil</button>
          </div>
        </>
      ) : (
        <>
          <h1>La table t’attend</h1>
          <p className="lobby__lead">Le rami à 4, en 7 manches. Entre&nbsp;amis ou contre des bots.</p>
          <div className="lobby__form">
            {nameField}
            <div className="lobby__pair">
              <button type="button" className="lb lb--main" onClick={create}>Créer une salle</button>
              <button type="button" className="lb lb--soft" onClick={solo}>Jouer contre des bots</button>
            </div>
            {withCode ? (
              <>
                <div className="lobby__pair is-code">
                  <input ref={codeRef} className="lobby__input" aria-label="Code de la salle" placeholder="RMI-XXXX" value={code} autoCapitalize="characters" autoComplete="off"
                    aria-invalid={!!net.joinError || undefined} aria-describedby={net.joinError ? 'code-error' : undefined}
                    onChange={(e) => { setCode(e.target.value); setAskCode(true); clearJoinError(); }} onKeyDown={(e) => { if (e.key === 'Enter') join(); }} />
                  <button type="button" className="lb lb--soft" disabled={joining || !code.trim()} onClick={join}>{joining ? 'Connexion…' : 'Rejoindre'}</button>
                </div>
                {net.joinError && <p id="code-error" role="alert" className="lobby__error">{net.joinError}</p>}
              </>
            ) : <button type="button" className="lb lb--text" onClick={() => setAskCode(true)}>J’ai un code de salle</button>}
            {install.phone && (
              <button type="button" className="lb lb--line" onClick={() => { if (!install.prompt()) setSheet(true); }}>
                {install.phone === 'android' ? DOWNLOAD : APPLE}Ajouter à l’écran d’accueil
              </button>
            )}
          </div>
        </>
      )}
    </Lobby>
  );
}

const APPLE = <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.7 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.2.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.2c.9-1.3 1.2-2.5 1.3-2.6-.1 0-2.5-1-2.5-3.8zM14.5 5.8c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.2-.5 2.8-1.3z" /></svg>;
const DOWNLOAD = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>;

/** La table de l'accueil et de la salle d'attente : le jeu distribue autour du panneau. */
function Lobby({ net, sheet, children }: { net: NetState; sheet?: ReactNode; children: ReactNode }) {
  const [news, setNews] = useState(false);
  useEffect(() => barsFollowFelt(), []);
  return (
    <Header net={net} context={net.room ? 'en attente' : ''} menu={({ modals, openRules, openLeave, bugUrl }) => (
      <div className="lobby">
        <Deal />
        <header className="lobby__bar">
          <Logo size={40} />
          <span className="lobby__name">Rami 71</span>
          <div className="lobby__felts"><FeltPicker /></div>
          <button type="button" className="lb lb--text" aria-label="Règles" onClick={openRules}>{Icon.rules}<span>Règles</span></button>
          {net.room && <button type="button" className="lb lb--text" aria-label="Quitter" onClick={openLeave}>{Icon.leave}<span>Quitter</span></button>}
        </header>
        <main className="lobby__main"><div className={`lobby__panel${net.room ? ' is-room' : ''}`}>{children}</div></main>
        <footer className="lobby__foot">
          <button type="button" className="lb lb--text" onClick={() => setNews(true)}>v{VERSION} · Nouveautés</button>
          <a className="lb lb--text" href={bugUrl} target="_blank" rel="noopener">Signaler un bug</a>
        </footer>
        {modals}
        <Modal open={news} onClose={() => setNews(false)} title="Nouveautés"><WhatsNew /></Modal>
        {sheet}
      </div>
    )} />
  );
}

/** Les nouveautés de chaque version, pour les joueurs. */
function WhatsNew() {
  const [all, setAll] = useState(false);
  return (
    <div className="whatsnew">
      <ol className="releases">
        {(all ? RELEASES : RELEASES.slice(0, 1)).map((r) => (
          <li key={r.version} className="release">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 'var(--space-2) var(--space-3)' }}>
              <Badge variant={r.version === VERSION ? 'olive' : 'outline'}>v{r.version}</Badge>
              <h3 className="h4" style={{ margin: 0 }}>{r.title}</h3>
              <span className="xs" style={{ color: 'var(--fg-3)' }}>{r.date}</span>
            </div>
            <ul className="sm release__list">{r.changes.map((c) => <li key={c}>{c}</li>)}</ul>
          </li>
        ))}
      </ol>
      <div><TextButton size="sm" color="ink" aria-expanded={all} onClick={() => setAll((v) => !v)}>{all ? 'Masquer les versions précédentes' : `Toutes les versions (${RELEASES.length})`}</TextButton></div>
    </div>
  );
}

function RoomPanel({ room, net }: { room: RoomView; net: NetState }) {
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
    return () => { document.title = 'Rami 71'; };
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
      notify({ variant: 'sky', title: 'Copie impossible', message: 'Ouvre « Réglages et lien », sélectionne le lien et copie-le.' });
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
    <section className="room" aria-label={`Salle ${room.code}`}>
      <div className="room__head">
        <div>
          <span className="room__label">{isHost ? 'Ta salle' : `Salle ${de(host.name)}`}{connection(net)}</span>
          <h1>{room.code}</h1>
        </div>
        <button type="button" className="lb lb--main" onClick={copyLink}>{canShare ? 'Partager le lien' : 'Copier le lien'}</button>
      </div>

      <ul className="room__seats">
        {room.players.map((p) => (
          <li key={p.id}>
            <span className="room__who"><b>{p.id === room.you ? `${p.name} (toi)` : p.name}</b><small>{p.bot ? 'Bot, prêt' : !p.connected ? presence(p) : p.ready ? 'Prêt' : 'Pas encore prêt'}</small></span>
            {!p.host && isHost && <button type="button" className="room__kick" aria-label={`Retirer ${p.name}`} onClick={() => send({ type: 'removeBot', id: p.id })}>{Icon.close}</button>}
          </li>
        ))}
        {Array.from({ length: free }, (_, i) => (
          <li key={`free${i}`} className="is-free">
            {isHost ? <button type="button" onClick={() => send({ type: 'addBot' })}>+ Ajouter un bot</button> : 'Place libre'}
          </li>
        ))}
      </ul>

      <div className="room__state">
        <p role="status">{blocker}</p>
        <Progress value={ready / MAX_PLAYERS} label="Joueurs prêts" height={6} />
      </div>
      <div className="lobby__pair">
        {isHost && free > 0 && <button type="button" className="lb lb--soft" onClick={fillWithBots}>Compléter avec des bots</button>}
        {waiting && (
          <button type="button" className="lb lb--soft" disabled={nudgeWait > 0} onClick={() => { send({ type: 'nudge', target: waiting.id }); setNudgedAt(Date.now()); setNow(Date.now()); notify({ variant: 'blue', title: `Relance envoyée à ${waiting.name}` }); }}>
            {nudgeWait > 0 ? `Relancer ${waiting.name} (${nudgeWait} s)` : `Relancer ${waiting.name}`}
          </button>
        )}
        {isHost
          ? <button type="button" className="lb lb--main" disabled={!canStart} onClick={() => send({ type: 'start' })}>Lancer la partie</button>
          : me.ready
            ? <button type="button" className="lb lb--line" onClick={() => send({ type: 'ready', ready: false })}>Je ne suis plus prêt</button>
            : <button type="button" className="lb lb--main" onClick={() => send({ type: 'ready', ready: true })}>Je suis prêt</button>}
      </div>

      <p className="room__note">{isHost ? 'Tu es l’hôte : garde cet onglet ouvert pendant la partie, c’est lui qui fait tourner le jeu.' : `${host.name} choisit les réglages et lance la partie. ${room.rules.timer ? 'Chrono : 45 s par tour.' : 'Pas de chrono.'}`}</p>
      <details className="room__more">
        <summary>Réglages et lien</summary>
        {isHost && (
          // Toute la ligne bascule le chrono : une cible confortable au doigt.
          <div className="switch-hit" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) send({ type: 'setRules', rules: { timer: !room.rules.timer } }); }}>
            <Switch label="Chrono : 45 s par tour" description="Au bout du temps, le jeu pioche et défausse pour le joueur." on={room.rules.timer} onChange={(on: boolean) => send({ type: 'setRules', rules: { timer: on } })} />
          </div>
        )}
        <input className="invite-link sm" readOnly value={url} aria-label="Lien d’invitation" onFocus={(e) => e.currentTarget.select()} />
        <p className="room__note">{FIXED_RULES}.</p>
      </details>
    </section>
  );
}
