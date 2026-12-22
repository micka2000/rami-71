import { de } from '../../shared/french';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Avatar, FilledButton, IconButton, OutlinedButton, TextButton } from '../ds';
import { CardMotion, MOVE_MS, calm } from '../components/CardMotion';
import { FeltPicker } from '../components/FeltPicker';
import { Header, connection } from '../components/Header';
import { CHAT_TAB, FlatMenu, MenuChat, MenuLog, MenuScores } from '../components/FlatMenu';
import { FullscreenIcon, Icon, MenuIcon, Tool } from '../components/icons';
import { HandCard, MiniRow, PileCard } from '../components/PlayingCard';
import { notify, send, type NetState } from '../net';
import { play, setSoundOn, soundOn, type Sfx } from '../sound';
import { barsFollowFelt } from '../notch';
import { GESTURE_NAMES, GestureBubble, GestureButton } from '../components/Gestures';
import { INSTALL_HELP, useFullscreen } from '../fullscreen';
import { SORT_TABS, useHandOrder } from '../handOrder';
import { clock, plural } from '../format';
import { ROUNDS, card, growSuite, jokerStands, pickOrder, suiteOrders, handPoints, hasJoker, jokerCount, meldType, slotDefs, type CardId, type Side } from '../../shared/cards';
import { BUY_WINDOW_MS, addError, exchangeTargets, withoutJoker, type GameView, type Meld, type PlayerView } from '../../shared/game';
import type { RoomView } from '../../shared/protocol';

const FS_KEY = 'rami71-fullscreen-asked';
let announced = -1;

/** Horloge de la table : elle ne tourne que lorsqu'un chrono ou une bulle de coup est à l'écran. */
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    // Calée sur la seconde, pour que les chronos changent pile au bon moment.
    let t: ReturnType<typeof setTimeout>;
    const tick = () => { setNow(Date.now()); t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5); };
    t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(t);
  }, [active]);
  // L'horloge vient de repartir : sa dernière heure peut dater de plusieurs secondes.
  return active && Date.now() - now < 1100 ? now : Date.now();
}

const NARROW = '(max-width: 720px)';
/** Téléphone couché. La même condition est dans styles.css. */
const FLAT = '(orientation: landscape) and (max-height: 500px)';
function useMedia(q: string) {
  const [narrow, setNarrow] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const on = () => setNarrow(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [q]);
  return narrow;
}

/** Plein écran, par le bouton ou par F11, sur un écran plus large que haut : même vue que le téléphone couché. */
const FULL = '(display-mode: fullscreen)';
const WIDE = '(orientation: landscape)';
/** Agrandissement de cette vue, dessinée pour environ 1000 × 460. Un téléphone reste à 1. */
function useFlatZoom() {
  // Pas `innerHeight` : le clavier d'un iPad le réduit, et la table rétrécirait pendant qu'on écrit.
  const read = () => Math.max(1, Math.min(innerWidth / 1000, document.documentElement.clientHeight / 460));
  const [zoom, setZoom] = useState(read);
  useEffect(() => {
    const on = () => setZoom(read());
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  return zoom;
}

function stored(key: string): boolean {
  try { return localStorage.getItem(key) === '1'; } catch { return false; }
}
function store(key: string, on: boolean) {
  try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* navigation privée */ }
}

type ActionKey = 'stop' | 'go' | 'low' | 'high' | 'swap' | 'add' | 'draw' | 'take' | 'buy' | 'cancel' | 'stage' | 'lay' | 'discard' | 'skip';
interface Action { key: ActionKey; label: string; enabled: boolean; run: () => void }

/** Le menu rangé à côté de la table : gardé quand l'écran des scores s'intercale entre deux manches. */
let dockOpen = false;

/** Écran 2 · Table de jeu. */
export function Table({ net, room, game }: { net: NetState; room: RoomView; game: GameView }) {
  const round = ROUNDS[game.roundIdx];
  const defs = useMemo(() => slotDefs(round), [round]);
  const me = game.players.find((p) => p.id === room.you)!;
  const myTurn = game.activeId === room.you && game.status === 'playing';
  const vote = game.vote ?? null;
  const drew = myTurn && game.phase === 'play';

  const [selected, setSelected] = useState<CardId[]>([]);
  const [staged, setStaged] = useState<(CardId[] | null)[]>(() => defs.map(() => null));
  const [fresh, setFresh] = useState<CardId[]>([]);
  const [sound, setSound] = useState(soundOn);
  const [notice, setNotice] = useState<string | null>(null);
  /** Échange de joker en cours : la combinaison touchée, puis le choix de la destination. */
  const [swap, setSwap] = useState<{ from: string; picking: boolean } | null>(null);
  /** Suite qui attend le bout où mettre le joker : préparée, complétée, ou qui reçoit un joker déplacé. */
  const [ends, setEnds] = useState<{ from?: string; to?: string } | null>(null);
  const narrow = useMedia(NARROW);
  const lying = useMedia(FLAT);
  const wide = useMedia(WIDE);
  const fullMode = useMedia(FULL);
  const fs = useFullscreen();
  const flat = lying || (wide && (fs.on || fullMode));
  const upright = narrow && !flat;
  useEffect(() => (flat || upright ? barsFollowFelt() : undefined), [flat, upright]);
  const zoom = useFlatZoom();
  // En fenêtre, le menu reste ouvert à côté de la table, d'une manche à l'autre.
  const dock = !flat && !upright;
  const [menu, setMenuOpen] = useState(dock && dockOpen);
  function setMenu(on: boolean) { if (dock) dockOpen = on; setMenuOpen(on); }
  const [tab, setTab] = useState(0);
  // Gardé ici : tourner le téléphone change de vue sans perdre le message commencé.
  const [draft, setDraft] = useState('');
  const [fsAnswered, setFsAnswered] = useState(() => stored(FS_KEY) || !matchMedia('(pointer: coarse)').matches);
  const askFs = !fsAnswered && !!fs.kind && !fs.on && !fullMode;
  function answerFs() { setFsAnswered(true); store(FS_KEY, true); }
  // Messages reçus depuis la dernière lecture de la discussion.
  const lastChat = room.chat.at(-1)?.id ?? null;
  const [readChat, setReadChat] = useState(lastChat);
  const reading = menu && tab === CHAT_TAB;
  useEffect(() => { if (reading) setReadChat(lastChat); }, [reading, lastChat]);
  const unread = reading ? 0 : room.chat.slice(room.chat.findIndex((c) => c.id === readChat) + 1).filter((c) => c.from !== room.you).length;
  // Message d'un autre joueur : à côté de son nom, quelques secondes, sans ouvrir le menu ni gêner la partie.
  const [said, setSaid] = useState<{ from: string; at: number; text: string } | null>(null);
  const heard = useRef(lastChat);
  useEffect(() => {
    const line = room.chat.at(-1);
    if (!line || line.id === heard.current) return;
    heard.current = line.id;
    if (line.from !== room.you && !reading) setSaid({ from: line.from, at: line.id, text: line.text });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastChat]);
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setSaid(null), 6000);
    return () => clearTimeout(t);
  }, [said]);
  useEffect(() => { if (reading) setSaid(null); }, [reading]);
  function openMenu() { if (unread) setTab(CHAT_TAB); setMenu(true); }
  // Mon tour n'y touche pas : le menu l'annonce en haut, et se fermer tout seul le rendait impossible à ouvrir à ce moment-là.
  // Une autre carte choisie, ou la fin du tour, abandonne l'échange en cours.
  const selectedKey = selected.join();
  useEffect(() => { setSwap(null); setEnds(null); }, [selectedKey, drew]);
  // Annonce de la nouvelle manche, une fois, à l'arrivée sur la table.
  useEffect(() => {
    if (announced === game.roundIdx || game.roundIdx === 0) { announced = game.roundIdx; return; }
    announced = game.roundIdx;
    const r = ROUNDS[game.roundIdx];
    notify({ variant: 'blue', title: `Manche ${game.roundIdx + 1} sur ${ROUNDS.length} : ${r.goal}`, message: `${r.cards} cartes en main, 3 achats.` });
  }, [game.roundIdx]);

  // Nouvelle manche : on vide la préparation.
  useEffect(() => {
    setStaged(defs.map(() => null));
    setSelected([]);
  }, [game.roundIdx, defs]);

  // Garder la sélection et la préparation alignées sur la main reçue, et repérer les cartes qui arrivent.
  const prevHand = useRef<CardId[] | null>(null);
  const freshTimer = useRef<number>();
  useEffect(() => {
    const inHand = new Set(game.hand);
    setSelected((s) => s.filter((id) => inHand.has(id)));
    setStaged((st) => st.map((g) => (g && g.every((id) => inHand.has(id)) ? g : null)));
    const before = prevHand.current;
    prevHand.current = game.hand;
    if (!before) return;
    const had = new Set(before);
    const added = game.hand.filter((id) => !had.has(id));
    if (added.length === 0 || added.length > 2) return;
    setFresh(added);
    // Pas annulé au prochain état reçu, sinon la carte resterait marquée.
    clearTimeout(freshTimer.current);
    freshTimer.current = window.setTimeout(() => setFresh([]), 2500);
  }, [game.hand]);
  useEffect(() => () => clearTimeout(freshTimer.current), []);

  // Fin de mon achat annoncé : dire à l'acheteur ce qui s'est passé.
  const wasRequested = useRef(false);
  const cancelledByMe = useRef(false);
  const mineRequested = game.buyRequests.includes(room.you);
  useEffect(() => {
    const was = wasRequested.current;
    wasRequested.current = mineRequested;
    if (!was || mineRequested) return;
    if (cancelledByMe.current) { cancelledByMe.current = false; return; }
    const meName = game.players.find((p) => p.id === room.you)?.name ?? '';
    const recent = game.log.filter((l) => Date.now() - l.at < 5000);
    const won = recent.find((l) => l.who === room.you && / a acheté le /.test(l.text));
    const other = recent.find((l) => l.who !== room.you && / a acheté le /.test(l.text));
    const taken = recent.find((l) => /prioritaire, l’achat est annulé/.test(l.text));
    let text: string | null = null;
    if (won) text = `Tu as acheté le ${won.text.split(' a acheté le ')[1]?.split(',')[0]} et une carte cachée du paquet.`;
    else if (taken) text = `${taken.text.split(' a pris le ')[0]} a pris la carte : ton achat est annulé, tu gardes tes achats.`;
    else if (other) text = `${other.text.split(' a acheté le ')[0]} était plus proche dans l’ordre du tour : ton achat est annulé, tu gardes tes achats.`;
    if (!text || !meName) return;
    setNotice(text);
    const t = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mineRequested]);

  // Effets sonores : un son par coup joué à la table (plus discret pour les coups des autres).
  const lastLog = useRef(game.log[0]?.at ?? 0);
  useEffect(() => {
    const fresh = game.log.filter((l) => l.at > lastLog.current);
    if (!fresh.length) return;
    lastLog.current = game.log[0].at;
    const l = fresh[fresh.length - 1];
    const t = l.text;
    const fx: Sfx | null = /a acheté/.test(t) ? 'buy'
      : /a posé son objectif|a ajouté|à la place d’un joker/.test(t) ? 'lay'
      : /a défaussé|ferme le jeu/.test(t) ? 'discard'
      : /pioche|a pioché|a pris le/.test(t) ? 'draw' : null;
    // La carte défaussée ou posée s'entend quand elle touche la table, pas quand elle part.
    const land = (fx === 'discard' || fx === 'lay') && !calm() ? MOVE_MS * 0.7 : 0;
    if (fx) setTimeout(() => play(fx, { soft: l.who !== room.you }), land);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.log[0]?.at, game.log[0]?.text]);

  // Ton tour : titre de l'onglet et son, pour le remarquer depuis un autre onglet.
  useEffect(() => {
    document.title = vote ? '● Vote · Rami 71' : myTurn ? '● À toi de jouer · Rami 71' : 'Rami 71';
    if (myTurn || vote) play('turn');
    return () => { document.title = 'Rami 71'; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myTurn, !!vote]);

  const stagedIds = new Set(staged.flatMap((g) => g ?? []));
  const order = useHandOrder({ room: room.code, round: game.roundIdx, hand: game.hand, hidden: stagedIds, zoom: flat ? zoom : 1, twoRows: upright });
  const { ids: handIds, sort, setSort } = order;
  const allStaged = staged.every((g) => !!g);

  const selType = selected.length ? meldType(selected) : null;
  const selJ = hasJoker(selected);
  const freeSlot = (() => {
    if (!selType || jokerCount(selected) > 1) return -1;
    const free = defs.map((d, i) => ({ d, i })).filter((x) => !staged[x.i] && x.d.type === selType && (x.d.joker || !selJ));
    free.sort((a, b) => Number(a.d.joker) - Number(b.d.joker));
    return free.length ? free[0].i : -1;
  })();

  const top = game.discardTop;
  const canDraw = myTurn && game.phase === 'draw' && !vote;
  const canTake = canDraw && !!top;
  const canStage = !me.laid && freeSlot >= 0;
  const canLay = drew && !me.laid && allStaged;
  const onlyJokers = game.hand.every((id) => card(id).joker);
  const one = selected.length === 1 ? card(selected[0]) : null;
  const canDiscard = drew && !!one && (!one.joker || onlyJokers);
  const canAdd = drew && me.laid && selected.length > 0;
  const canBuy = !!game.buyable;
  const swapMeld = canAdd && one && swap ? game.melds.find((m) => m.id === swap.from) : undefined;
  const swapTargets = swapMeld && one ? exchangeTargets(game, swapMeld, one.id) : [];
  const swapFrom = swapTargets.length ? swapMeld! : null;

  function toggle(id: CardId) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.concat(id)));
  }
  function draw(source: 'deck' | 'discard') {
    send({ type: 'draw', source });
  }
  function stage(side?: Side) {
    if (!canStage) return;
    // Dans une suite, le joker prend la place de la carte qu'il remplace, ou le bout choisi.
    const orders = selType === 'suite' ? suiteOrders(selected) : [selected.slice()];
    if (orders.length > 1 && !side) { setEnds({}); return; }
    const group = pickOrder(orders, side);
    setStaged((st) => st.map((g, i) => (i === freeSlot ? group : g)));
    setSelected([]);
  }
  function unstage(i: number) {
    setStaged((st) => st.map((g, k) => (k === i ? null : g)));
  }
  function layObjective() {
    send({ type: 'lay', groups: staged.filter((g): g is CardId[] => !!g) });
  }
  function discard(id: CardId) {
    send({ type: 'discard', card: id });
    setSelected([]);
  }
  function addTo(meld: Meld, side?: Side) {
    if (!side && meld.type === 'suite' && !addError(game, meld, selected) && growSuite(meld.cards, selected).length > 1) { setEnds({ to: meld.id }); return; }
    send({ type: 'add', meldId: meld.id, cards: selected, side });
    setSelected([]);
  }
  function exchange(from: Meld, to: Meld, side?: Side) {
    if (!side && to.type === 'suite' && suiteOrders([...to.cards, from.cards.find((id) => card(id).joker)!]).length > 1) { setEnds({ from: from.id, to: to.id }); return; }
    send({ type: 'exchange', meldId: from.id, card: selected[0], toMeldId: to.id, side });
    setSelected([]);
  }
  function touchMeld(m: Meld) {
    if (swapFrom && swap?.picking) { exchange(swapFrom, m); return; }
    if (one && exchangeTargets(game, m, one.id).length) { setSwap({ from: m.id, picking: false }); return; }
    if (one && addError(game, m, [one.id]) && withoutJoker(m, one.id)) {
      notify({ variant: 'blue', title: 'Ce joker ne peut pas bouger', message: `Aucun${m.type === 'suite' ? 'e autre suite' : ' autre brelan'} ne peut le recevoir.` });
      return;
    }
    addTo(m);
  }
  // Les deux bouts possibles pour le joker, tant que le joueur n'a pas choisi.
  const endFrom = ends?.from ? game.melds.find((m) => m.id === ends.from) : undefined;
  const endTo = ends?.to ? game.melds.find((m) => m.id === ends.to) : undefined;
  const endOrders = !ends ? [] : !ends.to ? (canStage && selType === 'suite' ? suiteOrders(selected) : [])
    : !endTo ? [] : ends.from ? (endFrom && canAdd ? growSuite(endTo.cards, endFrom.cards.filter((id) => card(id).joker)) : [])
    : canAdd ? growSuite(endTo.cards, selected) : [];
  const choosing = endOrders.length > 1;
  function chooseEnd(side: Side) {
    setEnds(null);
    if (!ends?.to) stage(side);
    else if (endTo) { if (endFrom) exchange(endFrom, endTo, side); else addTo(endTo, side); }
  }
  function toggleSound() {
    setSound((s) => { setSoundOn(!s); if (!s) play('turn'); return !s; });
  }

  // Sièges dans le sens horaire à partir de moi : gauche, en face, droite.
  const myIdx = game.players.findIndex((p) => p.id === room.you);
  const at = (k: number) => game.players[(myIdx + k) % game.players.length];
  const active = game.players.find((p) => p.id === game.activeId)!;

  const now = useNow(game.turnEndsAt !== null || game.buyEndsAt !== null || !!vote || game.log.some((l) => l.who && Date.now() - l.at < 9000));
  const secs = game.turnEndsAt !== null ? Math.max(0, Math.ceil((game.turnEndsAt - now) / 1000)) : null;
  const myMelds = game.melds.filter((m) => m.owner === room.you);
  const buyCard = game.buyable ? card(game.buyable).short : '';
  const buysLeft = me.laid ? 'plus d’achat' : `${plural(me.achats, 'achat')} restant${me.achats > 1 ? 's' : ''}`;
  // Achat annoncé : chrono de 12 s, puis attribution dans l'ordre du tour.
  const requested = game.buyRequests.includes(room.you);
  const nameOf = (id: string) => (id === room.you ? 'toi' : game.players.find((p) => p.id === id)?.name ?? '?');
  const askers = game.buyRequests.map(nameOf);
  const askersText = askers.length > 1 ? `${askers.slice(0, -1).join(', ')} et ${askers.at(-1)}` : askers[0] ?? '';
  const buySecs = game.buyEndsAt !== null ? Math.max(0, Math.ceil((game.buyEndsAt - now) / 1000)) : null;
  const wantedCard = askers.length && top ? card(top).short : '';

  // Joueur déconnecté dont c'est le tour : l'hôte peut le passer, sinon la table attendrait sans fin.
  const activeAway = !myTurn && !vote && room.players.find((p) => p.id === game.activeId)?.connected === false;
  const canSkip = activeAway && room.hostId === room.you;

  // Les actions de la phase en cours, la prochaine action utile en premier.
  const actions: Action[] = [];
  if (vote) {
    if (vote.mine !== true) actions.push({ key: 'stop', label: 'Arrêter la manche', enabled: true, run: () => send({ type: 'vote', stop: true }) });
    if (vote.mine !== false) actions.push({ key: 'go', label: 'Continuer', enabled: true, run: () => send({ type: 'vote', stop: false }) });
  } else if (choosing) {
    const low: Action = { key: 'low', label: `Joker en ${jokerStands(endOrders[0])}`, enabled: true, run: () => chooseEnd('low') };
    const high: Action = { key: 'high', label: `Joker en ${jokerStands(endOrders[1])}`, enabled: true, run: () => chooseEnd('high') };
    const back: Action = { key: 'cancel', label: 'Annuler', enabled: true, run: () => setEnds(null) };
    // L'action principale est dessinée à droite : le bas de la suite reste à gauche, le haut à droite.
    actions.push(high, back, low);
  } else if (!myTurn) {
    if (canBuy && !requested) actions.push({ key: 'buy', label: askers.length ? `Me joindre à l’achat du ${buyCard}` : `Je veux acheter le ${buyCard}`, enabled: true, run: () => { setNotice(null); send({ type: 'buy' }); } });
    if (canSkip) actions.push({ key: 'skip', label: `Passer le tour ${de(active.name)}`, enabled: true, run: () => send({ type: 'skipTurn', id: active.id }) });
    if (requested) actions.push({ key: 'cancel', label: 'Renoncer à l’achat', enabled: true, run: () => { cancelledByMe.current = true; send({ type: 'cancelBuy' }); } });
  } else if (canDraw) {
    actions.push({ key: 'draw', label: 'Piocher', enabled: true, run: () => draw('deck') });
    if (top) actions.push({ key: 'take', label: `Prendre le ${card(top).short}`, enabled: canTake, run: () => draw('discard') });
  } else if (swapFrom && one) {
    if (!swap!.picking) {
      actions.push({ key: 'swap', label: 'Déplacer le joker', enabled: true, run: () => { if (swapTargets.length === 1) exchange(swapFrom, swapTargets[0]); else setSwap({ from: swapFrom.id, picking: true }); } });
      actions.push({ key: 'add', label: `Ajouter le ${one.short}`, enabled: addError(game, swapFrom, [one.id]) === null, run: () => addTo(swapFrom) });
    }
    actions.push({ key: 'cancel', label: 'Annuler', enabled: true, run: () => setSwap(null) });
  } else if (drew) {
    if (!me.laid) {
      actions.push({ key: 'lay', label: 'Poser l’objectif', enabled: canLay, run: layObjective });
      if (!allStaged) actions.push({ key: 'stage', label: 'Valider la combinaison', enabled: canStage, run: () => stage() });
    }
    actions.push({ key: 'discard', label: one ? `Défausser le ${one.short}` : 'Défausser', enabled: canDiscard, run: () => { if (one) discard(selected[0]); } });
  }
  // Le tour vient de changer : les boutons ne sont plus les mêmes, au même endroit. Une touche partie avant
  // que l'œil ait pu les voir (250 ms) visait les anciens : elle ne joue rien.
  const moment = `${game.activeId}/${game.phase}/${game.buyable ?? ''}/${vote ? 'vote' : ''}/${game.roundIdx}`;
  const changed = useRef({ moment, at: 0 });
  useLayoutEffect(() => { if (changed.current.moment !== moment) changed.current = { moment, at: performance.now() }; }, [moment]);
  const shown = actions.filter((a) => a.enabled).map((a) => ({ ...a, run: () => { if (performance.now() - changed.current.at > 250) a.run(); } }));
  const primary = shown.find((a) => a.key !== 'cancel') ?? null;
  // Entrée ne lance jamais un achat, un vote ni un choix de bout : il faut les choisir.
  const keyPrimary = primary && !['buy', 'skip', 'stop', 'go', 'low', 'high'].includes(primary.key) ? primary : null;
  const voteSecs = vote ? Math.max(0, Math.ceil((vote.endsAt - now) / 1000)) : 0;
  const voteHint = vote ? `${vote.voted.length} vote${vote.voted.length > 1 ? 's' : ''} sur ${vote.voters}. Fin du vote dans ${voteSecs} s.` : '';

  // Ce qui se passe, ou pourquoi un bouton attend.
  let status: string;
  if (!myTurn && !selected.length) {
    if (requested) {
      status = `Achat demandé : le ${buyCard}`;
    } else if (canBuy) {
      status = askers.length ? `${askersText} ${askers.length > 1 ? 'veulent' : 'veut'} acheter le ${buyCard}` : `Tu peux acheter le ${buyCard}`;
    } else {
      status = activeAway ? `Connexion perdue : ${active.name}` : `Au tour ${de(active.name)}`;
    }
  } else if (swapFrom && one) {
    const kind = swapFrom.type === 'suite' ? 'la suite' : 'le brelan';
    status = swap!.picking ? `Choisis ${kind} qui reçoit le joker` : `Le ${one.short} peut prendre la place du joker`;
  } else if (one) {
    status = one.joker && !onlyJokers ? 'Un joker ne se défausse pas' : drew ? `Prêt à défausser le ${one.short}` : `${one.short} sélectionné`;
  } else if (me.laid) {
    status = canAdd ? 'Touche une combinaison de la table pour y ajouter ta sélection' : drew ? 'Choisis la carte à défausser' : canDraw ? 'Pioche pour commencer' : 'Objectif posé';
  } else {
    if (selected.length && !selType) status = whyInvalid(selected);
    else if (selected.length && jokerCount(selected) > 1) status = 'Un seul joker par combinaison';
    else if (selected.length && selType && !defs.some((d) => d.type === selType)) status = `Pas de ${selType} dans cette manche : l’objectif est ${round.goal}`;
    else if (selected.length && freeSlot < 0) status = selJ ? (selType === 'suite' ? 'Suite avec joker : une suite doit rester sans joker' : 'Brelan avec joker : la place joker est déjà prise') : 'Plus de place pour ce type de combinaison';
    else if (selected.length) status = (selType === 'suite' ? 'Suite' : 'Brelan') + (selJ ? ' avec joker' : ' sans joker') + ' : prêt à valider';
    else if (canDraw) status = 'Commence par piocher';
    else if (allStaged) status = drew ? 'Objectif complet : pose-le' : 'Objectif complet, prêt pour ton tour';
    else status = drew ? 'Sélectionne une combinaison, ou la carte à défausser' : 'Sélectionne une combinaison dans ta main';
  }

  if (notice && !myTurn) { status = notice; }
  if (choosing) { status = 'De quel côté va le joker ?'; }
  if (vote) {
    status = vote.mine === null ? 'Le paquet est vide : on arrête la manche ?' : `Tu as voté : ${vote.mine ? 'arrêter' : 'continuer'}`;
  }

  // Raccourcis : P piocher, Entrée action principale, Échap désélectionner.
  const keyState = useRef({ canDraw, primary: keyPrimary, selected, swapping: !!swapFrom || choosing, menu: menu && !dock });
  keyState.current = { canDraw, primary: keyPrimary, selected, swapping: !!swapFrom || choosing, menu: menu && !dock };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target instanceof Element ? e.target : null;
      if (e.metaKey || e.ctrlKey || e.altKey || (t && t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]'))) return;
      const s = keyState.current;
      // Menu ouvert : aucun raccourci ne joue un coup derrière lui.
      if (s.menu) return;
      if (e.key === 'Escape' && s.swapping) { setSwap(null); setEnds(null); return; }
      if (e.key === 'Escape' && s.selected.length) { setSelected([]); return; }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.shiftKey && t && t.closest('.hand-cards')) {
        const cards = [...document.querySelectorAll<HTMLButtonElement>('.hand-cards .pcard--hand')];
        const i = cards.indexOf(t.closest('.pcard--hand') as HTMLButtonElement);
        const next = cards[Math.min(cards.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)))];
        if (next) { e.preventDefault(); next.focus(); }
        return;
      }
      if ((e.key === 'p' || e.key === 'P') && s.canDraw) { e.preventDefault(); draw('deck'); return; }
      if (e.key === 'Enter' && s.primary && !(t && t.closest('button, a'))) { e.preventDefault(); s.primary.run(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gestureBtn = <GestureButton mine={net.gestures[room.you]} canHurry={!myTurn && !vote} />;
  // Quelqu'un tape sur la table : elle tremble un instant.
  const knock = Object.values(net.gestures).some((g) => g.kind === 'toc' || g.kind === 'non') ? ' is-knocked' : '';
  const gestureLive = <div className="mb-visually-hidden" aria-live="polite">{said && `${game.players.find((p) => p.id === said.from)?.name ?? ''} écrit : ${said.text}. `}{Object.entries(net.gestures).filter(([id]) => id !== room.you).map(([id, g]) => `${game.players.find((p) => p.id === id)?.name ?? ''} : ${GESTURE_NAMES[g.kind]}`).join('. ')}</div>;
  const pts = handPoints(game.hand);
  const announce = vote ? 'Le paquet est vide : vote pour arrêter la manche ou continuer' : myTurn ? 'À toi de jouer' : requested ? `Tu as demandé le ${buyCard}` : askers.length ? `${askersText} ${askers.length > 1 ? 'veulent' : 'veut'} acheter le ${wantedCard}` : canBuy ? `Tu peux acheter le ${buyCard}` : '';

  const slot = (id: CardId, lift: number) => {
    const on = selected.includes(id);
    const y = on ? -lift : fresh.includes(id) ? -lift / 2 : 0;
    return (
      <span key={id} className="flat__slot">
        <HandCard id={id} selected={on} fresh={fresh.includes(id)} disabled={false} held={order.heldId === id} {...order.bind(id)} onPick={() => { if (!order.wasDragged()) toggle(id); }}
          onDouble={drew && on && (!card(id).joker || onlyJokers) ? () => discard(id) : undefined}
          style={{ transform: y ? `translateY(${y}px)` : undefined, zIndex: order.heldId === id ? 50 : undefined }} />
      </span>
    );
  };
  const meldEl = (m: Meld) => {
                        const owner = m.owner === room.you ? 'Toi' : (room.players.find((p) => p.id === m.owner)?.name ?? '?');
                        const inner = <MiniRow ids={m.cards} />;
                        const picking = !!swapFrom && swap!.picking;
                        const from = swapFrom?.id === m.id;
                        return canAdd && (!picking || swapTargets.includes(m))
                          ? <button key={m.id} type="button" className={`meld${from ? ' is-from' : ''}`} aria-label={picking ? `Placer le joker dans la combinaison ${de(owner)} : ${m.cards.map((id) => card(id).aria).join(', ')}` : `Ajouter ta sélection à la combinaison ${de(owner)}`} onClick={() => touchMeld(m)}>{inner}</button>
                          : <div key={m.id} className={`meld${from ? ' is-from' : ''}`}>{inner}</div>;
  };
  const buyMeter = game.buyEndsAt !== null && (
                          <div className="buy-meter" role="img" aria-label={buySecs ? `Achat attribué dans ${buySecs} secondes` : 'Achat attribué après la pioche'}>
                            <span key={game.buyEndsAt} style={{ animation: `drain ${BUY_WINDOW_MS}ms linear forwards`, animationDelay: `-${Math.max(0, BUY_WINDOW_MS - (game.buyEndsAt - Date.now()))}ms` }} />
                          </div>
  );
  const pilesEl = (
                  <div className="piles">
                    <div className="pile-slot">
                      <button type="button" className={`deck${canDraw ? ' is-live' : ''}`} aria-label={`Piocher une carte, ${game.deckCount} restantes`} disabled={!canDraw} onClick={() => draw('deck')}>
                        <span aria-hidden="true" className="deck__back" />
                      </button>
                      <span className="label on-felt" style={{ paddingTop: 6 }}>Pioche · {game.deckCount}</span>
                    </div>
                    <div className="pile-slot">
                      {top
                        ? <PileCard id={top} label={`Prendre le ${card(top).short}`} disabled={!canTake} live={canTake || canBuy} onClick={() => draw('discard')} />
                        : <span className="pile-empty" />}
                      <span className="label on-felt" style={{ paddingTop: 6 }}>{askers.length ? `Achat${buySecs ? ` · ${buySecs} s` : ''}` : canBuy ? 'À acheter' : 'Défausse'}</span>
                    </div>
                  </div>
  );
  /** Version courte de l'état du tour, pour tous les écrans. */
  function flatCopy(): [string, string] {
    if (vote) return [vote.mine === null ? 'Paquet vide : on arrête ?' : status, voteHint];
    if (choosing) return [status, 'Il gardera ensuite ce sens, jusqu’à l’as.'];
    if (notice && !myTurn) return [notice, ''];
    if (!myTurn && !selected.length) {
      if (requested) return [`Achat du ${buyCard} demandé`, buySecs ? `Réponse dans ${buySecs} s` : `Réponse quand ${active.name} aura pioché`];
      if (canBuy) return [`Acheter le ${buyCard} ?`, `+2 cartes en main. ${plural(me.achats, 'achat')} restant${me.achats > 1 ? 's' : ''}.`];
      if (activeAway) return [`Connexion perdue : ${active.name}`, canSkip ? 'Le jeu pioche et défausse à sa place.' : 'L’hôte peut passer son tour.'];
      return [`Au tour ${de(active.name)}`, askers.length ? `${askersText} ${askers.length > 1 ? 'veulent' : 'veut'} le ${wantedCard}.` : me.laid ? '' : 'Prépare ton objectif en attendant.'];
    }
    if (swapFrom && one) {
      if (swap!.picking) return ['Où va le joker ?', 'Touche une combinaison entourée.'];
      return [`Mettre le ${one.short} à la place du joker ?`, swapTargets.length > 1 ? 'Tu choisis ensuite où va le joker.' : `Le joker ira dans ${swapFrom.type === 'suite' ? 'la suite' : 'le brelan'} ${swapTargets[0].cards.map((id) => card(id).short).join(' ')}.`];
    }
    if (one) {
      if (one.joker && !onlyJokers) return ['Un joker ne se défausse pas', me.laid && drew ? 'Touche une combinaison à compléter.' : 'Ajoute des cartes pour former une combinaison.'];
      return [`${one.short} choisi`, drew && me.laid ? 'Défausse-le, ou touche une combinaison.' : drew ? 'Défausse-le, ou ajoute des cartes.' : 'Ajoute des cartes pour former une combinaison.'];
    }
    if (selected.length) return me.laid ? [`${selected.length} cartes choisies`, canAdd ? 'Touche une combinaison à compléter.' : ''] : [status, ''];
    if (canDraw) return ['À toi de jouer', askers.length ? `${askersText} ${askers.length > 1 ? 'veulent' : 'veut'} le ${wantedCard} : tu es prioritaire.` : top ? `Pioche, ou prends le ${card(top).short}.` : 'Pioche une carte.'];
    if (!me.laid && allStaged) return ['Objectif complet', 'Pose-le maintenant.'];
    return ['À toi de jouer', me.laid ? 'Choisis une carte à défausser ou à ajouter.' : 'Choisis une combinaison, ou la carte à défausser.'];
  }

  const [say, more] = flatCopy();
  const FLAT_LABELS: Partial<Record<ActionKey, string>> = {
    lay: 'Poser l’objectif', stage: 'Valider', discard: one ? `Défausser ${one.short}` : 'Défausser', take: top ? `Prendre ${card(top).short}` : 'Prendre',
    buy: `${askers.length ? 'Me joindre' : `Acheter ${buyCard}`} (+2 cartes)`, swap: 'Déplacer le joker', add: one ? `Ajouter ${one.short}` : 'Ajouter',
  };
  const label = (a: Action) => (a.key === 'cancel' && requested ? 'Renoncer' : FLAT_LABELS[a.key] ?? a.label);
  const menuBtn = (
    <span className="flat__menu-btn">
      <IconButton icon={<MenuIcon />} label={unread ? `Menu, ${plural(unread, 'nouveau message', 'nouveaux messages')}` : 'Menu'} variant="text" color="ink" aria-expanded={menu} onClick={() => (menu ? setMenu(false) : openMenu())} />
      {unread > 0 && <span className="flat__dot" aria-hidden="true" />}
    </span>
  );
  const sideEl = (
    <div role="group" aria-label="Actions du tour" className="flat__side">
      <div className="flat__say">
        <span className="flat__status" role="status">{say}</span>
        {/* Couché, faute de place, l'aide se limite à l'achat demandé et au joker déplacé. */}
        {more && (!flat || !!swapFrom || choosing || !!vote || (requested && !selected.length)) && <span className="flat__hint">{more}</span>}
        {flat && buyMeter}
        {secs !== null && (myTurn || !flat) && <span className={`timer${secs <= 10 ? ' is-low' : ''}`} aria-label={`${secs} secondes restantes`}>{secs} s</span>}
      </div>
      <div className="flat__buttons">
        {!me.laid && selected.length > 0 && !drew && canStage && !choosing && !vote && <OutlinedButton onClick={() => stage()}>Valider</OutlinedButton>}
        {shown.map((a) => a === primary
          ? <FilledButton key={a.key} color={flat || upright ? 'olive' : undefined} onClick={a.run}>{label(a)}{dock && (a.key === 'draw' ? <kbd className="kbd-hint">P</kbd> : a === keyPrimary ? <kbd className="kbd-hint">Entrée</kbd> : null)}</FilledButton>
          : a.key === 'cancel' && !requested
            ? <IconButton key={a.key} icon="close" label={a.label} variant="outlined" onClick={a.run} />
            : <OutlinedButton key={a.key} onClick={a.run}>{label(a)}</OutlinedButton>)}
      </div>
    </div>
  );
  const menuEl = (
    <Header net={net} context={`Manche ${game.roundIdx + 1} / ${ROUNDS.length}`} alert={vote ? 'Vote en cours' : myTurn ? 'À toi de jouer' : canBuy ? `Achat possible : le ${buyCard}` : null}
      menu={({ tools, leave, modals }) => (
        <FlatMenu dock={dock} open={menu} onClose={() => setMenu(false)} tab={tab} onTab={setTab} unread={unread} alert={dock ? '' : announce} leave={leave} modals={modals}
          panels={[
            <MenuScores game={game} you={room.you} hand={pts} buys={buysLeft} />,
            <MenuLog game={game} you={room.you} clock={clock} />,
            <MenuChat room={room} text={draft} setText={setDraft} open={menu && tab === CHAT_TAB} />,
            <div className="menu-settings">
              <div className="menu-settings__tiles">
                <Tool icon={Icon.sort} text={SORT_TABS[sort].label} label={`Ordre de la main : ${SORT_TABS[sort].label.toLowerCase()}. Changer le tri`} onClick={() => setSort((sort + 1) % SORT_TABS.length)} />
                <Tool icon={sound ? Icon.soundOn : Icon.soundOff} text={sound ? 'Son activé' : 'Son coupé'} label="Effets sonores" pressed={sound} onClick={toggleSound} />
                {tools}
              </div>
              <FeltPicker />
              {dock && <p className="keys"><kbd>P</kbd> piocher · <kbd>Entrée</kbd> action principale · <kbd>Échap</kbd> désélectionner · double-clic sur une carte choisie pour la défausser</p>}
              <div className="label menu-settings__room">Salle {room.code}{connection(net)}</div>
            </div>,
          ]} />
      )} />
  );

  // Téléphone couché : tout tient à l'écran, le reste passe dans le menu.
  if (flat) {
    return (
      <div className="flat" style={{ zoom }}>
        <CardMotion game={game} you={room.you} zoom={zoom} />
        <div className="flat__game" {...(menu ? { inert: '' } : {})}>
          <h1 className="mb-visually-hidden">Manche {game.roundIdx + 1} sur {ROUNDS.length} : {round.goal}</h1>
          <div className="mb-visually-hidden" aria-live="polite">{announce}</div>
          {gestureLive}
          <div className="mb-visually-hidden" aria-live="polite">{order.moved}</div>

          <section aria-label="Ta main" className="flat__hand hand-cards">
            {handIds.map((id) => slot(id, 10))}
          </section>

          <section aria-label="Table de jeu" className={`flat__table${knock}`}>
            <div className="flat__bar">
              {gestureBtn}
              {menuBtn}
            </div>
            <div className="flat__band">
              {[1, 2, 3].map((k) => <FlatSeat key={at(k).id} room={room} p={at(k)} active={game.activeId === at(k).id} move={lastMove(game, at(k), now, 5000)} gesture={net.gestures[at(k).id]} said={said?.from === at(k).id ? said : null} />)}
            </div>
            <div className="flat__melds" tabIndex={game.melds.some((m) => m.owner !== room.you) ? 0 : -1} role="group" aria-label="Combinaisons des autres joueurs">
              {[1, 2, 3].map((k) => (
                <div key={at(k).id} className="flat__own">{game.melds.filter((m) => m.owner === at(k).id).map((m) => meldEl(m))}</div>
              ))}
            </div>
            <div className="flat__center">
              <div className="flat__mine" role="group" aria-label={me.laid ? 'Tes combinaisons' : `Ton objectif : ${round.goal}`}>
                {me.laid ? myMelds.map((m) => meldEl(m)) : defs.map((d, i) => {
                  const g = staged[i];
                  const kind = d.type === 'suite' ? 'Suite' : 'Brelan';
                  return g
                    ? <button key={i} type="button" className="flat__goal is-done" onClick={() => unstage(i)} aria-label={`${kind} préparé : ${g.map((id) => card(id).short).join(' ')}. Remettre en main`}>
                        <span className="flat__goal-name">{kind} <span aria-hidden="true">×</span></span><MiniRow ids={g} />
                      </button>
                    : <span key={i} className="flat__goal"><span className="flat__goal-name">{kind}</span><span className="flat__goal-empty">{d.joker ? 'joker possible' : 'sans joker'}</span></span>;
                })}
              </div>
              {pilesEl}
              {sideEl}
            </div>
            {askFs && (
              <div className="flat__ask" role="note">
                <span className="sm">{fs.kind === 'install' ? `Pour jouer sans les barres : ${INSTALL_HELP.charAt(0).toLowerCase()}${INSTALL_HELP.slice(1)}` : 'Masquer les barres du téléphone pour mieux voir la table ?'}</span>
                {fs.kind === 'native' && <FilledButton size="sm" onClick={() => { answerFs(); fs.toggle(); }}>Plein écran</FilledButton>}
                <TextButton size="sm" color="ink" onClick={answerFs}>{fs.kind === 'install' ? 'Compris' : 'Plus tard'}</TextButton>
              </div>
            )}
          </section>
        </div>

        {menuEl}
      </div>
    );
  }

  // PC en fenêtre et tablette : la table ronde sur un fond clair. Téléphone droit : une ligne par joueur, plein tapis.
  // Le même contenu, placé par styles.css ; rien ne défile.
  const rows = upright && handIds.length > 7 ? [handIds.slice(0, Math.ceil(handIds.length / 2)), handIds.slice(Math.ceil(handIds.length / 2))] : [handIds];
  return (
    <div className={`tt ${upright ? 'tt--droit' : 'tt--ronde'}${dock && menu ? ' is-docked' : ''}`}>
      <CardMotion game={game} you={room.you} zoom={1} />
      <div className="tt__game" {...(menu && !dock ? { inert: '' } : {})}>
        <div className="mb-visually-hidden" aria-live="polite">{announce}</div>
        {gestureLive}
        <div className="mb-visually-hidden" aria-live="polite">{order.moved}</div>

        <div className="tt__bar">
          <h1>Manche {game.roundIdx + 1} sur {ROUNDS.length} <small>{round.goal}</small></h1>
          {gestureBtn}
          {dock && fs.kind && <IconButton icon={<FullscreenIcon on={fs.on} />} label={fs.label} variant="text" color="ink" onClick={fs.toggle} />}
          {menuBtn}
        </div>

        <section aria-label="Table de jeu" className="tt__rim">
          <div className={`tt__felt${knock}`}>
            {[1, 2, 3].map((k) => {
              const p = at(k), melds = game.melds.filter((m) => m.owner === p.id);
              return (
                <div key={p.id} className={`tt__seat tt__seat--${k}`}>
                  <FlatSeat room={room} p={p} active={game.activeId === p.id} move={lastMove(game, p, now, 5000)} gesture={net.gestures[p.id]} said={said?.from === p.id ? said : null} />
                  {melds.length > 0 && <div className="tt__melds" tabIndex={0} role="group" aria-label={`Combinaisons ${de(p.name)}`}>{melds.map((m) => meldEl(m))}</div>}
                </div>
              );
            })}
            <div className="tt__piles">{pilesEl}{buyMeter}</div>
          </div>
        </section>

        <div className="tt__goals" role="group" aria-label={me.laid ? 'Tes combinaisons' : `Ton objectif : ${round.goal}`}>
          <p>{me.laid ? 'Tes combinaisons' : <>Ton objectif <span>· {buysLeft}</span></>}</p>
          <div className="tt__goal-list">
            {me.laid ? myMelds.map((m) => meldEl(m)) : defs.map((d, i) => {
              const g = staged[i];
              const kind = d.type === 'suite' ? 'Suite' : 'Brelan';
              return g
                ? <button key={i} type="button" className="tt__goal is-done" onClick={() => unstage(i)} aria-label={`${kind} préparé : ${g.map((id) => card(id).short).join(' ')}. Remettre en main`}><MiniRow ids={g} /><span aria-hidden="true">×</span></button>
                : <span key={i} className="tt__goal">{kind}<small>{d.joker ? 'joker possible' : 'sans joker'}</small></span>;
            })}
          </div>
        </div>

        <section aria-label="Ta main" className="tt__hand hand-cards">
          {rows.map((row, i) => <div key={i} className="tt__row">{row.map((id) => slot(id, upright ? 10 : 14))}</div>)}
        </section>

        {sideEl}
      </div>
      {menuEl}
    </div>
  );
}

/** Pourquoi une sélection ne forme ni suite ni brelan. */
function whyInvalid(ids: CardId[]): string {
  const cs = ids.map(card).filter((c) => !c.joker);
  if (ids.length < 3) return 'Il faut au moins 3 cartes : un brelan (3 ou 4), une suite (4 ou plus)';
  const suits = new Set(cs.map((c) => c.suit));
  const ranks = new Set(cs.map((c) => c.rank));
  if (ranks.size === 1) return 'Un brelan a 3 ou 4 cartes de couleurs différentes';
  if (suits.size > 1) return 'Une suite est d’une seule couleur, un brelan d’une seule valeur';
  if (ids.length < 4) return 'Une suite demande au moins 4 cartes';
  return 'Ces cartes ne se suivent pas : il manque une carte, ou il y en a une en double';
}

/** Dernier coup d'un adversaire, affiché quelques secondes à côté de son siège. */
function lastMove(game: GameView, p: PlayerView, now: number, ms = 9000): { at: number; text: string } | null {
  const l = game.log.find((x) => x.who === p.id);
  if (!l || now - l.at > ms) return null;
  const text = l.text.startsWith(p.name + ' ') ? l.text.slice(p.name.length + 1) : l.text;
  return { at: l.at, text };
}

function Move({ move }: { move: { at: number; text: string } | null }) {
  if (!move) return null;
  return <span key={move.at} className="move-bubble xs">{move.text}</span>;
}

/** Adversaire sur une ligne : nom, cartes en main, objectif posé. */
function FlatSeat({ room, p, active, move, gesture, said }: { said: { at: number; text: string } | null; room: RoomView; p: PlayerView; active: boolean; move: { at: number; text: string } | null; gesture: NetState['gestures'][string] | undefined }) {
  const away = room.players.find((x) => x.id === p.id)?.connected === false;
  return (
    <div data-seat={p.id} className={`flat__seat${active ? ' is-active' : ''}`}>
      <Avatar name={p.name} size={24} decorative />
      <span className="flat__name">{p.name}</span>
      <span className="flat__count">{away ? 'Déconnecté' : <><span aria-hidden="true">{p.count}</span><span className="mb-visually-hidden">{plural(p.count, 'carte')}</span></>}</span>
      {p.laid && <span className="flat__laid">Posé</span>}
      {gesture ? <GestureBubble g={gesture} /> : said ? <span key={`m${said.at}`} className="move-bubble move-bubble--chat xs">{said.text}</span> : <Move move={move} />}
    </div>
  );
}
