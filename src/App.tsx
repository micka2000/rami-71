import { useCallback } from 'react';
import { Toast } from './ds';
import { clearNotice, useNet } from './net';
import { Home } from './screens/Home';
import { Table } from './screens/Table';
import { Results } from './screens/Results';

export function App() {
  const net = useNet();
  const room = net.room;
  const game = room?.game;

  let screen;
  if (!room || !game) screen = <Home net={net} />;
  else if (game.status === 'playing') screen = <Table net={net} room={room} game={game} />;
  else screen = <Results net={net} room={room} game={game} />;

  const n = net.notice;
  const noticeId = n?.id;
  const close = useCallback(() => { if (noticeId) clearNotice(noticeId); }, [noticeId]);
  return (
    <>
      {screen}
      {n && (
        <div style={{ position: 'fixed', right: 'var(--space-6)', bottom: 'var(--space-6)', zIndex: 'var(--z-toast)' as unknown as number, maxWidth: 420 }}>
          <Toast key={n.id} variant={n.variant} title={n.title} message={n.message} duration={4000} onClose={close} />
        </div>
      )}
    </>
  );
}
