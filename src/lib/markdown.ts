// Plain Markdown version of a learning page, for pasting into an AI chat or fetching by URL.
// Served at <page>.md (src/pages/wiki/[...slug].md.ts) and copied by the button in PageTitle.astro.
// The wiki's visual parts become ordinary Markdown. A part this file does not know stops the build,
// so a new component can never leak raw JSX into the copied text.
import { pageInfo } from './meta';

type Props = Record<string, any>;

const assets = import.meta.glob<{ src: string }>('/src/assets/**/*.{webp,png,jpg,jpeg,svg,avif}', {
	eager: true,
	import: 'default',
});

const cell = (s: string) => String(s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const caption = (p: Props) => (p.caption ? `**${p.caption}**\n\n` : '');

const PARTS: Record<string, (p: Props, children: string) => string> = {
	SummaryCard: (p, children) =>
		[`**${p.title}**`, (p.points ?? []).map((t: string, i: number) => `${i + 1}. ${t}`).join('\n'), children]
			.filter(Boolean)
			.join('\n\n'),
	CompareTable: (p) =>
		caption(p) +
		[p.columns, p.columns.map(() => '---'), ...p.rows].map((r: string[]) => `| ${r.map(cell).join(' | ')} |`).join('\n'),
	StepFlow: (p) =>
		caption(p) +
		p.steps
			.map((s: Props, i: number) => {
				const owner = [s.owner, s.human && '사람 판단'].filter(Boolean).join(' · ');
				return `${i + 1}. **${s.title}**${owner ? ` (${owner})` : ''}${s.detail ? `: ${s.detail}` : ''}`;
			})
			.join('\n'),
	Aside: (p, children) => `> **${p.title ?? '참고'}**: ${children.replace(/\s*\n\s*/g, ' ')}`,
	figure: (_, children) => children,
	img: (p) => `![${p.alt ?? ''}](${p.src})`,
	figcaption: (_, children) => children,
};

// Reads one JSX element starting at src[at] === '<'. Attribute values are this repo's own literals.
function readElement(src: string, at: number, vars: Props, where: string): { text: string; end: number } {
	const fail = (why: string): never => {
		throw new Error(`[markdown] ${where}: ${why} (${JSON.stringify(src.slice(at, at + 60))})`);
	};
	const name = /^<([A-Za-z][\w.]*)/.exec(src.slice(at))?.[1] ?? fail('태그를 읽지 못했습니다');
	const render = PARTS[name] ?? fail(`<${name}>을 Markdown으로 바꾸는 규칙이 없습니다. src/lib/markdown.ts의 PARTS에 더하세요`);
	const props: Props = {};
	let i = at + 1 + name.length;
	for (;;) {
		while (/\s/.test(src[i] ?? '')) i++;
		if (src.startsWith('/>', i)) return { text: render(props, ''), end: i + 2 };
		if (src[i] === '>') break;
		const key = /^[\w-]+/.exec(src.slice(i))?.[0] ?? fail('속성을 읽지 못했습니다');
		i += key.length;
		if (src[i] !== '=') {
			props[key] = true;
			continue;
		}
		i++;
		if (src[i] === '"' || src[i] === "'") {
			const close = src.indexOf(src[i], i + 1);
			props[key] = src.slice(i + 1, close);
			i = close + 1;
		} else {
			const start = i + 1;
			let depth = 0;
			let quote = '';
			for (; i < src.length; i++) {
				const c = src[i];
				if (quote) {
					if (c === '\\') i++;
					else if (c === quote) quote = '';
				} else if (c === '"' || c === "'" || c === '`') quote = c;
				else if (c === '{') depth++;
				else if (c === '}' && --depth === 0) break;
			}
			props[key] = new Function(...Object.keys(vars), `return (${src.slice(start, i)});`)(...Object.values(vars));
			i++;
		}
	}
	const closeTag = `</${name}>`;
	const close = src.indexOf(closeTag, i);
	if (close < 0) fail('닫는 태그가 없습니다');
	return { text: render(props, convert(src.slice(i + 1, close), vars, where).trim()), end: close + closeTag.length };
}

// Walks the MDX body line by line; code fences pass through untouched.
function convert(src: string, vars: Props, where: string): string {
	let out = '';
	let i = 0;
	let fence = '';
	while (i < src.length) {
		const eol = src.indexOf('\n', i);
		const end = eol < 0 ? src.length : eol + 1;
		const line = src.slice(i, end);
		const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
		if (mark && (!fence || mark.startsWith(fence))) fence = fence ? '' : mark;
		else if (!fence && /^\s*<[A-Za-z]/.test(line) && !/^\s*<https?:/.test(line)) {
			const el = readElement(src, src.indexOf('<', i), vars, where);
			// Siblings inside a figure sit on neighbouring lines; keep them as separate paragraphs.
			out += `${el.text}\n\n`;
			i = el.end;
			while (src[i] === '\n') i++;
			continue;
		}
		out += line;
		i = end;
	}
	return out;
}

export function pageMarkdown(entry: { id: string; body?: string; data: Props }, site: URL): string {
	const { learned, status, sources } = pageInfo(entry);
	const vars: Props = {};
	const body = (entry.body ?? '')
		.replace(/^import\s+(\w+|\{[^}]*\})\s+from\s+'([^']+)';?[ \t]*\n/gm, (_, name, path) => {
			const asset = path.includes('/assets/') && assets[`/src/assets/${path.split('/assets/')[1]}`];
			if (asset) vars[name] = { ...asset, src: new URL(asset.src, site).href };
			return '';
		})
		.trim();
	const text = convert(body, vars, entry.id)
		.replace(/\]\((\/[^)\s]*)/g, (_, path) => `](${new URL(path, site).href}`)
		.replace(/\n{3,}/g, '\n\n')
		.trim();
	const head = [`- 주소: ${new URL(`/${entry.id}/`, site).href}`];
	if (learned) head.push(`- 정리한 날: ${learned}`);
	if (status) head.push(`- 정리 상태: ${status}`);
	const refs = sources.map(
		(s, i) => `${i + 1}. ${s.url ? `[${s.title}](${s.url})` : s.title}${s.note ? ` - ${s.note}` : ''}`,
	);
	return [`# ${entry.data.title}`, entry.data.description, head.join('\n'), text, '## 출처', refs.join('\n')]
		.filter(Boolean)
		.join('\n\n')
		.concat('\n');
}
