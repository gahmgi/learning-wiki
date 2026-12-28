// Left list, shared by both wikis. Two things happen here, before the sidebar is drawn:
// 1. Articles inside a category read newest first (learned / updated in the front matter). Same date: the
//    order Starlight gave (sidebar.order, then file name). A page without a date, such as an index, leads.
// 2. "제목 - 부제" (or "제목: 부제") is split so the subtitle can sit on its own quiet line. The subtitle
//    travels as an attribute and styles/panes.css draws it; the page title itself is untouched.
import { getCollection } from 'astro:content';
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import type { StarlightRouteData } from '@astrojs/starlight/route-data';

type Entry = StarlightRouteData['sidebar'][number];

const SPLIT = /^(.{2,}?)(?:\s+-\s+|:\s+)(.{2,})$/;

// "/wiki/tools/x/" -> "wiki/tools/x", the id of that page in the docs collection.
export const pathId = (path: string) => decodeURIComponent(path).replace(/^\/+|\/+$/g, '');

const dates = getCollection('docs').then(
	(docs) =>
		new Map(
			docs.map((doc) => {
				const data = doc.data as { learned?: Date; updated?: Date };
				return [doc.id, (data.learned ?? data.updated)?.getTime() ?? Infinity] as const;
			}),
		),
);

function arrange(entries: Entry[], dateOf: Map<string, number>) {
	const time = (entry: Entry) => (entry.type === 'link' ? (dateOf.get(pathId(entry.href)) ?? Infinity) : Infinity);
	for (const entry of entries) {
		if (entry.type === 'group') {
			// Infinity - Infinity is NaN, so compare instead of subtracting.
			entry.entries.sort((a, b) => (time(a) === time(b) ? 0 : time(a) < time(b) ? 1 : -1));
			arrange(entry.entries, dateOf);
			continue;
		}
		const parts = SPLIT.exec(entry.label);
		if (!parts) continue;
		entry.label = parts[1];
		entry.attrs = { ...entry.attrs, 'data-sub': parts[2] };
	}
}

export const onRequest = defineRouteMiddleware(async (context) => {
	arrange(context.locals.starlightRoute.sidebar, await dates);
});
