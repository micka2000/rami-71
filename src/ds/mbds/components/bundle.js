/* @ds-bundle: {"format":4,"namespace":"MBDS","components":[{"name":"FilledButton"},{"name":"TonalButton"},{"name":"OutlinedButton"},{"name":"TextButton"},{"name":"ElevatedButton"},{"name":"IconButton"},{"name":"TextField"},{"name":"Select"},{"name":"Checkbox"},{"name":"Radio"},{"name":"Switch"},{"name":"Slider"},{"name":"Chip"},{"name":"Toast"},{"name":"Tooltip"},{"name":"Progress"},{"name":"Modal"},{"name":"Tabs"},{"name":"Badge"},{"name":"Avatar"},{"name":"ProjectCard"},{"name":"ProfileCard"},{"name":"GlassCard"},{"name":"GlassButton"},{"name":"GlassBadge"},{"name":"GlassInput"},{"name":"GlassNavbar"},{"name":"GlassModal"},{"name":"Icon"}]} */
/* Mickaël Brousse Design System: React components (React 18, classic script, no JSX).
   Styles: components/bundle.css (mb- classes). Types: components/index.d.ts.
   Every visual value comes from tokens.css or bundle.css: no colour is written here. */
(function () {
  'use strict';
  var React = window.React;
  var h = React.createElement;
  var useState = React.useState, useEffect = React.useEffect, useRef = React.useRef, useId = React.useId || function () { var r = useRef('mb-' + Math.random().toString(36).slice(2, 9)); return r.current; };

  function cx() { var out = []; for (var i = 0; i < arguments.length; i++) { if (arguments[i]) out.push(arguments[i]); } return out.join(' '); }
  function omit(obj, keys) { var o = {}; for (var k in obj) { if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) o[k] = obj[k]; } return o; }
  /* controlled-or-uncontrolled state */
  function useControlled(value, defaultValue, onChange) {
    var s = useState(defaultValue); var isCtl = value !== undefined;
    return [isCtl ? value : s[0], function (v) { if (!isCtl) s[1](v); if (onChange) onChange(v); }];
  }

  /* ── Icons: one stroke style (2px, round caps), currentColor ── */
  var PATHS = {
    add: [['line', { x1: 12, y1: 5, x2: 12, y2: 19 }], ['line', { x1: 5, y1: 12, x2: 19, y2: 12 }]],
    arrow: [['line', { x1: 5, y1: 12, x2: 19, y2: 12 }], ['polyline', { points: '12 5 19 12 12 19' }]],
    send: [['path', { d: 'M22 2 11 13' }], ['path', { d: 'M22 2 15 22l-4-9-9-4 20-7z' }]],
    edit: [['path', { d: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' }], ['path', { d: 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' }]],
    share: [['circle', { cx: 18, cy: 5, r: 3 }], ['circle', { cx: 6, cy: 12, r: 3 }], ['circle', { cx: 18, cy: 19, r: 3 }], ['line', { x1: 8.59, y1: 13.51, x2: 15.42, y2: 17.49 }], ['line', { x1: 15.41, y1: 6.51, x2: 8.59, y2: 10.49 }]],
    heart: [['path', { d: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z' }]],
    check: [['polyline', { points: '20 6 9 17 4 12' }]],
    chevron: [['polyline', { points: '6 9 12 15 18 9' }]],
    close: [['line', { x1: 18, y1: 6, x2: 6, y2: 18 }], ['line', { x1: 6, y1: 6, x2: 18, y2: 18 }]],
    calendar: [['rect', { x: 3, y: 4, width: 18, height: 18, rx: 2 }], ['line', { x1: 16, y1: 2, x2: 16, y2: 6 }], ['line', { x1: 8, y1: 2, x2: 8, y2: 6 }], ['line', { x1: 3, y1: 10, x2: 21, y2: 10 }]],
    download: [['path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }], ['polyline', { points: '7 10 12 15 17 10' }], ['line', { x1: 12, y1: 15, x2: 12, y2: 3 }]],
    pin: [['path', { d: 'M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z' }], ['circle', { cx: 12, cy: 10, r: 3 }]]
  };
  function Icon(props) {
    var parts = PATHS[props.name] || [];
    return h('svg', { viewBox: '0 0 24 24', width: props.size || 16, height: props.size || 16, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': props.label ? undefined : 'true', role: props.label ? 'img' : undefined, 'aria-label': props.label, focusable: 'false' },
      parts.map(function (p, i) { return h(p[0], Object.assign({ key: i }, p[1])); }));
  }
  function iconNode(icon) { return typeof icon === 'string' ? h(Icon, { name: icon }) : icon; }

  /* ── Actions ── */
  function Button(variant) {
    function B(props) {
      var size = props.size || 'md';
      var rest = omit(props, ['color', 'size', 'icon', 'trailingIcon', 'softDisabled', 'children', 'className', 'href']);
      var cls = cx('mb-btn', 'mb-btn--' + variant, 'mb-c-' + (props.color || 'blue'), size !== 'md' && 'mb-btn--' + size, props.softDisabled && 'mb-btn--soft', props.className);
      var kids = [props.icon && h(React.Fragment, { key: 'i' }, iconNode(props.icon)), h(React.Fragment, { key: 'c' }, props.children), props.trailingIcon && h(React.Fragment, { key: 't' }, iconNode(props.trailingIcon))];
      if (props.href) return h('a', Object.assign({ className: cls, href: props.href }, rest), kids);
      return h('button', Object.assign({ type: 'button', className: cls, 'aria-disabled': props.softDisabled ? 'true' : undefined }, rest, {
        onClick: props.softDisabled ? function (e) { e.preventDefault(); } : props.onClick }), kids);
    }
    B.displayName = variant.charAt(0).toUpperCase() + variant.slice(1) + 'Button';
    return B;
  }
  var FilledButton = Button('filled'), TonalButton = Button('tonal'), OutlinedButton = Button('outlined'), TextButton = Button('text'), ElevatedButton = Button('elevated');
  function IconButton(props) {
    var size = props.size || 'md', variant = props.variant === 'standard' ? 'text' : (props.variant || 'filled');
    var rest = omit(props, ['icon', 'label', 'variant', 'color', 'size', 'className']);
    return h('button', Object.assign({ type: 'button', 'aria-label': props.label, title: props.label, className: cx('mb-btn', 'mb-btn--icon', 'mb-btn--' + variant, 'mb-c-' + (props.color || 'blue'), size !== 'md' && 'mb-btn--' + size, props.className) }, rest), iconNode(props.icon));
  }

  /* ── Inputs ── */
  function Helper(props) {
    if (!props.text && !props.counter) return null;
    return h('div', { id: props.id, className: cx('mb-field__helper', props.error && 'mb-field__helper--error') }, h('span', null, props.text), props.counter);
  }
  function fieldClass(props, extra) {
    return cx('mb-field', 'mb-field--' + (props.variant || 'outlined'), props.error && 'mb-field--error', props.success && 'mb-field--success', props.disabled && 'mb-field--disabled', extra);
  }
  function TextField(props) {
    var id = useId(), helpId = id + '-help';
    var st = useControlled(props.value, props.defaultValue || '', props.onChange);
    var isArea = props.type === 'textarea';
    var helperText = props.error && props.errorText ? props.errorText : props.helper;
    var input = h(isArea ? 'textarea' : 'input', Object.assign({
      id: id, className: 'mb-field__input', value: st[0], placeholder: props.placeholder, disabled: props.disabled, required: props.required, maxLength: props.maxLength,
      rows: isArea ? (props.rows || 3) : undefined, type: isArea ? undefined : (props.type || 'text'),
      'aria-invalid': props.error ? 'true' : undefined, 'aria-describedby': helperText || props.maxLength ? helpId : undefined,
      onChange: function (e) { st[1](e.target.value); }
    }, props.inputProps || {}));
    return h('div', { className: cx('mb-field-wrap', props.className) },
      h('div', { className: fieldClass(props) },
        props.prefix && h('span', { className: 'mb-field__prefix' }, props.prefix),
        h('div', { style: { flex: 1, position: 'relative', display: 'flex' } },
          props.label && h('label', { htmlFor: id, className: 'mb-field__label' }, props.label, props.required && h('span', { className: 'mb-field__req', 'aria-hidden': 'true' }, '*')),
          input),
        props.suffix && h('span', { className: 'mb-field__suffix' }, props.suffix)),
      h(Helper, { id: helpId, text: helperText, error: props.error, counter: props.maxLength ? h('span', null, String(st[0]).length + '/' + props.maxLength) : null }));
  }
  function Select(props) {
    var id = useId(), helpId = id + '-help';
    var st = useControlled(props.value, props.defaultValue !== undefined ? props.defaultValue : (props.placeholder ? '' : (props.options[0] || {}).value), props.onChange);
    var helperText = props.error && props.errorText ? props.errorText : props.helper;
    return h('div', { className: cx('mb-field-wrap', props.className) },
      h('div', { className: fieldClass(props, 'mb-field--select') },
        props.label && h('label', { htmlFor: id, className: 'mb-field__label' }, props.label, props.required && h('span', { className: 'mb-field__req', 'aria-hidden': 'true' }, '*')),
        h('select', { id: id, className: 'mb-field__input', value: st[0], disabled: props.disabled, required: props.required, 'aria-invalid': props.error ? 'true' : undefined,
          'aria-describedby': helperText ? helpId : undefined, onChange: function (e) { st[1](e.target.value); } },
          props.placeholder && h('option', { value: '', disabled: true }, props.placeholder),
          (props.options || []).map(function (o) { return h('option', { key: o.value, value: o.value, disabled: o.disabled }, o.label); })),
        h('span', { className: 'mb-field__chev' }, h(Icon, { name: 'chevron', size: 18 }))),
      h(Helper, { id: helpId, text: helperText, error: props.error }));
  }
  function Checkbox(props) {
    var ref = useRef(null);
    var st = useControlled(props.checked, !!props.defaultChecked, props.onChange);
    useEffect(function () { if (ref.current) ref.current.indeterminate = !!props.indeterminate; }, [props.indeterminate]);
    return h('label', { className: cx('mb-check', props.indeterminate && 'mb-check--mixed', props.disabled && 'mb-check--disabled', props.className) },
      h('input', { ref: ref, type: 'checkbox', className: 'mb-visually-hidden', checked: !!st[0], disabled: props.disabled, 'aria-checked': props.indeterminate ? 'mixed' : undefined, onChange: function (e) { st[1](e.target.checked); } }),
      h('span', { className: 'mb-check__box' }, h(Icon, { name: 'check', size: 12 }), h('span', { className: 'mb-check__dash' })),
      h('span', null, props.label, props.description && h('span', { className: 'mb-choice__desc' }, props.description)));
  }
  function Radio(props) {
    var name = useId();
    var st = useControlled(props.value, props.defaultValue, props.onChange);
    return h('fieldset', { className: cx('mb-group', props.className) },
      props.label && h('legend', { className: 'mb-group__label' }, props.label),
      (props.options || []).map(function (o) {
        return h('label', { key: o.value, className: cx('mb-radio', o.disabled && 'mb-radio--disabled') },
          h('input', { type: 'radio', className: 'mb-visually-hidden', name: props.name || name, value: o.value, checked: st[0] === o.value, disabled: o.disabled, onChange: function () { st[1](o.value); } }),
          h('span', { className: 'mb-radio__ring' }),
          h('span', null, o.label, o.desc && h('span', { className: 'mb-choice__desc' }, o.desc)));
      }));
  }
  function Switch(props) {
    var id = useId();
    var st = useControlled(props.on, !!props.defaultOn, props.onChange);
    var sw = h('button', { type: 'button', role: 'switch', id: id, 'aria-checked': st[0] ? 'true' : 'false', 'aria-label': props.label ? undefined : props.ariaLabel, 'aria-labelledby': props.label ? id + '-l' : undefined, disabled: props.disabled,
      className: cx('mb-switch', props.size && props.size !== 'md' && 'mb-switch--' + props.size, props.color && props.color !== 'blue' && 'mb-switch--' + props.color), onClick: function () { st[1](!st[0]); } });
    if (!props.label) return sw;
    return h('span', { className: cx('mb-switch-row', props.disabled && 'mb-switch-row--disabled', props.className) }, sw,
      h('span', null, h('span', { id: id + '-l' }, props.label), props.description && h('span', { className: 'mb-choice__desc' }, props.description)));
  }
  function Slider(props) {
    var id = useId(), min = props.min !== undefined ? props.min : 0, max = props.max !== undefined ? props.max : 100;
    var st = useControlled(props.value, props.defaultValue !== undefined ? props.defaultValue : Math.round((min + max) / 2), props.onChange);
    var pct = ((st[0] - min) / (max - min)) * 100;
    var text = st[0] + (props.unit ? ' ' + props.unit : '');
    return h('div', { className: cx('mb-slider', props.color === 'olive' && 'mb-slider--olive', props.disabled && 'mb-slider--disabled', props.className) },
      h('div', { className: 'mb-slider__head' }, h('label', { htmlFor: id }, props.label), h('span', { className: 'mb-slider__value', 'aria-hidden': 'true' }, text)),
      h('input', { id: id, type: 'range', className: 'mb-slider__input', min: min, max: max, step: props.step || 1, value: st[0], disabled: props.disabled, 'aria-valuetext': text,
        style: { '--mb-pct': pct + '%' }, onChange: function (e) { st[1](Number(e.target.value)); } }));
  }
  function Chip(props) {
    var type = props.type || 'assist';
    var st = useControlled(props.selected, !!props.defaultSelected, props.onChange);
    if (type === 'input') {
      return h('span', { className: cx('mb-chip', props.elevated && 'mb-chip--elevated', props.className) }, props.icon && iconNode(props.icon), props.label,
        props.onRemove && h('button', { type: 'button', className: 'mb-chip__remove', 'aria-label': 'Retirer ' + props.label, disabled: props.disabled, onClick: props.onRemove,
          onKeyDown: function (e) { if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); props.onRemove(); } } }, h(Icon, { name: 'close', size: 14 })));
    }
    return h('button', { type: 'button', disabled: props.disabled, 'aria-pressed': type === 'filter' ? (st[0] ? 'true' : 'false') : undefined,
      className: cx('mb-chip', props.elevated && 'mb-chip--elevated', props.className),
      onClick: function (e) { if (type === 'filter') st[1](!st[0]); if (props.onClick) props.onClick(e); } },
      props.icon && iconNode(props.icon), props.label);
  }

  /* ── Feedback ── */
  var TOAST_ICON = { blue: '→', sky: 'i', olive: '★', ink: '✓' };
  function Toast(props) {
    var v = props.variant || 'blue';
    useEffect(function () { if (!props.duration || !props.onClose) return; var t = setTimeout(props.onClose, props.duration); return function () { clearTimeout(t); }; }, [props.duration, props.onClose]);
    return h('div', { role: 'status', 'aria-live': 'polite', className: cx('mb-toast', 'mb-toast--' + v, props.className) },
      h('span', { className: 'mb-toast__icon', 'aria-hidden': 'true' }, TOAST_ICON[v]),
      h('div', { className: 'mb-toast__body' }, h('div', { className: 'mb-toast__title' }, props.title), props.message && h('div', { className: 'mb-toast__msg' }, props.message)),
      props.onClose && h('button', { type: 'button', className: 'mb-toast__close', 'aria-label': 'Fermer', onClick: props.onClose }, '×'));
  }
  function Tooltip(props) {
    var id = useId(); var st = useState(!!props.open); var show = st[0], setShow = st[1];
    useEffect(function () { if (!show) return; function k(e) { if (e.key === 'Escape') setShow(false); } document.addEventListener('keydown', k); return function () { document.removeEventListener('keydown', k); }; }, [show]);
    var child = React.Children.only(props.children);
    return h('span', { className: 'mb-tooltip-wrap', onMouseEnter: function () { setShow(true); }, onMouseLeave: function () { setShow(!!props.open); }, onFocus: function () { setShow(true); }, onBlur: function () { setShow(!!props.open); } },
      React.cloneElement(child, { 'aria-describedby': id }),
      show && h('span', { id: id, role: 'tooltip', className: cx('mb-tooltip', 'mb-tooltip--' + (props.position || 'top'), 'mb-tooltip--' + (props.variant || 'dark')) }, props.label));
  }
  function Progress(props) {
    var color = props.color && props.color !== 'blue' ? props.color : null, pct = Math.round(Math.max(0, Math.min(1, props.value || 0)) * 100);
    var aria = { role: 'progressbar', 'aria-label': props.label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': props.indeterminate ? undefined : pct };
    if (props.kind === 'circular') {
      var size = props.size || 48, sw = props.strokeWidth || Math.max(4, Math.round(size / 13)), r = (size - sw) / 2, c = 2 * Math.PI * r;
      var dash = props.indeterminate ? c * 0.25 : c * pct / 100;
      return h('span', Object.assign({ className: cx('mb-ring', color && 'mb-ring--' + color, props.indeterminate && 'mb-ring--indeterminate', props.className) }, aria),
        h('svg', { width: size, height: size, viewBox: '0 0 ' + size + ' ' + size },
          h('circle', { className: 'mb-ring__track', cx: size / 2, cy: size / 2, r: r, fill: 'none', strokeWidth: sw }),
          h('circle', { className: 'mb-ring__bar', cx: size / 2, cy: size / 2, r: r, fill: 'none', strokeWidth: sw, strokeLinecap: 'round', strokeDasharray: dash + ' ' + c, transform: 'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')' })),
        !props.indeterminate && props.showValue !== false && h('span', { className: 'mb-ring__label', style: { fontSize: Math.round(size * 0.22) }, 'aria-hidden': 'true' }, pct + '%'));
    }
    return h('div', Object.assign({ className: cx('mb-progress', color && 'mb-progress--' + color, props.indeterminate && 'mb-progress--indeterminate', props.className), style: props.height ? { height: props.height, borderRadius: props.height } : undefined }, aria),
      h('div', { className: 'mb-progress__bar', style: props.indeterminate ? undefined : { width: pct + '%' } }));
  }
  /* shared dialog behaviour: Escape closes, focus moves in and returns */
  function useDialog(open, onClose, inline) {
    var ref = useRef(null);
    useEffect(function () {
      if (!open || inline) return;
      var prev = document.activeElement;
      var node = ref.current; var first = node && node.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (first) first.focus();
      function k(e) {
        if (e.key === 'Escape' && onClose) onClose();
        if (e.key === 'Tab' && node) {
          var f = node.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'); if (!f.length) return;
          var a = f[0], z = f[f.length - 1];
          if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
        }
      }
      document.addEventListener('keydown', k);
      return function () { document.removeEventListener('keydown', k); if (prev && prev.focus) prev.focus(); };
    }, [open, inline]);
    return ref;
  }
  function Modal(props) {
    var id = useId(); var ref = useDialog(props.open, props.onClose, props.inline);
    if (!props.open) return null;
    return h('div', { className: cx('mb-scrim', props.inline && 'mb-scrim--inline'), onMouseDown: function (e) { if (e.target === e.currentTarget && props.onClose) props.onClose(); } },
      h('div', { ref: ref, role: 'dialog', 'aria-modal': props.inline ? undefined : 'true', 'aria-labelledby': id, className: cx('mb-modal', props.className) },
        h('div', { className: 'mb-modal__head' }, h('h2', { id: id, className: 'mb-modal__title' }, props.title),
          props.onClose && h('button', { type: 'button', className: 'mb-modal__close', 'aria-label': 'Fermer', onClick: props.onClose }, '×')),
        h('div', { className: 'mb-modal__body' }, props.children),
        props.footer && h('div', { className: 'mb-modal__foot' }, props.footer)));
  }

  /* ── Navigation ── */
  function Tabs(props) {
    var base = useId(), tabs = props.tabs || [];
    var st = useControlled(props.active, props.defaultActive || 0, props.onChange);
    var refs = useRef([]);
    function onKey(e, i) {
      var n = tabs.length, j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % n; else if (e.key === 'ArrowLeft') j = (i - 1 + n) % n; else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = n - 1;
      if (j !== null) { e.preventDefault(); st[1](j); if (refs.current[j]) refs.current[j].focus(); }
    }
    return h('div', { className: cx('mb-tabs', 'mb-tabs--' + (props.variant || 'primary'), props.className) },
      h('div', { role: 'tablist', className: 'mb-tabs__list', 'aria-label': props.label },
        tabs.map(function (t, i) {
          var on = st[0] === i;
          return h('button', { key: t.label, ref: function (el) { refs.current[i] = el; }, type: 'button', role: 'tab', id: base + '-t' + i, 'aria-selected': on ? 'true' : 'false', 'aria-controls': base + '-p' + i,
            tabIndex: on ? 0 : -1, className: 'mb-tab', onClick: function () { st[1](i); }, onKeyDown: function (e) { onKey(e, i); } }, t.icon && iconNode(t.icon), t.label);
        })),
      tabs[st[0]] && tabs[st[0]].content !== undefined && h('div', { role: 'tabpanel', id: base + '-p' + st[0], 'aria-labelledby': base + '-t' + st[0], className: 'mb-tabs__panel', tabIndex: 0 }, tabs[st[0]].content));
  }

  /* ── Data display ── */
  function Badge(props) { return h('span', { className: cx('mb-badge', 'mb-badge--' + (props.variant || 'blue'), props.className) }, props.children); }
  function initials(name) { return (name || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); }
  function Avatar(props) {
    var size = props.size || 40;
    return h('span', { className: cx('mb-avatar', props.more && 'mb-avatar--more', props.className), style: { width: size, height: size, fontSize: Math.round(size * 0.32) }, role: props.src ? undefined : 'img', 'aria-label': props.src || props.decorative ? undefined : props.name },
      props.src ? h('img', { src: props.src, alt: props.decorative ? '' : props.name }) : (props.more || initials(props.name)));
  }
  var THUMBS = ['blue', 'olive', 'ink', 'sky'];
  function ProjectCard(props) {
    var p = props.project || {};
    var label = [p.type, p.year].filter(Boolean).join(' · ');
    return h(props.href ? 'a' : 'div', { href: props.href, className: cx('mb-project-card', props.className) },
      h('div', { className: cx('mb-project-card__thumb', 'mb-thumb--' + THUMBS[(props.index || 0) % THUMBS.length]), 'aria-hidden': 'true' }, h('span', null, p.abbr)),
      h('div', { className: 'mb-project-card__body' },
        label && h('div', { className: 'mb-project-card__label' }, label),
        h('div', { className: 'mb-project-card__title' }, p.title),
        (p.meta || p.desc) && h('div', { className: 'mb-project-card__meta' }, p.meta || p.desc)));
  }
  function ProfileCard(props) {
    var st = useControlled(props.followed, false, props.onFollow);
    var follow = h(st[0] ? OutlinedButton : FilledButton, { size: 'sm', 'aria-pressed': st[0] ? 'true' : 'false', onClick: function () { st[1](!st[0]); } }, st[0] ? 'Suivi ✓' : '+ Suivre');
    if (props.variant === 'compact') {
      return h('div', { className: cx('mb-profile', 'mb-profile--compact', props.className) }, h(Avatar, { name: props.name, src: props.src, size: 44, decorative: true }),
        h('div', { className: 'mb-profile__who' }, h('h3', { className: 'mb-profile__name' }, props.name), h('div', { className: 'mb-profile__role' }, props.role)), follow);
    }
    return h('div', { className: cx('mb-profile', props.className) },
      h('div', { className: 'mb-profile__banner' }),
      h('div', { className: 'mb-profile__avatar' }, h(Avatar, { name: props.name, src: props.src, size: 52, decorative: true })),
      h('div', { className: 'mb-profile__info' },
        h('h3', { className: 'mb-profile__name' }, props.name),
        h('div', { className: 'mb-profile__role' }, [props.role, props.location].filter(Boolean).join(' · ')),
        props.tags && h('div', { className: 'mb-profile__tags' }, props.tags.map(function (t) { return h('span', { key: t }, t); })),
        h('div', { className: 'mb-profile__actions' }, follow, props.onMessage !== null && h(OutlinedButton, { size: 'sm', onClick: props.onMessage }, 'Message'))));
  }

  /* ── Glass ── */
  function GlassCard(props) {
    return h('div', { className: 'mb-glass-card-wrap' }, props.glow && h('div', { className: 'mb-glow mb-glow--' + props.glow, 'aria-hidden': 'true' }),
      h('div', { className: cx('mb-glass', 'mb-glass-card', props.className), style: props.padding !== undefined ? { padding: props.padding } : undefined }, props.children));
  }
  function GlassButton(props) {
    var size = props.size || 'md';
    var rest = omit(props, ['variant', 'size', 'icon', 'children', 'className']);
    return h('button', Object.assign({ type: 'button', className: cx('mb-gbtn', props.variant && props.variant !== 'default' && 'mb-gbtn--' + props.variant, size !== 'md' && 'mb-gbtn--' + size, props.className) }, rest), props.icon && iconNode(props.icon), props.children);
  }
  function GlassBadge(props) { return h('span', { className: cx('mb-gbadge', props.color && props.color !== 'neutral' && 'mb-gbadge--' + props.color, props.className) }, props.children); }
  function GlassInput(props) {
    var id = useId(); var st = useControlled(props.value, props.defaultValue || '', props.onChange);
    return h('div', { className: props.className }, props.label && h('label', { htmlFor: id, className: 'mb-ginput-label' }, props.label),
      h('input', { id: id, className: 'mb-ginput', type: props.type || 'text', placeholder: props.placeholder, value: st[0], onChange: function (e) { st[1](e.target.value); } }));
  }
  function GlassNavbar(props) {
    var st = useControlled(props.active, props.defaultActive || 0, props.onChange);
    return h('nav', { 'aria-label': props.label || 'Navigation principale', className: cx('mb-glass', 'mb-gnav', props.fixed && 'mb-gnav--fixed', props.className) },
      h('span', { className: 'mb-gnav__mark', 'aria-hidden': 'true' }, props.mark || 'MB'),
      (props.links || []).map(function (l, i) {
        var link = typeof l === 'string' ? { label: l } : l;
        return h(link.href ? 'a' : 'button', { key: link.label, href: link.href, type: link.href ? undefined : 'button', className: 'mb-gnav__link', 'aria-current': st[0] === i ? 'page' : undefined, onClick: function () { st[1](i); } }, link.label);
      }));
  }
  function GlassModal(props) {
    var id = useId(); var ref = useDialog(props.open, props.onClose, props.inline);
    if (!props.open) return null;
    return h('div', { className: cx('mb-scrim', 'mb-scrim--glass', props.inline && 'mb-scrim--inline'), onMouseDown: function (e) { if (e.target === e.currentTarget && props.onClose) props.onClose(); } },
      h('div', { ref: ref, role: 'dialog', 'aria-modal': props.inline ? undefined : 'true', 'aria-labelledby': id, className: cx('mb-glass', 'mb-gmodal', props.className) },
        h('h2', { id: id, className: 'mb-gmodal__title' }, props.title, props.onClose && h('button', { type: 'button', className: 'mb-gmodal__close', 'aria-label': 'Fermer', onClick: props.onClose }, '×')),
        h('div', { className: 'mb-gmodal__body' }, props.children),
        props.footer && h('div', { className: 'mb-gmodal__foot' }, props.footer)));
  }

  window.MBDS = Object.assign(window.MBDS || {}, {
    FilledButton: FilledButton, TonalButton: TonalButton, OutlinedButton: OutlinedButton, TextButton: TextButton, ElevatedButton: ElevatedButton, IconButton: IconButton,
    TextField: TextField, Select: Select, Checkbox: Checkbox, Radio: Radio, Switch: Switch, Slider: Slider, Chip: Chip,
    Toast: Toast, Tooltip: Tooltip, Progress: Progress, Modal: Modal, Tabs: Tabs,
    Badge: Badge, Avatar: Avatar, ProjectCard: ProjectCard, ProfileCard: ProfileCard,
    GlassCard: GlassCard, GlassButton: GlassButton, GlassBadge: GlassBadge, GlassInput: GlassInput, GlassNavbar: GlassNavbar, GlassModal: GlassModal,
    Icon: Icon
  });
})();
