import './ds';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { watchNotch } from './notch';
import { fastTaps } from './tap';
import { unlockSound } from './sound';

watchNotch();
unlockSound();
fastTaps();

createRoot(document.getElementById('root')!).render(<App />);
