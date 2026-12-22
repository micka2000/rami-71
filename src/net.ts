// Connexion entre joueurs, sans serveur à nous :
// - l'hôte (celui qui crée la salle) fait tourner la salle (shared/lobby.ts) dans son navigateur ;
// - les autres s'y connectent en pair-à-pair (WebRTC via PeerJS ; le service public PeerJS sert
//   seulement à se trouver, les coups passent directement entre navigateurs).
import { useSyncExternalStore } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import { Lobby, type Client } from '../shared/lobby';
import { GESTURES, type ClientMsg, type Gesture, type RoomView, type ServerMsg } from '../shared/protocol';
import { clockSync } from '../shared/clock';
import { play } from './sound';
import { endRoundNow, FREE_RESHUFFLES, type Game } from '../shared/game';
import { loadHostKey, newHostKey, newNonce, verifyHost, type HostKey } from '../shared/hostauth';

export interface Notice {
  id: number;
  variant: 'blue' | 'sky' | 'olive' | 'ink';
  title: string;
  message?: string;
}

export type Role = 'idle' | 'host' | 'guest';

export interface NetState {
  role: Role;
  status: 'connecting' | 'open' | 'closed';
  you: string | null;
  room: RoomView | null;
  synced: boolean;
  latency: number | null;
  notice: Notice | null;
  /** Dernière erreur pour rejoindre une salle, affichée sous le champ du code. */
  joinError: string | null;
  /** Geste en cours de chaque joueur, affiché quelques secondes. */
  gestures: Record<string, { id: number; kind: Gesture }>;
}

const SECRET_KEY = 'rami71.secret';
const NAME_KEY = 'rami71.name';
const ROLE_KEY = 'rami71.role';
const SNAPSHOT_KEY = 'rami71.snapshot';
const PEER_PREFIX = 'rami71-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// Serveur relais (TURN), fourni au build : indispensable quand un joueur est sur réseau mobile.
const TURN_URLS = (import.meta.env.VITE_TURN_URLS ?? '').split(',').map((u: string) => u.trim()).filter(Boolean);
const ICE_SERVERS: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
if (TURN_URLS.length) ICE_SERVERS.push({ urls: TURN_URLS, username: import.meta.env.VITE_TURN_USERNAME, credential: import.meta.env.VITE_TURN_CREDENTIAL });
// Connexion directe d'abord ; le relais ne sert que si le réseau la bloque. Son quota gratuit est
// de 500 Mo par mois : tout faire passer par lui l'épuiserait en quelques dizaines de parties.
const PEER_OPTIONS = {
  debug: 0 as const,
  config: { iceServers: ICE_SERVERS },
};

function secret(): string {
  // Par onglet : plusieurs onglets = plusieurs joueurs ; un rechargement garde la place.
  let s = sessionStorage.getItem(SECRET_KEY);
  if (!s) {
    s = crypto.randomUUID();
    sessionStorage.setItem(SECRET_KEY, s);
  }
  return s;
}

export function savedName(): string {
  return localStorage.getItem(NAME_KEY) ?? '';
}

function newCode(): string {
  return 'RMI-' + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/^(RMI)?-?/, 'RMI-');
}

// ── État partagé avec React ──

let state: NetState = { role: 'idle', status: 'open', you: null, room: null, synced: true, latency: null, notice: null, joinError: null, gestures: {} };
const listeners = new Set<() => void>();
let noticeSeq = 0;

function set(patch: Partial<NetState>) {
  // On quitte une salle (départ ou salle fermée) : le lien d'invitation ne doit plus nous y renvoyer.
  if (patch.room === null && state.room && location.search.includes('salle=')) history.replaceState(null, '', location.pathname);
  state = { ...state, ...patch };
  for (const l of listeners) l();
}

export function clearJoinError() {
  if (state.joinError) set({ joinError: null });
}

export function notify(n: Omit<Notice, 'id'>) {
  set({ notice: { ...n, id: ++noticeSeq } });
}

export function clearNotice(id: number) {
  if (state.notice?.id === id) set({ notice: null });
}

// ── Gestes ──

const GESTURES_KEY = 'rami71-gestes';
/** Gestes des autres affichés et joués, sauf si le joueur les a coupés. */
export const gesturesOn = () => localStorage.getItem(GESTURES_KEY) !== 'off';
export function setGesturesOn(on: boolean) {
  localStorage.setItem(GESTURES_KEY, on ? 'on' : 'off');
}
const GESTURE_MS = 2600;
let gestureSeq = 0;
function showGesture(from: string, kind: Gesture) {
  if (!GESTURES.includes(kind) || (from !== state.you && !gesturesOn())) return;
  const id = ++gestureSeq;
  set({ gestures: { ...state.gestures, [from]: { id, kind } } });
  play(kind);
  setTimeout(() => {
    if (state.gestures[from]?.id !== id) return;
    const { [from]: _done, ...rest } = state.gestures;
    set({ gestures: rest });
  }, GESTURE_MS);
}

/** Messages de la salle, qu'ils viennent du lobby local (hôte) ou de l'hôte distant (invité). */
function receive(msg: ServerMsg) {
  switch (msg.type) {
    case 'welcome':
      set({ you: msg.you });
      break;
    case 'room':
      // Salle fermée ou quittée : seulement si on y était (le premier « hello » renvoie aussi null).
      if (!msg.room && state.room && state.role !== 'idle') return teardown();
      set({ room: msg.room && state.role === 'guest' ? toMyClock(msg.room, Date.now()) : msg.room, synced: true });
      break;
    case 'chat':
      // La partie n'a pas changé : on garde le même objet, la table ne se recalcule pas.
      if (state.room) set({ room: { ...state.room, chat: msg.chat } });
      break;
    case 'error':
      // Refus d'entrer dans une salle (complète, déjà commencée) : affiché sous le champ du code.
      if (state.role === 'guest' && !state.room) set({ joinError: msg.message });
      else { play('invalid'); notify({ variant: 'sky', title: msg.message }); }
      break;
    case 'nudged':
      notify({ variant: 'olive', title: `${msg.from} te relance`, message: `${msg.from} attend que tu sois prêt pour lancer la partie.` });
      break;
    case 'gesture':
      showGesture(msg.from, msg.kind);
      break;
    case 'pong':
      set({ latency: Math.round(performance.now() - msg.t) });
      break;
  }
}

// Erreurs du service de mise en relation (PeerJS), souvent passagères sur mobile.
const SIGNAL_ERRORS: string[] = ['network', 'server-error', 'socket-error', 'socket-closed'];
const SIGNAL_RETRIES = 4;
// Clé de reconnexion de l'hôte : le service reconnaît la même salle au retour, sans attendre qu'il libère le code.
const TOKEN_KEY = 'rami71.hostToken';
function hostToken(): string {
  let t = sessionStorage.getItem(TOKEN_KEY);
  if (!t) {
    t = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36)).join('').slice(0, 16);
    sessionStorage.setItem(TOKEN_KEY, t);
  }
  return t;
}
/** Combien de temps les invités attendent le retour de l'hôte (partie en pause) : 15 minutes. */
const HOST_WAIT_RETRIES = 225;
const RESTORE_RETRIES = 60;

// Clé de signature de l'hôte, gardée dans l'onglet pour survivre à un rechargement.
const HOST_KEY = 'rami71.hostKey';
let hostKey: Promise<HostKey> | null = null;
function getHostKey(): Promise<HostKey> {
  if (!hostKey) {
    const saved = sessionStorage.getItem(HOST_KEY);
    hostKey = (saved ? loadHostKey(saved).catch(() => newHostKey()) : newHostKey()).then((k) => {
      sessionStorage.setItem(HOST_KEY, k.exported);
      return k;
    });
  }
  return hostKey;
}
/** Clé publique de l'hôte retenue par l'invité au premier contact, par salle. */
const pinKey = (code: string) => `rami71.hostPin.${code}`;

/** Liaison coupée sans au revoir (téléphone éteint, réseau perdu, onglet fermé) : PeerJS ne le signale pas. */
function onFailed(c: DataConnection, run: () => void) {
  const pc = c.peerConnection;
  pc?.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') run(); });
}

// ── Hôte ──

let peer: Peer | null = null;
let lobby: Lobby | null = null;
let timers: number[] = [];
const guests = new Set<DataConnection>();
const local: Client = { send: receive };

function saveSnapshot() {
  if (lobby) sessionStorage.setItem(SNAPSHOT_KEY, lobby.snapshot());
}

function openLobby(code: string, first: ClientMsg, restore: { snapshot: string } | undefined, solo: boolean) {
  lobby = new Lobby({ codeGen: () => code, owner: local });
  if (restore) lobby.restore(restore.snapshot);
  lobby.handle(local, { type: 'hello', secret: secret(), name: savedName() });
  if (!restore) lobby.handle(local, first);
  sessionStorage.setItem(ROLE_KEY, JSON.stringify({ role: 'host', code, solo }));
  set({ status: 'open' });
  saveSnapshot();
  timers.push(window.setInterval(() => lobby?.tick(), 1000), window.setInterval(saveSnapshot, 2000));
}

function startHost(first: ClientMsg, restore?: { code: string; snapshot: string; solo?: boolean }, attempt = 0) {
  teardown(false);
  const code = restore?.code ?? newCode();
  // Reprise : on garde la salle affichée pendant la reconnexion.
  set(restore ? { role: 'host', status: 'connecting', latency: null, joinError: null } : { role: 'host', status: 'connecting', room: null, latency: null, joinError: null });
  // Partie solo contre les bots : tout reste dans cet onglet, sans service de mise en relation.
  if (first.type === 'solo' || restore?.solo) return openLobby(code, first, restore, true);
  const p = new Peer(PEER_PREFIX + code, { ...PEER_OPTIONS, token: hostToken() });
  peer = p;
  void getHostKey();

  // Liaison au service perdue alors que la salle existe (iPhone qui passe sur WhatsApp) :
  // on se reconnecte avec le même code, sans jamais créer une autre salle.
  // Un seul essai à la fois, de plus en plus espacé : insister prolonge le refus du service.
  let tries = 0;
  let retry: number | undefined;
  const recover = () => {
    if (retry !== undefined) return;
    retry = window.setTimeout(() => {
      retry = undefined;
      if (peer !== p) return;
      if (!p.destroyed && p.disconnected) return void p.reconnect();
      if (p.destroyed && lobby) startHost(first, { code, snapshot: lobby.snapshot() }, 0);
    }, Math.min(2000 * 2 ** tries++, 30000));
  };
  p.on('open', () => {
    if (peer !== p) return;
    // Simple retour du service : la salle est déjà ouverte, on n'y touche surtout pas.
    if (lobby) { tries = 0; return; }
    openLobby(code, first, restore, false);
  });
  p.on('connection', (c) => {
    const client: Client = { send: (m) => { if (c.open) c.send(m); } };
    guests.add(c);
    let signed = false;
    c.on('data', (d) => {
      // Défi d'authentification : on prouve à l'invité qu'on est bien l'hôte de cette salle.
      if (d && typeof d === 'object' && (d as { type?: unknown }).type === 'auth') {
        const raw = (d as { nonce?: unknown }).nonce;
        const nonce = typeof raw === 'string' ? raw.slice(0, 64) : '';
        // Une signature par connexion : signer coûte du calcul à l'hôte.
        if (!nonce || signed) return;
        signed = true;
        void getHostKey().then(async (k) => {
          const sig = await k.sign(code, c.peer, nonce);
          if (c.open) c.send({ type: 'authProof', pub: k.pub, sig } satisfies ServerMsg);
        });
        return;
      }
      lobby?.handle(client, d);
    });
    const gone = () => { guests.delete(c); lobby?.disconnect(client); };
    onFailed(c, () => { gone(); c.close(); });
    c.on('close', gone);
    c.on('error', (e) => {
      // Envoi refusé, mais la liaison est bonne : l'invité garde sa place.
      if (e.type === 'message-too-big') return console.warn('Rami 71 · envoi trop lourd');
      gone();
    });
  });
  p.on('disconnected', () => { if (peer === p && !p.destroyed && lobby) recover(); });
  p.on('error', (e) => {
    if (peer !== p) return;
    if (e.type === 'unavailable-id') {
      // Notre ancienne connexion n'est pas encore libérée par le service (jusqu'à environ une minute).
      if (lobby) return void recover();
      if (restore) {
        if (attempt < RESTORE_RETRIES) return void setTimeout(() => { if (peer === p) startHost(first, restore, attempt + 1); }, 2000);
        notify({ variant: 'ink', title: 'Impossible de reprendre la salle', message: 'Le service de mise en relation ne l’a pas libérée. Crée une nouvelle salle.' });
        return teardown();
      }
      // Nouvelle salle : ce code existe déjà ailleurs, on en tire un autre.
      return startHost(first, undefined, attempt + 1);
    }
    if (SIGNAL_ERRORS.includes(e.type)) {
      // Déjà hôte : la partie continue, on se reconnecte au service sans bruit (iPhone qui change d'appli, réseau mobile).
      if (lobby) return void recover();
      // Pas encore ouverte : on réessaie avant d'abandonner (plus longtemps pour reprendre une salle existante).
      if (attempt < (restore ? RESTORE_RETRIES : SIGNAL_RETRIES)) return void setTimeout(() => { if (peer === p) startHost(first, restore, attempt + 1); }, Math.min(1000 * 2 ** attempt, 5000));
      notify({ variant: 'ink', title: 'Service de mise en relation injoignable', message: 'Vérifie ta connexion, puis réessaie. Tu peux aussi jouer seul contre des bots, sans réseau.' });
      teardown();
    } else if (e.type === 'browser-incompatible') {
      notify({ variant: 'ink', title: 'Navigateur incompatible', message: 'Le jeu en ligne demande un navigateur récent (WebRTC).' });
      teardown();
    }
  });
}

// ── Invité ──

let conn: DataConnection | null = null;
let toMyClock = clockSync();
let everConnected = false;
let lostRetries = 0;
let signalFails = 0;
let pingTimer: number | undefined;

function startGuest(code: string, isRetry = false) {
  teardown(false);
  toMyClock = clockSync();
  if (!isRetry) set({ joinError: null });
  if (!isRetry) {
    everConnected = false;
    lostRetries = 0;
    signalFails = 0;
  }
  set({ role: 'guest', status: 'connecting', latency: null });
  const p = new Peer(PEER_OPTIONS);
  peer = p;
  p.on('open', () => {
    if (peer !== p) return;
    signalFails = 0;
    const c = p.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
    conn = c;
    // Sans réponse, les deux réseaux bloquent sans doute la connexion directe : le dire au lieu d'attendre indéfiniment.
    if (!everConnected) setTimeout(() => {
      if (conn !== c || everConnected || peer !== p) return;
      notify({ variant: 'ink', title: 'Impossible de joindre l’hôte', message: TURN_URLS.length ? 'Le relais de connexion ne répond pas. Réessayez dans un instant, ou tous les deux en Wi-Fi.' : 'Vos deux réseaux bloquent la connexion directe (fréquent en 4G/5G ou au travail). Essayez tous les deux en Wi-Fi.' });
      teardown();
    }, 20000);
    // On ne donne rien (ni clé d'identité, ni prénom) avant que l'hôte ait prouvé qui il est.
    const nonce = newNonce();
    let authed = false;
    let authTimer = 0;
    c.on('open', () => {
      c.send({ type: 'auth', nonce } satisfies ClientMsg);
      authTimer = window.setTimeout(() => {
        if (conn !== c || authed) return;
        notify({ variant: 'sky', title: 'L’hôte n’a pas pu être vérifié', message: 'Il utilise peut-être une ancienne version du jeu : demandez-lui de recharger la page, puis réessaie.' });
        teardown();
      }, 10000);
    });
    c.on('data', (d) => {
      if (authed) return receive(d as ServerMsg);
      const m = d as Partial<Extract<ServerMsg, { type: 'authProof' }>>;
      if (!m || m.type !== 'authProof' || typeof m.pub !== 'string' || typeof m.sig !== 'string') return;
      const pub = m.pub;
      void verifyHost(pub, code, p.id, nonce, m.sig).then((ok) => {
        if (conn !== c || authed) return;
        const pinned = sessionStorage.getItem(pinKey(code));
        if (!ok || (pinned && pinned !== pub)) {
          clearTimeout(authTimer);
          notify({ variant: 'sky', title: 'Connexion refusée', message: 'Ce n’est pas l’hôte de ta salle qui a répondu. Ta place est protégée : réessaie dans un moment avec le lien de l’hôte.' });
          return teardown();
        }
        sessionStorage.setItem(pinKey(code), pub);
        authed = true;
        clearTimeout(authTimer);
        everConnected = true;
        lostRetries = 0;
        sessionStorage.setItem(ROLE_KEY, JSON.stringify({ role: 'guest', code }));
        set({ status: 'open' });
        c.send({ type: 'hello', secret: secret(), name: savedName() } satisfies ClientMsg);
        c.send({ type: 'join', code } satisfies ClientMsg);
        ping();
      });
    });
    c.on('close', () => lost(c, code));
    onFailed(c, () => lost(c, code));
    c.on('error', () => lost(c, code));
  });
  p.on('error', (e) => {
    if (peer !== p) return;
    if (e.type === 'peer-unavailable' && !everConnected) {
      set({ joinError: 'Aucune salle avec ce code. Vérifie le code, et que l’hôte a bien la page ouverte.' });
      teardown();
    } else if (SIGNAL_ERRORS.includes(e.type) && !everConnected && !p.open && ++signalFails > SIGNAL_RETRIES) {
      notify({ variant: 'ink', title: 'Service de mise en relation injoignable', message: 'Ton réseau bloque la connexion au jeu. Essaie en Wi-Fi.' });
      set({ joinError: 'Ton réseau bloque la connexion au jeu. Essaie en Wi-Fi.' });
      console.warn('Rami 71 · erreur de mise en relation', e.type);
      teardown();
    } else if (!conn?.open && (e.type === 'peer-unavailable' || SIGNAL_ERRORS.includes(e.type))) {
      // Liaison directe encore bonne : le service ne sert plus, la partie continue.
      lost(conn, code);
    }
  });
}

/** Connexion à l'hôte perdue : il a peut-être rechargé sa page, on retente pendant 2 minutes. */
function lost(c: DataConnection | null, code: string) {
  if (state.role !== 'guest' || conn !== c) return;
  conn = null;
  set({ status: 'closed', latency: null });
  if (++lostRetries > HOST_WAIT_RETRIES) {
    notify({ variant: 'ink', title: 'L’hôte n’est pas revenu', message: 'La salle n’est plus joignable.' });
    teardown();
    return;
  }
  setTimeout(() => { if (state.role === 'guest' && !conn) startGuest(code, true); }, 4000);
}

function ping() {
  clearTimeout(pingTimer);
  if (!conn?.open) return;
  conn.send({ type: 'ping', t: performance.now(), latency: state.latency } satisfies ClientMsg);
  pingTimer = window.setTimeout(ping, 5000);
}

// ── Commun ──

function teardown(toIdle = true) {
  for (const t of timers) clearInterval(t);
  timers = [];
  clearTimeout(pingTimer);
  for (const g of guests) g.close();
  guests.clear();
  conn?.close();
  conn = null;
  peer?.destroy();
  peer = null;
  lobby = null;
  if (toIdle) {
    sessionStorage.removeItem(ROLE_KEY);
    sessionStorage.removeItem(SNAPSHOT_KEY);
    set({ role: 'idle', status: 'open', room: null, latency: null, synced: true });
  }
}

export function send(msg: ClientMsg) {
  if (msg.type === 'create' || msg.type === 'solo') return startHost(msg);
  if (msg.type === 'join') {
    const code = normalizeCode(msg.code);
    if (state.room?.code === code) return;
    if (state.role === 'host' && !confirm('Tu héberges déjà une salle : la quitter pour rejoindre celle-ci ?')) return;
    return startGuest(code);
  }
  if (state.role === 'host' && !lobby && state.room) {
    return notify({ variant: 'ink', title: 'Reconnexion de la salle', message: 'Un instant, la salle se reconnecte.' });
  }
  if (state.role === 'host' && lobby) {
    if (msg.type === 'leave') {
      // L'hôte part : la salle disparaît pour tout le monde.
      for (const g of guests) if (g.open) {
        g.send({ type: 'error', message: 'L’hôte a fermé la salle.' } satisfies ServerMsg);
        g.send({ type: 'room', room: null } satisfies ServerMsg);
      }
      setTimeout(() => teardown(), 200);
      return;
    }
    lobby.handle(local, msg);
    return;
  }
  if (state.role === 'guest') {
    if (!conn?.open) return notify({ variant: 'ink', title: 'Connexion à l’hôte perdue', message: 'Reconnexion en cours, réessaie dans un instant.' });
    conn.send(msg);
    if (msg.type === 'leave') setTimeout(() => teardown(), 200);
    return;
  }
  if (msg.type === 'setName') return;
  notify({ variant: 'ink', title: 'Tu n’es dans aucune salle.' });
}

export function setName(name: string) {
  localStorage.setItem(NAME_KEY, name);
  send({ type: 'setName', name });
}

/** Au chargement : reprendre la salle de cet onglet après un rechargement. */
function resume() {
  const raw = sessionStorage.getItem(ROLE_KEY);
  if (!raw) return;
  try {
    const r = JSON.parse(raw) as { role: Role; code: string; solo?: boolean };
    const snapshot = sessionStorage.getItem(SNAPSHOT_KEY);
    if (r.role === 'host' && snapshot) startHost({ type: 'create' }, { code: r.code, snapshot, solo: r.solo });
    else if (r.role === 'guest') startGuest(r.code);
  } catch {
    sessionStorage.removeItem(ROLE_KEY);
  }
}

// Retour dans le navigateur (iPhone qui revient de WhatsApp) : on rétablit la liaison tout de suite.
function onVisible() {
  if (document.visibilityState === 'hidden') return saveSnapshot();
  if (!peer) return;
  if (state.role === 'host' && peer.destroyed && lobby) {
    const r = sessionStorage.getItem(ROLE_KEY);
    if (r) startHost({ type: 'create' }, { code: (JSON.parse(r) as { code: string }).code, snapshot: lobby.snapshot() });
    return;
  }
  if (peer.destroyed) return;
  if (peer.disconnected) peer.reconnect();
  const r = sessionStorage.getItem(ROLE_KEY);
  if (state.role === 'guest' && !conn && r) {
    try { startGuest((JSON.parse(r) as { code: string }).code, true); } catch { /* rien */ }
  }
}

let started = false;
export function useNet(): NetState {
  if (!started) {
    started = true;
    resume();
    window.addEventListener('beforeunload', saveSnapshot);
    window.addEventListener('pagehide', saveSnapshot);
    document.addEventListener('visibilitychange', onVisible);
  }
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

// Tests manuels en développement uniquement : simuler une coupure de la liaison.
if (import.meta.env.DEV) {
  (window as unknown as { __rami: unknown }).__rami = {
    peer: () => peer,
    onVisible,
    /** Termine la manche (ou la partie avec final=true), gagnée par le joueur d'indice `winner` (-1 : personne). */
    // Remplit la table de combinaisons factices (taille de la zone, défilement).
    fillMelds: (count = 8) => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const g = room?.game;
      if (!l || !room || !g) return 'pas de partie';
      for (let i = 0; i < count; i++) {
        const p = g.players[i % g.players.length];
        g.melds.push({ id: `fake${i}`, owner: p.id, type: 'suite', cards: p.hand.slice(0, 4 + (i % 3)) });
      }
      l.broadcast(room);
      return g.melds.length;
    },
    /** Message du joueur 2 dans la discussion. */
    say: (text: string) => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null; chat: unknown[]; chatSeq: number }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const p = room?.game?.players[1];
      if (!l || !room || !p) return 'pas de partie';
      room.chat.push({ id: ++room.chatSeq, from: p.id, name: p.name, text, at: Date.now() });
      l.broadcast(room);
      return room.chat.length;
    },
    /** Donne cette main au joueur 1, à lui de jouer, rien de posé. Exemple : ['5C.0', '6C.0', '7C.0', '8C.0']. */
    hand: (ids: string[]) => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const g = room?.game;
      if (!l || !room || !g) return 'pas de partie';
      Object.assign(g, { active: 0, phase: 'play', melds: [] });
      g.players[0].laid = false;
      g.players[0].hand = ids;
      l.broadcast(room);
      return ids.length;
    },
    /** Prépare un échange de joker : objectif posé, à moi de jouer (n = nombre de brelans qui peuvent recevoir le joker). */
    swapDemo: (n = 1) => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const g = room?.game;
      if (!l || !room || !g) return 'pas de partie';
      const [a, b] = g.players;
      Object.assign(g, { active: 0, phase: 'play' });
      for (const p of g.players) p.laid = true;
      a.hand = ['10S.0', 'AH.1', '4C.0', '9D.0'];
      const long = ['AH.0', ...['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].map((r) => `${r}H.0`), 'JK.2'];
      g.melds = [
        { id: 'd1', owner: b.id, type: 'brelan', cards: ['10H.1', '10C.0', 'JK.1'] },
        { id: 'd2', owner: b.id, type: 'brelan', cards: ['QS.0', 'QH.1', 'QC.0'] },
        ...(n > 1 ? [{ id: 'd3', owner: b.id, type: 'brelan' as const, cards: ['7S.0', '7H.1', '7C.0'] }] : []),
        { id: 'd4', owner: a.id, type: 'suite', cards: long },
        { id: 'd5', owner: a.id, type: 'suite', cards: ['5C.0', '6C.0', '7C.1', '8C.0'] },
      ];
      l.broadcast(room);
      return g.melds.length;
    },
    /** Suite 2 3 joker 5 posée, le 4 en main : choisir le bout du joker. */
    suiteDemo: () => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const g = room?.game;
      if (!l || !room || !g) return 'pas de partie';
      const [a, b] = g.players;
      Object.assign(g, { active: 0, phase: 'play' });
      for (const p of g.players) p.laid = true;
      a.hand = ['4H.0', '9C.0', 'KD.0'];
      g.melds = [
        { id: 's1', owner: b.id, type: 'suite', cards: ['2H.0', '3H.0', 'JK.1', '5H.0'] },
        { id: 's2', owner: b.id, type: 'suite', cards: ['7S.0', '8S.0', '9S.0', '10S.0'] },
      ];
      l.broadcast(room);
      return g.melds.length;
    },
    /** Vide le paquet, remélanges épuisés, à moi de piocher : la prochaine pioche ouvre le vote. */
    emptyDeck: () => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const g = room?.game;
      if (!l || !room || !g) return 'pas de partie';
      g.discard = g.deck.splice(0).concat(g.discard);
      Object.assign(g, { active: 0, phase: 'draw', reshuffles: FREE_RESHUFFLES, buyable: null });
      l.broadcast(room);
      return g.discard.length;
    },
    endRound: (final = false, winner = 1) => {
      const l = lobby as unknown as { rooms: Map<string, { game: Game | null }>; broadcast: (r: unknown) => void } | null;
      const room = l ? [...l.rooms.values()][0] : null;
      const g = room?.game;
      if (!l || !room || !g) return 'pas de partie';
      if (final) g.roundIdx = 6;
      endRoundNow(g, winner >= 0 ? g.players[winner].id : null, Date.now());
      l.broadcast(room);
      return g.status;
    },
  };
}
