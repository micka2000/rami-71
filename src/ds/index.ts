// Mickaël Brousse Design System (MBDS), copié depuis le Claude Design du projet.
// Ne pas modifier les fichiers de ds/mbds à la main : les recopier depuis le design system.
import './react-global';
import './mbds/components/bundle.js';
import './mbds/tokens.css';
import './mbds/components/bundle.css';
import type { ComponentType } from 'react';

type C = ComponentType<any>;
interface MBDSComponents {
  FilledButton: C; TonalButton: C; OutlinedButton: C; TextButton: C; ElevatedButton: C; IconButton: C;
  TextField: C; Select: C; Checkbox: C; Radio: C; Switch: C; Slider: C; Chip: C;
  Toast: C; Tooltip: C; Progress: C; Modal: C; Tabs: C; Badge: C; Avatar: C; Icon: C;
}

export const MBDS = (window as unknown as { MBDS: MBDSComponents }).MBDS;
export const { FilledButton, TonalButton, OutlinedButton, TextButton, IconButton, TextField, Chip, Switch, Toast, Progress, Modal, Tabs, Badge, Avatar } = MBDS;
