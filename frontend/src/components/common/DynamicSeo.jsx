import { useEffect } from 'react';

const DEFAULT_TITLE = 'Barengan.id — Patungan Langganan Digital Aman & Transparan';

function upsertMeta(attrName, attrValue, content) {
  let element = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content || '');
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
  canonical,
  noindex = false,
}) {
  useEffect(() => {
    const resolvedTitle = title
      ? title.includes('Barengan.id')
        ? title
        : `${title} | Barengan.id`
      : DEFAULT_TITLE;

    document.title = resolvedTitle;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', ogTitle || resolvedTitle);
    upsertMeta('property', 'og:description', ogDescription || description);
    if (ogImage) {
      upsertMeta('property', 'og:image', ogImage);
    }
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
    upsertCanonical(canonical);
  }, [title, description, ogTitle, ogDescription, ogImage, canonical, noindex]);

  return null;
}
