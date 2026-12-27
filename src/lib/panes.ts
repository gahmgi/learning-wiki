// Side panes on wide screens: fold with the header buttons, resize by dragging the pane edge.
// Widths and folded state persist in localStorage; the inline head script in astro.config.mjs
// applies them before first paint so the layout does not jump.

type Side = 'left' | 'right';

const root = document.documentElement;
const KEY = { left: { w: 'wiki-left-w', off: 'wiki-left-off' }, right: { w: 'wiki-right-w', off: 'wiki-right-off' } };
const LIMITS = { left: { min: 200, max: 480 }, right: { min: 220, max: 520 } };
const MIN_CONTENT = 520; // keep the reading column usable while dragging
const SNAP_OFF = 140; // dragging narrower than this folds the pane
const LABEL = {
	left: { fold: '왼쪽 목록 접기', open: '왼쪽 목록 펼치기' },
	right: { fold: '오른쪽 정보 접기', open: '오른쪽 정보 펼치기' },
};

const store = {
	get: (k: string) => {
		try {
			return localStorage.getItem(k);
		} catch {
			return null;
		}
	},
	set: (k: string, v: string | null) => {
		try {
			v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
		} catch {}
	},
};

const isOff = (side: Side) => root.hasAttribute(`data-${side}-off`);
// Defaults are px in wiki.css, so the custom property always parses as pixels.
const currentWidth = (side: Side) =>
	parseFloat(getComputedStyle(root).getPropertyValue(`--wiki-${side}-w`)) || 280;

function syncControls() {
	for (const side of ['left', 'right'] as Side[]) {
		const off = isOff(side);
		const label = off ? LABEL[side].open : LABEL[side].fold;
		document.querySelectorAll<HTMLButtonElement>(`.wiki-pane-toggle[data-pane="${side}"]`).forEach((b) => {
			b.setAttribute('aria-label', label);
			b.title = label;
			b.setAttribute('aria-pressed', String(!off));
		});
		const h = document.querySelector<HTMLElement>(`.wiki-resizer.${side}`);
		if (h) h.setAttribute('aria-valuenow', String(Math.round(currentWidth(side))));
	}
}

function setOff(side: Side, off: boolean) {
	root.toggleAttribute(`data-${side}-off`, off);
	store.set(KEY[side].off, off ? '1' : null);
	fitToWindow();
}

function clampWidth(side: Side, px: number) {
	const other: Side = side === 'left' ? 'right' : 'left';
	const otherW = isOff(other) ? 0 : currentWidth(other);
	const room = window.innerWidth - otherW - MIN_CONTENT;
	return Math.max(LIMITS[side].min, Math.min(LIMITS[side].max, room, px));
}

// A width saved on a large monitor can squeeze the text on a smaller window. Narrow it for this
// window only; the saved value stays, so the wide layout returns on the large monitor.
function fitToWindow() {
	for (const side of ['left', 'right'] as Side[]) {
		const saved = parseFloat(store.get(KEY[side].w) ?? '');
		if (!saved || isOff(side)) continue;
		root.style.setProperty(`--wiki-${side}-w`, `${saved}px`);
		root.style.setProperty(`--wiki-${side}-w`, `${Math.round(clampWidth(side, saved))}px`);
	}
	syncControls();
}

function setWidth(side: Side, px: number | null) {
	if (px === null) {
		root.style.removeProperty(`--wiki-${side}-w`);
		store.set(KEY[side].w, null);
	} else {
		const w = Math.round(clampWidth(side, px));
		root.style.setProperty(`--wiki-${side}-w`, `${w}px`);
		store.set(KEY[side].w, String(w));
	}
	syncControls();
}

function makeHandle(side: Side) {
	const h = document.createElement('div');
	h.className = `wiki-resizer ${side}`;
	h.tabIndex = 0;
	h.setAttribute('role', 'separator');
	h.setAttribute('aria-orientation', 'vertical');
	h.setAttribute('aria-label', side === 'left' ? '왼쪽 목록 폭' : '오른쪽 정보 폭');
	h.setAttribute('aria-valuemin', String(LIMITS[side].min));
	h.setAttribute('aria-valuemax', String(LIMITS[side].max));
	h.title = '끌어서 폭 조절 · 두 번 눌러 기본 폭';

	h.addEventListener('pointerdown', (e) => {
		if (e.button !== 0) return;
		e.preventDefault();
		h.setPointerCapture(e.pointerId);
		root.setAttribute('data-resizing', '');
		const move = (ev: PointerEvent) => {
			const raw = side === 'left' ? ev.clientX : window.innerWidth - ev.clientX;
			if (raw < SNAP_OFF) return; // fold on release instead of jittering
			root.style.setProperty(`--wiki-${side}-w`, `${Math.round(clampWidth(side, raw))}px`);
		};
		const up = (ev: PointerEvent) => {
			h.removeEventListener('pointermove', move);
			h.removeEventListener('pointerup', up);
			h.removeEventListener('pointercancel', up);
			root.removeAttribute('data-resizing');
			const raw = side === 'left' ? ev.clientX : window.innerWidth - ev.clientX;
			if (raw < SNAP_OFF) {
				setOff(side, true);
				return;
			}
			setWidth(side, currentWidth(side));
		};
		h.addEventListener('pointermove', move);
		h.addEventListener('pointerup', up);
		h.addEventListener('pointercancel', up);
	});
	h.addEventListener('dblclick', () => setWidth(side, null));
	h.addEventListener('keydown', (e) => {
		const step = e.shiftKey ? 48 : 16;
		const grow = side === 'left' ? 'ArrowRight' : 'ArrowLeft';
		const shrink = side === 'left' ? 'ArrowLeft' : 'ArrowRight';
		if (e.key === grow) setWidth(side, currentWidth(side) + step);
		else if (e.key === shrink) setWidth(side, currentWidth(side) - step);
		else if (e.key === 'Enter') setOff(side, true);
		else if (e.key === 'Home') setWidth(side, null);
		else return;
		e.preventDefault();
	});
	document.body.append(h);
}

if (!document.querySelector('.wiki-resizer')) {
	makeHandle('left');
	makeHandle('right');
	document.addEventListener('click', (e) => {
		const b = (e.target as Element | null)?.closest?.<HTMLButtonElement>('.wiki-pane-toggle');
		if (!b) return;
		const side = b.dataset.pane as Side;
		setOff(side, !isOff(side));
	});
	window.addEventListener('resize', fitToWindow);
	fitToWindow();
}
