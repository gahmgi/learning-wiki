// Left list: split "제목 - 부제" (or "제목: 부제") so the subtitle can sit on its own quiet line.
// The subtitle travels as an attribute and styles/panes.css draws it; the page title itself is untouched.
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import type { StarlightRouteData } from '@astrojs/starlight/route-data';

type Entry = StarlightRouteData['sidebar'][number];

const SPLIT = /^(.{2,}?)(?:\s+-\s+|:\s+)(.{2,})$/;

function split(entries: Entry[]) {
	for (const entry of entries) {
		if (entry.type === 'group') {
			split(entry.entries);
			continue;
		}
		const parts = SPLIT.exec(entry.label);
		if (!parts) continue;
		entry.label = parts[1];
		entry.attrs = { ...entry.attrs, 'data-sub': parts[2] };
	}
}

export const onRequest = defineRouteMiddleware((context) => split(context.locals.starlightRoute.sidebar));
