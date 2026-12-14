import { useEffect } from 'react';

const DEFAULT_TITLE = 'Barengan.id — Patungan Langganan Digital Aman & Transparan';

function upsertMeta(attrName, attrValue, content) {
  let element = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (element) element.remove();
    return;
  }
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function upsertCanonical(href) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Mengelola tag SEO dinamis (<title>, meta description, Open Graph, canonical, robots)
 * secara native menggunakan useEffect tanpa react-helmet-async.
 */
export default function DynamicSeo({
  title,
  description = 'Patungan langganan akun digital premium berbasis pre-order yang aman, transparan, dan otomatis di Barengan.id.',
  ogTitle,
  ogDescription,
  ogImage,
  image,
  slug,
  canonical,
  noindex = false,
}) {
  useEffect(() => {
    const resolvedTitle = title
      ? title.includes('Barengan.id')
        ? title
        : `${title} | Barengan.id`
      : DEFAULT_TITLE;

    const resolvedImage = ogImage || image || '';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const resolvedCanonical = noindex
      ? ''
      : canonical ||
        (slug && origin
          ? `${origin}/products/${encodeURIComponent(slug)}`
          : typeof window !== 'undefined'
            ? `${origin}${window.location.pathname}`
            : '');

    document.title = resolvedTitle;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:title', ogTitle || resolvedTitle);
    upsertMeta('property', 'og:description', ogDescription || description);
    upsertMeta('property', 'og:image', resolvedImage);
    upsertMeta('property', 'og:url', resolvedCanonical);
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    upsertCanonical(resolvedCanonical);
  }, [title, description, ogTitle, ogDescription, ogImage, image, slug, canonical, noindex]);

  return null;
}
