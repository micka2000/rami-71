import './ds';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { watchNotch } from './notch';

watchNotch();

createRoot(document.getElementById('root')!).render(<App />);
