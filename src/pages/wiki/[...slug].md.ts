// Static Markdown twin of every learning page: /wiki/tools/foo/ -> /wiki/tools/foo.md
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { pageMarkdown } from '../../lib/markdown';

export async function getStaticPaths() {
	const pages = await getCollection('docs', (e) => e.id.startsWith('wiki/') && e.data.page !== 'hub');
	return pages.map((entry) => ({ params: { slug: entry.id.slice('wiki/'.length) }, props: { entry } }));
}

export const GET: APIRoute = ({ props, site }) =>
	new Response(pageMarkdown(props.entry, site!), { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
