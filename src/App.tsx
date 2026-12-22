import { useCallback, useEffect } from 'react';
import { Toast } from './ds';
import { clearNotice, useNet } from './net';
import { loadSounds } from './sound';
import { useLatestVersion } from './update';
import { Home } from './screens/Home';
import { Table } from './screens/Table';
import { Results } from './screens/Results';

/** Temps d'affichage d'une notification : 4 s au moins, 400 ms par mot + 2,5 s pour finir de lire. */
function readingTime(n: { title?: string; message?: string }) {
  const words = `${n.title ?? ''} ${n.message ?? ''}`.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4000, words * 400 + 2500);
}

export function App() {
  const net = useNet();
  const room = net.room;
  const game = room?.game;
  useLatestVersion(net.role === 'idle');
  // Après le premier affichage, pour que les sons soient prêts dès le premier tour.
  useEffect(() => { const t = setTimeout(loadSounds, 800); return () => clearTimeout(t); }, []);

  let screen;
  if (!room || !game) screen = <Home net={net} />;
  else if (game.status === 'playing') screen = <Table net={net} room={room} game={game} />;
  else screen = <Results net={net} room={room} game={game} />;

  const n = net.notice;
  const noticeId = n?.id;
  const close = useCallback(() => { if (noticeId) clearNotice(noticeId); }, [noticeId]);
  // Invité qui a perdu l'hôte (parti dans une autre appli) : la partie est en pause, pas terminée.
  const host = room?.players.find((p) => p.id === room.hostId);
  const paused = net.role === 'guest' && net.status === 'closed' && !!room;
  return (
    <>
      {paused && (
        <div role="status" className="pause-bar">
          <strong className="label">Partie en pause</strong>
          <span className="sm">{host ? `${host.name} (l’hôte) s’est absenté.` : 'L’hôte s’est absenté.'} La partie reprend toute seule dès son retour.</span>
        </div>
      )}
      {screen}
      {n && (
        <div className="toast-host">
          <Toast key={n.id} variant={n.variant} title={n.title} message={n.message} duration={readingTime(n)} onClose={close} />
        </div>
      )}
    </>
  );
}
