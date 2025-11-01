import type { Handler } from '@netlify/functions';

// Super lightweight OG image (SVG) generator (avoid heavy deps) - usage: /og?title=...
export const handler: Handler = async (event) => {
  const url = new URL(event.rawUrl);
  const title = (url.searchParams.get('title') || 'ChainVerse').slice(0,120);
  const subtitle = url.searchParams.get('subtitle') || 'Crypto Education & Insights';
  const bg = '#0d0f16';
  const svg = `<?xml version="1.0" encoding="UTF-8"?><svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6366f1" />
        <stop offset="50%" stop-color="#8b5cf6" />
        <stop offset="100%" stop-color="#ec4899" />
      </linearGradient>
      <style>
        .t { font-family: 'Segoe UI', 'Inter', sans-serif; fill: white; }
        .title { font-size: 62px; font-weight: 700; }
        .subtitle { font-size: 30px; fill: #cbd5e1; }
      </style>
    </defs>
    <rect width="1200" height="630" rx="40" fill="${bg}" />
    <rect x="40" y="40" width="1120" height="550" rx="32" fill="url(#g)" fill-opacity="0.07" />
    <text x="80" y="260" class="t title">${title.replace(/&/g,'&amp;')}</text>
    <text x="80" y="330" class="t subtitle">${subtitle.replace(/&/g,'&amp;')}</text>
    <text x="80" y="560" class="t subtitle" font-size="22" fill="#64748b">chainverse.io</text>
  </svg>`;
  return { statusCode: 200, headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' }, body: svg };
};
