import './ds';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { watchNotch } from './notch';
import { fastTaps } from './tap';
import { unlockSound } from './sound';
import { watchInstall } from './install';

watchNotch();
unlockSound();
fastTaps();
watchInstall();

createRoot(document.getElementById('root')!).render(<App />);
