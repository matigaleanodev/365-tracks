import config from '../deploy/production.json';

const { apiBaseUrl, siteUrl } = config;

const securityHeaders = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const playerCsp = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  'frame-src https://open.spotify.com',
  "base-uri 'none'",
  "form-action 'none'",
  'frame-ancestors https://x.com https://*.x.com https://twitter.com https://*.twitter.com',
].join('; ');

const briefCache = 'public, max-age=60';
const spotifyId = /^[A-Za-z0-9]{22}$/;
const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );

function isCalendarDate(date) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}

function notFound(method) {
  return new Response(method === 'HEAD' ? null : 'Not found', {
    status: 404,
    headers: {
      ...securityHeaders,
      'Cache-Control': 'no-store',
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}

async function publishedTrack(date) {
  // UTC fija la misma visibilidad pública para todos los lectores de tarjetas.
  // La API aplica el corte editorial. Solo se valida el formato y la fecha del objeto devuelto.
  try {
    const response = await fetch(`${apiBaseUrl.replace(/\/$/, '')}/tracks/${date}?timezone=UTC`, {
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return null;
    const { data } = await response.json();
    if (
      data?.date !== date ||
      typeof data.spotifyTrackId !== 'string' ||
      !spotifyId.test(data.spotifyTrackId) ||
      ![data.title, data.artist, data.album].every(
        (value) => typeof value === 'string' && value.trim(),
      ) ||
      !Number.isInteger(data.releaseYear)
    ) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function coverImage(coverUrl) {
  if (typeof coverUrl === 'string' && URL.canParse(coverUrl)) {
    const url = new URL(coverUrl);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  }
  return `${siteUrl}/social-card.png`;
}

function editionPage(asset, track, method) {
  if (!asset.ok || typeof track?.descriptionEn !== 'string' || !track.descriptionEn.trim()) {
    return asset;
  }
  const headers = new Headers(asset.headers);
  // Los validadores del index.html original no describen los metadatos por edición.
  for (const header of ['ETag', 'Last-Modified', 'Content-Length']) headers.delete(header);
  headers.set('Cache-Control', briefCache);
  const response = new Response(asset.body, { status: asset.status, headers });
  if (method === 'HEAD') return response;

  const editionUrl = `${siteUrl}/tracks/${track.date}`;
  const title = `${track.title} · ${track.artist} (${track.releaseYear})`;
  const image = coverImage(track.coverUrl);
  const imageAlt = `${track.album} album cover by ${track.artist}`;
  const tags = [
    ['property', 'og:type', 'music.song'],
    ['property', 'og:url', editionUrl],
    ['property', 'og:title', title],
    ['property', 'og:description', track.descriptionEn],
    ['property', 'og:image', image],
    ['property', 'og:image:alt', imageAlt],
    ['name', 'twitter:card', 'player'],
    ['name', 'twitter:site', '@daywave365'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', track.descriptionEn],
    ['name', 'twitter:image', image],
    ['name', 'twitter:image:alt', imageAlt],
    ['name', 'twitter:player', `${siteUrl}/player/${track.date}`],
    ['name', 'twitter:player:width', '1280'],
    ['name', 'twitter:player:height', '800'],
  ];
  const markup = tags
    .map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`)
    .join('');
  const oldTags = [
    ...tags.map(([attribute, key]) => `meta[${attribute}="${key}"]`),
    ...['type', 'width', 'height'].map((key) => `meta[property="og:image:${key}"]`),
  ];
  const rewriter = new HTMLRewriter();
  for (const selector of oldTags) {
    rewriter.on(selector, { element: (tag) => tag.remove() });
  }
  return rewriter
    .on('head', { element: (head) => head.append(markup, { html: true }) })
    .transform(response);
}

function playerPage(track, method) {
  const title = escapeHtml(`${track.title} by ${track.artist}`);
  const src = `https://open.spotify.com/embed/track/${track.spotifyTrackId}?utm_source=generator`;
  const body = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Daywave player</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}iframe{display:block;border:0;width:100%;height:100%}</style>
</head>
<body>
  <iframe title="Spotify: ${title}" src="${src}" allow="clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>
</body>
</html>`;
  return new Response(method === 'HEAD' ? null : body, {
    headers: {
      ...securityHeaders,
      'Content-Security-Policy': playerCsp,
      'Cache-Control': briefCache,
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const { method } = request;
    if (method !== 'GET' && method !== 'HEAD') return notFound(method);

    if (pathname === '/player' || pathname.startsWith('/player/')) {
      const date = /^\/player\/([^/]+)\/?$/.exec(pathname)?.[1];
      const track = isCalendarDate(date) ? await publishedTrack(date) : null;
      return track ? playerPage(track, method) : notFound(method);
    }

    // Lo que no resuelven los assets conserva el fallback de Angular para rutas sin extensión.
    if (/\.[^/]*$/.test(pathname)) return notFound(method);
    const asset = env.ASSETS.fetch(new URL('/', request.url), { method });
    const date = /^\/tracks\/([^/]+)\/?$/.exec(pathname)?.[1];
    if (!isCalendarDate(date)) return asset;
    const [page, track] = await Promise.all([asset, publishedTrack(date)]);
    return editionPage(page, track, method);
  },
};
