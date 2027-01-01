// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Portability: static output to dist/ only. No host-specific files (netlify.toml, _redirects, _headers).
// Redirects live here so any static host serves them the same way (Cloudflare Pages since 2026-12-01, Netlify before).
// The wiki lives under /wiki/ so a homepage can take / later without breaking published links.

// One place for the public origin: sitemap, canonical, and the structured data below all read it.
const SITE = 'https://wiki.aboutlog.app';

const CATEGORIES = [
	{ label: '파이프라인', dir: 'pipeline' },
	{ label: '도구', dir: 'tools' },
	{ label: '법·정책', dir: 'law-policy' },
	{ label: '조직·직무', dir: 'org-roles' },
	{ label: '디자인', dir: 'design' },
	{ label: '코칭', dir: 'coaching' },
	{ label: '스크랩', dir: 'scraps' },
	{ label: '정기 레터', dir: 'letters' },
];

// Show a category only once it has at least one page, so the sidebar never lists empty sections.
const hasPages = (dir) => {
	const path = fileURLToPath(new URL(`./src/content/docs/wiki/${dir}`, import.meta.url));
	return existsSync(path) && readdirSync(path).some((f) => /\.mdx?$/.test(f));
};

// Site-wide structured data. Starlight has no field for this, so it goes in through `head`.
// Each article carries its own Article block from src/components/PageTitle.astro.
const SITE_LD = JSON.stringify({
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	name: 'loglab study wiki',
	alternateName: '학습 위키',
	url: `${SITE}/wiki/`,
	inLanguage: 'ko',
	description: '공부한 것을 표와 흐름으로 정리해 두는 개인 위키입니다.',
});

export default defineConfig({
	// Cloudflare Pages project learning-wiki, custom domain since 2026-12-01 (old Netlify magical-druid-50492b redirects here).
	site: SITE,
	output: 'static',
	redirects: { '/': '/wiki/' },
	integrations: [
		starlight({
			title: 'loglab study wiki',
			favicon: '/favicon.svg',
			defaultLocale: 'root',
			locales: { root: { label: '한국어', lang: 'ko' } },
			// Link previews and structured data (2026-12-03). Starlight emits og:title/og:url but no og:image,
			// so the 1200x630 image in public/ is attached here. Same picture for every page; per-page pictures
			// would need a Head override and a build check.
			head: [
				{ tag: 'meta', attrs: { property: 'og:image', content: `${SITE}/og-image.png` } },
				{ tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
				{ tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
				{
					tag: 'meta',
					attrs: { property: 'og:image:alt', content: 'loglab study wiki. 공부한 것을 표와 흐름으로 정리해 두는 개인 위키' },
				},
				{ tag: 'script', attrs: { type: 'application/ld+json' }, content: SITE_LD },
				// Restore side pane widths and folded state before first paint (see src/lib/panes.ts).
				{
					tag: 'script',
					content: `(()=>{try{const s=localStorage,r=document.documentElement;for(const k of ['left','right']){const w=s.getItem('wiki-'+k+'-w');if(w)r.style.setProperty('--wiki-'+k+'-w',w+'px');if(s.getItem('wiki-'+k+'-off')==='1')r.setAttribute('data-'+k+'-off','')}}catch(e){}})();`,
				},
			],
			customCss: [
				'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css',
				'@fontsource/ibm-plex-mono/400.css',
				'@fontsource/ibm-plex-mono/500.css',
				'./src/styles/wiki.css',
				'./src/styles/panes.css',
			],
			components: {
				MarkdownContent: './src/components/PageMeta.astro',
				PageTitle: './src/components/PageTitle.astro',
				PageSidebar: './src/components/PageSidebar.astro',
				SiteTitle: './src/components/SiteTitle.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			pagination: false,
			routeMiddleware: './src/lib/sidebar.ts',
			// Categories read in 가나다 order whatever order they are listed in above.
			sidebar: CATEGORIES.filter((c) => hasPages(c.dir)).sort((a, b) => a.label.localeCompare(b.label, 'ko')).map((c) => ({
				label: c.label,
				items: [{ autogenerate: { directory: `wiki/${c.dir}` } }],
			})),
		}),
	],
});
