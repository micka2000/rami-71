// Messages échangés entre clients et serveur (WebSocket, JSON).
import type { CardId, Side } from './cards';
import type { GameView } from './game';

export interface Rules {
  /** Limite de 45 s par tour. Les autres règles sont fixes en v0.1. */
  timer: boolean;
}

/** Gestes envoyés à la table (docs/designs/la-vraie-table.md). « vite » vise le joueur dont c'est le tour. */
export const GESTURES = ['toc', 'bravo', 'non', 'vite', 'pfff'] as const;
export type Gesture = (typeof GESTURES)[number];
/** Délai entre deux gestes d'un même joueur, contrôlé par l'hôte. */
export const GESTURE_GAP_MS = 3000;

export type ClientMsg =
  /** Défi envoyé à l'hôte avant tout autre message (voir shared/hostauth.ts). */
  | { type: 'auth'; nonce: string }
  | { type: 'hello'; secret: string; name: string }
  | { type: 'setName'; name: string }
  | { type: 'create' }
  | { type: 'solo' }
  | { type: 'addBot' }
  | { type: 'removeBot'; id: string }
  | { type: 'join'; code: string }
  | { type: 'leave' }
  | { type: 'ready'; ready: boolean }
  | { type: 'setRules'; rules: Rules }
  | { type: 'nudge'; target: string }
  | { type: 'start' }
  | { type: 'draw'; source: 'deck' | 'discard' }
  | { type: 'buy' }
  | { type: 'lay'; groups: CardId[][] }
  | { type: 'add'; meldId: string; cards: CardId[]; /** Bout choisi pour le joker d'une suite. */ side?: Side }
  | { type: 'vote'; stop: boolean }
  | { type: 'exchange'; meldId: string; card: CardId; toMeldId: string; side?: Side }
  | { type: 'discard'; card: CardId }
  | { type: 'nextReady'; ready: boolean }
  | { type: 'skipAbsent' }
  /** L'hôte fait jouer le tour d'un joueur déconnecté. L'id évite de passer le tour du suivant. */
  | { type: 'skipTurn'; id: string }
  | { type: 'backToLobby' }
  | { type: 'chat'; text: string }
  | { type: 'cancelBuy' }
  | { type: 'gesture'; kind: Gesture }
  | { type: 'report'; text: string }
  | { type: 'ping'; t: number; latency: number | null };

export interface LobbyPlayer {
  id: string;
  name: string;
  host: boolean;
  ready: boolean;
  connected: boolean;
  latency: number | null;
  bot: boolean;
}

export interface ChatLine {
  id: number;
  from: string;
  name: string;
  text: string;
  at: number;
}

export interface RoomView {
  code: string;
  you: string;
  hostId: string;
  status: 'lobby' | 'game';
  rules: Rules;
  players: LobbyPlayer[];
  chat: ChatLine[];
  /** Heure de l'hôte à l'envoi, pour corriger une horloge décalée. */
  now?: number;
  game: GameView | null;
}

export type ServerMsg =
  /** Réponse au défi : clé publique de l'hôte et signature. */
  | { type: 'authProof'; pub: string; sig: string }
  | { type: 'welcome'; you: string }
  | { type: 'room'; room: RoomView | null }
  /** Nouveau message : la discussion seule, la partie n'a pas changé. */
  | { type: 'chat'; chat: ChatLine[] }
  | { type: 'error'; message: string }
  | { type: 'nudged'; from: string }
  /** Éphémère : ni dans la partie, ni dans la sauvegarde, ni dans le journal. */
  | { type: 'gesture'; from: string; kind: Gesture }
  | { type: 'pong'; t: number };

export const MAX_PLAYERS = 4;

/** Temps de réaction d'un bot avant de demander à acheter (l'ordre du tour décide, pas la vitesse). */
export const BOT_BUY_DELAY_MS = 2000;

/** Pause minimale entre deux coups de bot, pour que les humains puissent suivre. */
export const BOT_STEP_GAP_MS = 2500;
/** Après une défausse, le bot suivant attend plus longtemps : le temps de voir la carte et d'annoncer un achat. */
export const BOT_DRAW_GAP_MS = 4000;
