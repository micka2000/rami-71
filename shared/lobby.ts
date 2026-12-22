// Salles et parties. Tourne dans le navigateur de l'hôte (ou sur un serveur) : c'est la seule
// source de vérité. Les clients envoient des actions, on vérifie les règles et on diffuse l'état.

import type { Side } from './cards';
import {
  castVote, expireVote, type Game, GameError, newGame, draw, requestBuy, cancelBuy, resolveBuy, lay, addToMeld, exchangeJoker, discard, expireTurn, skipTurn, setNextReady, viewFor,
} from './game';
import { botStep, botBuy } from './bot';
import { BOT_BUY_DELAY_MS, BOT_DRAW_GAP_MS, BOT_STEP_GAP_MS, GESTURES, GESTURE_GAP_MS, MAX_PLAYERS, type ChatLine, type ClientMsg, type RoomView, type Rules, type ServerMsg } from './protocol';

function randomBytes(n: number): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}
function randomHex(n: number): string {
  return Array.from(randomBytes(n), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Messages par seconde au-delà desquels un client est ignoré : un invité ne peut pas saturer l'hôte. */
const MSG_PER_SECOND = 20;
/** Délai minimal entre deux relances du même joueur par le même joueur (comme dans l'interface). */
const NUDGE_COOLDOWN_MS = 30_000;

const BOT_NAMES = ['Nadia', 'Karim', 'Léo', 'Inès', 'Hugo', 'Yasmine'];

export interface Client {
  send(msg: ServerMsg): void;
}

interface Member {
  id: string;
  name: string;
  ready: boolean;
  latency: number | null;
  clients: Set<Client>;
  bot?: boolean;
}

interface Room {
  code: string;
  hostId: string;
  members: Member[];
  rules: Rules;
  game: Game | null;
  chat: ChatLine[];
  chatSeq: number;
  emptySince: number | null;
}

interface Session {
  id: string;
  name: string;
  room: string | null;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 30 * 60 * 1000;
const NAME_MAX = 24;
const CHAT_MAX = 50;
/** Poids de la discussion envoyée, en octets. PeerJS refuse un envoi de plus de 16 300 octets et coupe la liaison. */
const CHAT_BYTES = 5000;
const utf8 = new TextEncoder();
/** Les derniers messages qui tiennent dans ce poids. */
function recentChat(chat: ChatLine[]): ChatLine[] {
  let left = CHAT_BYTES, from = chat.length;
  while (from > 0 && chat.length - from < 20) {
    left -= utf8.encode(JSON.stringify(chat[from - 1])).length;
    if (left < 0) break;
    from--;
  }
  return chat.slice(from);
}

/** Texte reçu d'un invité. Un objet piégé ferait échouer `String` : il compte comme vide. */
function text(raw: unknown): string {
  return typeof raw === 'string' ? raw : typeof raw === 'number' ? String(raw) : '';
}

function cleanName(raw: unknown): string {
  const s = text(raw).replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return s || 'Joueur';
}

/** Prénom affiché dans la salle : « Ana 2 » si une autre personne s'appelle déjà Ana. */
function freeName(room: Room, id: string, name: string): string {
  const key = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const taken = new Set(room.members.filter((m) => m.id !== id).map((m) => key(m.name)));
  let free = name;
  for (let n = 2; taken.has(key(free)); n++) free = `${name.slice(0, NAME_MAX - 3).trimEnd()} ${n}`;
  return free;
}

export class Lobby {
  private rooms = new Map<string, Room>();
  /** secret du client → session (l'identifiant public n'est jamais le secret). */
  private sessions = new Map<string, Session>();
  private clientSecret = new Map<Client, string>();
  private buyableSeen = new Map<string, { key: string | null; at: number }>();
  private rate = new WeakMap<Client, { start: number; count: number }>();
  private nudgedAt = new Map<string, number>();
  private gestureAt = new Map<string, number>();

  private now: () => number;
  private codeGen?: () => string;
  private owner?: Client;

  /** `owner` : l'hôte. Lui seul peut ouvrir une salle : dans son onglet, une nouvelle salle remplacerait la sienne. */
  constructor(opts: { now?: () => number; codeGen?: () => string; owner?: Client } = {}) {
    this.now = opts.now ?? Date.now;
    this.codeGen = opts.codeGen;
    this.owner = opts.owner;
  }

  private newCode(): string {
    if (this.codeGen) return this.codeGen();
    for (;;) {
      const b = randomBytes(4);
      const code = 'RMI-' + Array.from(b, (x) => CODE_CHARS[x % CODE_CHARS.length]).join('');
      if (!this.rooms.has(code)) return code;
    }
  }

  connect(client: Client, secret: string, name: string) {
    // Une connexion, une identité : sinon un seul invité occuperait plusieurs places.
    if ((this.clientSecret.get(client) ?? secret) !== secret) return;
    let s = this.sessions.get(secret);
    if (!s) {
      s = { id: randomHex(6), name: cleanName(name), room: null };
      this.sessions.set(secret, s);
    } else if (name) {
      s.name = cleanName(name);
    }
    this.clientSecret.set(client, secret);
    client.send({ type: 'welcome', you: s.id });
    const room = s.room ? this.rooms.get(s.room) : undefined;
    const m = room?.members.find((x) => x.id === s!.id);
    if (room && m) {
      m.clients.add(client);
      // En partie, le prénom reste celui de la table.
      if (!room.game) m.name = freeName(room, s.id, s.name);
      room.emptySince = null;
      this.broadcast(room);
    } else {
      s.room = null;
      client.send({ type: 'room', room: null });
    }
  }

  disconnect(client: Client) {
    const secret = this.clientSecret.get(client);
    this.clientSecret.delete(client);
    if (!secret) return;
    const s = this.sessions.get(secret);
    const room = s?.room ? this.rooms.get(s.room) : undefined;
    const m = room?.members.find((x) => x.id === s!.id);
    if (!room || !m) {
      // Ni salle ni place à retrouver : on oublie cette identité, sinon des connexions en boucle s'accumulent.
      const seated = s && [...this.rooms.values()].some((x) => x.members.some((y) => y.id === s.id));
      if (s && !seated && ![...this.clientSecret.values()].includes(secret)) {
        this.sessions.delete(secret);
        this.gestureAt.delete(s.id);
      }
      return;
    }
    m.clients.delete(client);
    if (room.members.every((x) => x.clients.size === 0)) room.emptySince = this.now();
    this.broadcast(room);
  }

  handle(client: Client, raw: unknown) {
    // Les invités sont des pairs non fiables : forme du message et débit vérifiés avant tout.
    if (!raw || typeof raw !== 'object' || typeof (raw as { type?: unknown }).type !== 'string') return;
    const t = this.now();
    const r = this.rate.get(client);
    if (!r || t - r.start >= 1000) this.rate.set(client, { start: t, count: 1 });
    else if (++r.count > MSG_PER_SECOND) return;
    const msg = raw as ClientMsg;
    const secret = this.clientSecret.get(client);
    const s = secret ? this.sessions.get(secret) : undefined;
    if (msg.type === 'hello') {
      const id = text(msg.secret).slice(0, 64);
      return id ? this.connect(client, id, msg.name) : undefined;
    }
    if (!s) return client.send({ type: 'error', message: 'Session inconnue, recharge la page.' });
    try {
      this.apply(client, s, msg);
    } catch (e) {
      if (e instanceof GameError) client.send({ type: 'error', message: e.message });
      else {
        console.error(e);
        client.send({ type: 'error', message: 'Erreur du serveur.' });
      }
    }
  }

  private apply(client: Client, s: Session, msg: ClientMsg) {
    const now = this.now();
    if (msg.type === 'ping') {
      client.send({ type: 'pong', t: msg.t });
      const room = s.room ? this.rooms.get(s.room) : undefined;
      const m = room?.members.find((x) => x.id === s.id);
      if (m && typeof msg.latency === 'number') m.latency = Math.round(msg.latency);
      return;
    }
    if (msg.type === 'setName') {
      s.name = cleanName(msg.name);
      const room = s.room ? this.rooms.get(s.room) : undefined;
      const m = room?.members.find((x) => x.id === s.id);
      if (room && m && !room.game) {
        m.name = freeName(room, s.id, s.name);
        this.broadcast(room);
      }
      return;
    }
    if (msg.type === 'report') {
      // Signalements de la bêta : journal du serveur.
      const body = text(msg.text).trim().slice(0, 2000);
      if (body) console.log(`[bug] ${new Date(now).toISOString()} ${s.name} (salle ${s.room ?? '-'}) : ${body}`);
      return;
    }
    if ((msg.type === 'solo' || msg.type === 'create') && this.owner && client !== this.owner) fail('Seul l’hôte peut ouvrir une salle.');
    if (msg.type === 'solo') {
      // Partie d'essai : une salle, 3 bots, lancement immédiat.
      this.leave(s);
      const room = this.createRoom(s, client);
      while (room.members.length < MAX_PLAYERS) this.addBot(room);
      room.game = newGame(room.members.map((x) => ({ id: x.id, name: x.name, bot: !!x.bot })), { timer: room.rules.timer, now });
      this.broadcast(room);
      return;
    }
    if (msg.type === 'create') {
      this.leave(s);
      this.createRoom(s, client);
      return;
    }
    if (msg.type === 'join') {
      const code = text(msg.code).trim().toUpperCase().replace(/^(RMI)?-?/, 'RMI-');
      const room = this.rooms.get(code) ?? fail('Aucune salle avec ce code.');
      if (s.room === code) return this.broadcast(room);
      const seat = room.members.find((x) => x.id === s.id);
      if (seat) {
        // Retour à une partie en cours après avoir quitté.
        s.room = code;
        seat.clients.add(client);
        room.emptySince = null;
        return this.broadcast(room);
      }
      if (room.game) fail('La partie a déjà commencé dans cette salle.');
      if (room.members.length >= MAX_PLAYERS) fail('La salle est complète.');
      this.leave(s);
      this.enter(room, s, client);
      return;
    }

    const room = s.room ? this.rooms.get(s.room) : undefined;
    if (!room) fail('Tu n’es dans aucune salle.');
    const me = room.members.find((x) => x.id === s.id)!;
    const isHost = room.hostId === s.id;

    switch (msg.type) {
      case 'leave':
        this.leave(s);
        client.send({ type: 'room', room: null });
        return;
      case 'ready':
        if (room.game) fail('La partie est en cours.');
        me.ready = !!msg.ready;
        break;
      case 'setRules':
        if (!isHost) fail('Seul l’hôte peut changer les règles.');
        if (room.game) fail('La partie est en cours.');
        room.rules = { timer: !!msg.rules?.timer };
        break;
      case 'addBot':
        if (!isHost) fail('Seul l’hôte peut ajouter des bots.');
        if (room.game) fail('La partie est en cours.');
        if (room.members.length >= MAX_PLAYERS) fail('La salle est complète.');
        this.addBot(room);
        break;
      case 'removeBot': {
        // Avant le lancement, l'hôte retire n'importe quel joueur sauf lui-même : bot, place fantôme ou inconnu.
        if (!isHost) fail('Seul l’hôte peut retirer un joueur.');
        if (room.game) fail('La partie est en cours.');
        const target = room.members.find((x) => x.id === msg.id && x.id !== room.hostId);
        if (!target) return;
        const session = target.bot ? undefined : [...this.sessions.values()].find((x) => x.id === target.id && x.room === room.code);
        for (const c of target.clients) c.send({ type: 'error', message: 'L’hôte t’a retiré de la salle.' });
        if (session) return this.leave(session);
        for (const c of target.clients) c.send({ type: 'room', room: null });
        room.members = room.members.filter((x) => x !== target);
        break;
      }
      case 'nudge': {
        const target = room.members.find((x) => x.id === msg.target);
        if (!target) return;
        const key = `${s.id}>${msg.target}`;
        if (now - (this.nudgedAt.get(key) ?? -Infinity) < NUDGE_COOLDOWN_MS) return;
        this.nudgedAt.set(key, now);
        for (const c of target.clients) c.send({ type: 'nudged', from: me.name });
        return;
      }
      case 'gesture': {
        const g = needGame(room);
        // Geste inconnu, hors manche ou trop rapproché : ignoré sans message, ce n'est pas un coup.
        if (!GESTURES.includes(msg.kind) || g.status !== 'playing') return;
        if (msg.kind === 'vite' && (g.vote || g.players[g.active].id === s.id)) return;
        if (now - (this.gestureAt.get(s.id) ?? -Infinity) < GESTURE_GAP_MS) return;
        this.gestureAt.set(s.id, now);
        for (const m of room.members) for (const c of m.clients) c.send({ type: 'gesture', from: s.id, kind: msg.kind });
        return;
      }
      case 'start':
        if (!isHost) fail('Seul l’hôte peut lancer la partie.');
        if (room.game) fail('La partie est déjà lancée.');
        if (room.members.length !== MAX_PLAYERS) fail(`Il faut ${MAX_PLAYERS} joueurs pour lancer la partie.`);
        if (room.members.some((x) => !x.ready && x.id !== room.hostId)) fail('Tous les joueurs ne sont pas prêts.');
        room.game = newGame(room.members.map((x) => ({ id: x.id, name: x.name, bot: !!x.bot })), { timer: room.rules.timer, now });
        break;
      case 'draw':
        draw(needGame(room), s.id, msg.source === 'discard' ? 'discard' : 'deck', now);
        break;
      case 'buy':
        requestBuy(needGame(room), s.id, now);
        break;
      case 'cancelBuy':
        cancelBuy(needGame(room), s.id, now);
        break;
      case 'lay':
        lay(needGame(room), s.id, sanitizeGroups(msg.groups), now);
        break;
      case 'add':
        addToMeld(needGame(room), s.id, text(msg.meldId), sanitizeGroups([msg.cards])[0], now, sideOf(msg.side));
        break;
      case 'exchange':
        exchangeJoker(needGame(room), s.id, text(msg.meldId), text(msg.card), text(msg.toMeldId), now, sideOf(msg.side));
        break;
      case 'vote':
        castVote(needGame(room), s.id, msg.stop === true, now);
        break;
      case 'discard':
        discard(needGame(room), s.id, text(msg.card), now);
        break;
      case 'skipAbsent': {
        // L'hôte lance la manche suivante sans attendre les joueurs déconnectés.
        if (!isHost) fail('Seul l’hôte peut lancer sans attendre.');
        const g = needGame(room);
        if (g.status !== 'roundOver') fail('La manche n’est pas terminée.');
        const absent = room.members.filter((m) => !m.bot && m.clients.size === 0 && !g.nextReady.includes(m.id));
        if (!absent.length) fail('Personne n’est déconnecté.');
        for (const m of absent) setNextReady(g, m.id, true, now);
        break;
      }
      case 'skipTurn': {
        if (!isHost) fail('Seul l’hôte peut passer le tour d’un joueur.');
        const g = needGame(room);
        const target = room.members.find((m) => m.id === msg.id);
        // Double toucher, ou tour déjà joué : rien à faire.
        if (!target || g.status !== 'playing' || g.vote || g.players[g.active].id !== target.id) return;
        if (target.bot || target.clients.size > 0) fail(`${target.name} est en ligne : son tour ne se passe pas.`);
        skipTurn(g, target.id, now);
        break;
      }
      case 'nextReady':
        setNextReady(needGame(room), s.id, !!msg.ready, now);
        break;
      case 'backToLobby':
        if (!isHost) fail('Seul l’hôte peut ramener la salle au salon.');
        if (room.game?.status !== 'finished') fail('La partie n’est pas terminée.');
        room.game = null;
        for (const m of room.members) m.ready = false;
        break;
      case 'chat': {
        const body = text(msg.text).trim().slice(0, 280);
        if (!body) return;
        room.chat.push({ id: ++room.chatSeq, from: s.id, name: me.name, text: body, at: now });
        if (room.chat.length > CHAT_MAX) room.chat.shift();
        const chat = recentChat(room.chat);
        for (const m of room.members) for (const c of m.clients) c.send({ type: 'chat', chat });
        return;
      }
      default:
        fail('Action inconnue.');
    }
    this.broadcast(room);
  }

  private createRoom(s: Session, client: Client): Room {
    const code = this.newCode();
    const room: Room = { code, hostId: s.id, members: [], rules: { timer: false }, game: null, chat: [], chatSeq: 0, emptySince: null };
    this.rooms.set(code, room);
    this.enter(room, s, client);
    return room;
  }

  private addBot(room: Room) {
    const taken = new Set(room.members.map((m) => m.name));
    const name = BOT_NAMES.find((n) => !taken.has(n)) ?? `Bot ${room.members.length + 1}`;
    room.members.push({ id: 'bot-' + randomHex(4), name, ready: true, latency: null, clients: new Set(), bot: true });
  }

  private enter(room: Room, s: Session, client: Client) {
    s.room = room.code;
    room.members.push({ id: s.id, name: freeName(room, s.id, s.name), ready: false, latency: null, clients: new Set([client]) });
    // Les autres onglets de la même session suivent aussi.
    for (const [c, sec] of this.clientSecret) if (this.sessions.get(sec) === s) room.members[room.members.length - 1].clients.add(c);
    this.broadcast(room);
  }

  /** Quitter : retiré du salon ; pendant une partie, la place reste (déconnecté) pour pouvoir revenir. */
  private leave(s: Session) {
    const room = s.room ? this.rooms.get(s.room) : undefined;
    s.room = null;
    if (!room) return;
    const m = room.members.find((x) => x.id === s.id);
    if (room.game) {
      if (m) {
        for (const c of m.clients) c.send({ type: 'room', room: null });
        m.clients.clear();
      }
    } else {
      room.members = room.members.filter((x) => x.id !== s.id);
      if (m) for (const c of m.clients) c.send({ type: 'room', room: null });
      if (room.hostId === s.id && room.members.length) room.hostId = room.members[0].id;
    }
    if (!room.members.length) this.rooms.delete(room.code);
    else this.broadcast(room);
  }

  /** Appelé chaque seconde : tours expirés, salles abandonnées. */
  /**
   * Si les ticks se sont arrêtés (hôte sur iPhone parti dans une autre appli, page rechargée),
   * la partie était en pause : on décale le chrono du tour et la fenêtre d'achat d'autant.
   */
  private lastTick: number | null = null;
  private resumeFromPause(now: number) {
    const gap = this.lastTick === null ? 0 : now - this.lastTick - 1000;
    this.lastTick = now;
    if (gap < 2000) return;
    for (const room of this.rooms.values()) {
      if (room.game?.turnEndsAt != null) room.game.turnEndsAt += gap;
      if (room.game?.buyEndsAt != null) room.game.buyEndsAt += gap;
      if (room.game?.vote) room.game.vote.endsAt += gap;
      const seen = this.buyableSeen.get(room.code);
      if (seen) seen.at += gap;
      if (room.game) this.broadcast(room);
    }
  }

  tick() {
    const now = this.now();
    this.resumeFromPause(now);
    for (const room of this.rooms.values()) {
      if (room.game && expireVote(room.game, now)) this.broadcast(room);
      if (room.game && expireTurn(room.game, now)) this.broadcast(room);
      if (room.game && resolveBuy(room.game, now)) this.broadcast(room);
      if (room.game) this.runBots(room, now);
      if (room.emptySince !== null && now - room.emptySince > ROOM_TTL_MS) {
        this.rooms.delete(room.code);
        for (const s of this.sessions.values()) if (s.room === room.code) s.room = null;
      }
    }
  }

  /** Les bots jouent une étape par seconde et se mettent prêts pour la manche suivante. */
  private runBots(room: Room, now: number) {
    const g = room.game!;
    const bots = room.members.filter((m) => m.bot);
    if (!bots.length) return;
    try {
      if (g.status === 'roundOver') {
        let changed = false;
        for (const b of bots) if (!g.nextReady.includes(b.id)) {
          setNextReady(g, b.id, true, now);
          changed = true;
        }
        if (changed) this.broadcast(room);
        return;
      }
      // Achats : les bots demandent après un temps de réaction ; l'attribution suit l'ordre du tour.
      const key = g.buyable ? `${g.buyable.card}/${g.discard.length}` : null;
      const seen = this.buyableSeen.get(room.code);
      if (key !== seen?.key) this.buyableSeen.set(room.code, { key, at: now });
      else if (key && now - seen.at >= BOT_BUY_DELAY_MS) {
        for (const b of bots) if (botBuy(g, b.id, now)) {
          this.broadcast(room);
          return;
        }
      }
      const active = g.players[g.active]?.id;
      const quiet = now - (g.log[0]?.at ?? 0) >= (g.phase === 'draw' ? BOT_DRAW_GAP_MS : BOT_STEP_GAP_MS);
      if (quiet && bots.some((b) => b.id === active) && botStep(g, active, now)) this.broadcast(room);
    } catch (e) {
      console.error('bot', e);
    }
  }

  /** État complet, pour que l'hôte retrouve sa salle après un rechargement de page. */
  snapshot(): string {
    return JSON.stringify({
      rooms: [...this.rooms.values()].map((r) => ({ ...r, members: r.members.map((m) => ({ ...m, clients: undefined })) })),
      sessions: [...this.sessions],
      savedAt: this.now(),
    });
  }

  restore(json: string) {
    const data = JSON.parse(json) as { rooms: Room[]; sessions: [string, Session][]; savedAt?: number };
    this.sessions = new Map(data.sessions);
    this.lastTick = data.savedAt ?? null;
    this.rooms = new Map(data.rooms.map((r) => [r.code, { ...r, emptySince: this.now(), members: r.members.map((m) => ({ ...m, clients: new Set<Client>() })) }]));
  }

  private viewOf(room: Room, pid: string): RoomView {
    return {
      code: room.code,
      you: pid,
      hostId: room.hostId,
      status: room.game ? 'game' : 'lobby',
      rules: room.rules,
      players: room.members.map((m) => ({
        id: m.id, name: m.name, host: m.id === room.hostId, ready: m.id === room.hostId || m.ready,
        connected: m.bot || m.clients.size > 0, latency: m.latency, bot: !!m.bot,
      })),
      chat: recentChat(room.chat),
      now: this.now(),
      game: room.game ? viewFor(room.game, pid) : null,
    };
  }

  private broadcast(room: Room) {
    for (const m of room.members) {
      if (!m.clients.size) continue;
      const view = this.viewOf(room, m.id);
      for (const c of m.clients) c.send({ type: 'room', room: view });
    }
  }

  /** Pour les tests. */
  roomCount() {
    return this.rooms.size;
  }
}

function fail(msg: string): never {
  throw new GameError(msg);
}

function sideOf(v: unknown): Side | undefined {
  return v === 'low' || v === 'high' ? v : undefined;
}

function needGame(room: Room): Game {
  return room.game ?? fail('La partie n’a pas commencé.');
}

function sanitizeGroups(groups: unknown): string[][] {
  if (!Array.isArray(groups) || groups.length > 8) fail('Combinaisons invalides.');
  return groups.map((g) => {
    if (!Array.isArray(g) || g.length > 14) fail('Combinaisons invalides.');
    return g.map((id) => text(id).slice(0, 8));
  });
}
