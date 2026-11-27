// The one module that talks to the backend: headless WordPress at /cms (public wp/v2 REST, read-only).
import { decodeHTML } from 'entities';
import type { Metadata } from 'next';
import { SITE } from './site';

export const CMS = 'https://geauxai.tech/cms';
const REST = `${CMS}/wp-json/wp/v2`;

export const CONTACT_FORM = {
  feedbackPath: '/cms/wp-json/contact-form-7/v1/contact-forms/5/feedback',
  formId: 5,
  version: '6.2.6',
  honeypot: 'your_website',
};

export class BackendError extends Error {}

async function get<T>(path: string): Promise<{ data: T; total: number; pages: number }> {
  const url = `${REST}${path}`;
  let res: Response;
  try {
    res = await fetch(url, { cache: 'no-store', headers: { accept: 'application/json' } });
  } catch (e) {
    throw new BackendError(`WordPress unreachable for ${url}: ${(e as Error).message}`);
  }
  if (!res.ok) throw new BackendError(`WordPress answered ${res.status} for ${url}`);
  const data = (await res.json()) as T;
  return { data, total: Number(res.headers.get('x-wp-total') ?? 0), pages: Number(res.headers.get('x-wp-totalpages') ?? 1) };
}

export const text = (s: string | undefined | null) => decodeHTML(String(s ?? ''));
const stripTags = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
export const plain = (html: string | undefined | null) => text(stripTags(String(html ?? '')));

type Rendered = { rendered: string };
type WPSize = { source_url: string; width: number; height: number };
type WPMedia = { source_url: string; alt_text?: string; media_details?: { width?: number; height?: number; sizes?: Record<string, WPSize> } };
type Yoast = {
  title?: string;
  description?: string;
  og_title?: string;
  og_description?: string;
  og_image?: { url: string; width?: number; height?: number }[];
  schema?: unknown;
};
type WPItem = {
  id: number;
  slug: string;
  date: string;
  title: Rendered;
  content: Rendered;
  excerpt: Rendered;
  categories?: number[];
  yoast_head_json?: Yoast;
  _embedded?: { 'wp:featuredmedia'?: WPMedia[]; 'wp:term'?: { id: number; name: string; slug: string; taxonomy: string }[][] };
};

export type Image = { src: string; alt: string; width?: number; height?: number; srcSet?: string };

// Every resized copy with the same shape as the original (skips WordPress's square thumbnail crop).
function srcSetOf(media: WPMedia): string | undefined {
  const d = media.media_details;
  if (!d?.width || !d?.height || !d.sizes) return undefined;
  const ratio = d.width / d.height;
  const list = Object.values(d.sizes)
    .filter((s) => s.width && s.height && Math.abs(s.width / s.height - ratio) < 0.02)
    .sort((a, b) => a.width - b.width)
    .filter((s, i, all) => i === 0 || s.width !== all[i - 1].width)
    .map((s) => `${s.source_url} ${s.width}w`);
  return list.length > 1 ? list.join(', ') : undefined;
}
export type Entry = {
  id: number;
  slug: string;
  date: string;
  title: string;
  html: string;
  excerpt: string;
  image?: Image;
  categories: { name: string; slug: string }[];
  seo: Yoast;
};

function toEntry(item: WPItem): Entry {
  const media = item._embedded?.['wp:featuredmedia']?.[0];
  const terms = (item._embedded?.['wp:term'] ?? []).flat().filter((t) => t?.taxonomy === 'category');
  return {
    id: item.id,
    slug: item.slug,
    date: item.date,
    title: text(item.title?.rendered),
    html: item.content?.rendered ?? '',
    excerpt: plain(item.excerpt?.rendered),
    image: media?.source_url
      ? { src: media.source_url, alt: text(media.alt_text), width: media.media_details?.width, height: media.media_details?.height, srcSet: srcSetOf(media) }
      : undefined,
    categories: terms.map((t) => ({ name: text(t.name), slug: t.slug })),
    seo: item.yoast_head_json ?? {},
  };
}

/** A planned page. Missing from the API is an error, not a blank page. */
export async function getPage(slug: string): Promise<Entry> {
  const { data } = await get<WPItem[]>(`/pages?slug=${encodeURIComponent(slug)}&_embed=wp:featuredmedia`);
  if (!data.length) throw new BackendError(`Planned page "${slug}" is missing from WordPress`);
  return toEntry(data[0]);
}

export async function getPosts(page = 1, perPage = 9): Promise<{ posts: Entry[]; pages: number }> {
  const { data, pages } = await get<WPItem[]>(`/posts?per_page=${perPage}&page=${page}&_embed=wp:featuredmedia,wp:term`);
  return { posts: data.map(toEntry), pages };
}

export async function getPost(slug: string): Promise<Entry | null> {
  const { data } = await get<WPItem[]>(`/posts?slug=${encodeURIComponent(slug)}&_embed=wp:featuredmedia,wp:term`);
  return data.length ? toEntry(data[0]) : null;
}

// Yoast points canonical/permalinks at /cms/...; the public site lives at the root.
const toSite = (s: string) =>
  s.replace(/https:\/\/geauxai\.tech\/cms\/(?!wp-content|wp-json|wp-includes)/g, `${SITE.url}/`).replace(/https:\/\/geauxai\.tech\/cms(?=["/]|$)/g, SITE.url);

/** Branded 1200×630 card for pages that have no picture of their own. */
export const SHARE_IMAGE = `${SITE.url}/og-default.jpg`;

export function seoMetadata(entry: Entry, path: string): Metadata {
  const y = entry.seo;
  const title = text(y.title) || `${entry.title} | ${SITE.name}`;
  const description = text(y.description) || entry.excerpt;
  const image = y.og_image?.[0]?.url ?? entry.image?.src ?? SHARE_IMAGE;
  const url = `${SITE.url}${path}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title: text(y.og_title) || title,
      description: text(y.og_description) || description,
      url,
      siteName: SITE.name,
      locale: 'en_US',
      type: path.startsWith('/insights/') ? 'article' : 'website',
      images: [{ url: image }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

/** Yoast JSON-LD with permalinks moved to the public site; safe to embed in a script tag. */
export function jsonLd(entry: Entry): string | null {
  if (!entry.seo.schema) return null;
  return toSite(JSON.stringify(entry.seo.schema)).replace(/</g, '\\u003c');
}
