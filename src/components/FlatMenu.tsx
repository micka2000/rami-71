import { useEffect, useRef, type ReactNode } from 'react';
import { IconButton, Tabs } from '../ds';

const TABS = [{ label: 'Scores' }, { label: 'Journal' }, { label: 'Discussion' }];
export const CHAT_TAB = 2;

/**
 * Menu du téléphone couché : tout ce qui n'a pas la place à l'écran.
 * Il reste monté une fois fermé, pour garder un message commencé.
 */
export function FlatMenu({ open, onClose, tab, onTab, alert, panels, tools }: {
  open: boolean; onClose: () => void; tab: number; onTab: (i: number) => void; alert: string; panels: ReactNode[]; tools: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('.flat-menu__close')?.focus();
    const onKey = (e: KeyboardEvent) => {
      // Une fenêtre ouverte par-dessus (règles, quitter) se ferme d'abord.
      if (e.key === 'Escape' && !box.current?.querySelector('.mb-modal')) close.current();
    };
    // En phase de capture : on regarde avant que la fenêtre du dessus ne se ferme.
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, [open]);
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="Menu de la partie" className="flat-menu" hidden={!open}>
      <button type="button" className="flat-menu__veil" tabIndex={-1} aria-label="Fermer le menu et revenir à la table" onClick={onClose} />
      <div className="flat-menu__panel">
        <div className="flat-menu__head">
          <Tabs variant="primary" label="Menu de la partie" tabs={TABS} active={tab} onChange={onTab} />
          <IconButton className="flat-menu__close" icon="close" label="Fermer le menu" variant="text" color="ink" onClick={onClose} />
        </div>
        {alert && <span className="label flat-menu__alert" role="status">{alert}</span>}
        <div className="flat-menu__main">{panels.map((p, i) => <div key={i} hidden={i !== tab}>{p}</div>)}</div>
        <div className="flat-menu__tools">{tools}</div>
      </div>
    </div>
  );
}
