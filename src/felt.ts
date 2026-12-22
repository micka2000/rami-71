import { useSyncExternalStore } from 'react';

/** Couleur du tapis : un choix personnel, gardé sur l'appareil. Les teintes sont dans styles.css. */
export const FELTS = [
  { id: 'bleu', name: 'Bleu' },
  { id: 'vert', name: 'Vert billard' },
  { id: 'bordeaux', name: 'Bordeaux' },
  { id: 'nuit', name: 'Nuit' },
] as const;
export type Felt = (typeof FELTS)[number]['id'];

const KEY = 'rami71-tapis';
const listeners = new Set<() => void>();

function read(): Felt {
  try {
    const v = localStorage.getItem(KEY);
    return FELTS.find((f) => f.id === v)?.id ?? 'bleu';
  } catch { return 'bleu'; }
}
let felt = read();
document.documentElement.dataset.tapis = felt;

export function setFelt(id: Felt) {
  felt = id;
  document.documentElement.dataset.tapis = id;
  try { localStorage.setItem(KEY, id); } catch { /* navigation privée */ }
  listeners.forEach((l) => l());
}
export function useFelt(): Felt {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => felt);
}
