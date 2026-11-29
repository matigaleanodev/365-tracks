import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, afterEach, before, test } from 'node:test';
import { JSDOM } from 'jsdom';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import config from '../deploy/production.json' with { type: 'json' };

const site = config.siteUrl;
const date = '2027-01-05';
const track = {
  date,
  title: 'Song & <Test>',
  artist: 'Artist',
  album: 'Album "Name"',
  releaseYear: 1994,
  description: 'Esta nota en español se muestra en la aplicación.',
  descriptionEn: 'We picked it for the words "stay" and <return>.',
  coverUrl: 'https://i.scdn.co/image/album',
  spotifyTrackId: '4JlpoTqWdPewEGsnKcZ6ZG',
};
const headers = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'Cache-Control': 'public, max-age=0, must-revalidate',
  ETag: '"generic"',
};
const upstream = new Map();
let mf;

before(async () => {
  const [worker, template] = await Promise.all([
    readFile(new URL('./index.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/index.html', import.meta.url), 'utf8'),
  ]);
  mf = new Miniflare(
    convertV4MiniflareOptions({
      compatibilityDate: '2026-11-01',
      cf: false,
      modules: [
        { type: 'ESModule', path: 'worker/index.js', contents: worker },
        {
          type: 'ESModule',
          path: 'deploy/production.json',
          contents: `export default ${JSON.stringify(config)};`,
        },
      ],
      outboundService: (request) => {
        const response = upstream.get(request.url);
        if (!response || request.method !== 'GET') return new Response(null, { status: 500 });
        upstream.delete(request.url);
        return response;
      },
      serviceBindings: {
        ASSETS: (request) => new Response(request.method === 'HEAD' ? null : template, { headers }),
      },
    }),
  );
});
after(async () => {
  await mf?.dispose();
});
afterEach(() => {
  const pending = [...upstream.keys()];
  upstream.clear();
  assert.deepEqual(pending, []);
});

function mockTrack(date, status, body) {
  upstream.set(`${config.apiBaseUrl}/tracks/${date}?timezone=UTC`, Response.json(body, { status }));
}

const request = (path, init) => mf.dispatchFetch(site + path, init);

function meta(document, key) {
  return document
    .querySelector(`meta[name="${key}"],meta[property="${key}"]`)
    ?.getAttribute('content');
}

test('renders an editorial Player Card on the Angular edition and preserves frame protection', async () => {
  mockTrack(date, 200, { data: track });
  const response = await request(`/tracks/${date}?timezone=Pacific%2FKiritimati`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-security-policy'), "frame-ancestors 'none'");
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60');
  assert.equal(response.headers.get('etag'), null);
  const { document } = new JSDOM(await response.text()).window;
  assert.equal(meta(document, 'twitter:card'), 'player');
  assert.equal(meta(document, 'twitter:title'), 'Song & <Test> · Artist (1994)');
  assert.equal(meta(document, 'twitter:description'), track.descriptionEn);
  assert.equal(meta(document, 'twitter:image'), track.coverUrl);
  assert.equal(meta(document, 'twitter:player'), `${site}/player/${date}`);
  assert.equal(meta(document, 'twitter:player:width'), '1280');
  assert.equal(meta(document, 'twitter:player:height'), '800');
  assert.equal(meta(document, 'og:url'), `${site}/tracks/${date}`);
  assert.equal(document.querySelectorAll('meta[name="twitter:card"]').length, 1);
  assert.ok(document.querySelector('app-root'));
  assert.equal(document.querySelector('iframe'), null);
});

test('serves the Spotify embed with frame permission limited to X and without autoplay', async () => {
  mockTrack(date, 200, { data: track });
  const response = await request(`/player/${date}`);
  assert.equal(response.status, 200);
  const policy = response.headers.get('content-security-policy');
  assert.ok(policy.includes("default-src 'none'"));
  assert.ok(policy.includes('frame-src https://open.spotify.com'));
  assert.equal(
    policy.split('; ').find((part) => part.startsWith('frame-ancestors')),
    'frame-ancestors https://x.com https://*.x.com https://twitter.com https://*.twitter.com',
  );
  assert.equal(response.headers.get('x-frame-options'), null);
  const { document } = new JSDOM(await response.text()).window;
  const iframe = document.querySelector('iframe');
  assert.equal(
    iframe.src,
    `https://open.spotify.com/embed/track/${track.spotifyTrackId}?utm_source=generator`,
  );
  assert.equal(iframe.title, 'Spotify: Song & <Test> by Artist');
  assert.doesNotMatch(iframe.getAttribute('allow'), /autoplay/);
});

test('unpublished or missing editions never emit editorial fields, including in the player', async () => {
  const missing = '2099-01-05';
  for (const path of ['tracks', 'player']) {
    mockTrack(missing, 404, { data: { ...track, date: missing, title: 'Secret future edition' } });
    const response = await request(`/${path}/${missing}`);
    assert.equal(response.status, path === 'tracks' ? 200 : 404);
    assert.equal(response.headers.get('content-security-policy'), "frame-ancestors 'none'");
    const body = await response.text();
    assert.doesNotMatch(body, /Secret future edition|twitter:player|open\.spotify\.com\/embed/);
    if (path === 'tracks') assert.match(body, /summary_large_image/);
  }
});

test('published editions without an English note keep generic metadata', async () => {
  mockTrack(date, 200, { data: { ...track, descriptionEn: undefined } });
  const response = await request(`/tracks/${date}`);
  assert.equal(response.headers.get('etag'), '"generic"');
  const { document } = new JSDOM(await response.text()).window;
  assert.equal(meta(document, 'twitter:card'), 'summary_large_image');
  assert.equal(meta(document, 'twitter:player'), undefined);
  assert.notEqual(meta(document, 'twitter:description'), track.description);
});

test('upstream mismatched dates cannot substitute a different edition', async () => {
  mockTrack(date, 200, { data: { ...track, date: '2027-01-06' } });
  const response = await request(`/tracks/${date}`);
  assert.match(await response.text(), /summary_large_image/);
});

test('missing player routes do not fall through to Angular', async () => {
  const response = await request('/player/2027-02-30');
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('content-security-policy'), "frame-ancestors 'none'");
});

test('HEAD keeps the same dynamic cache policy and omits the response body', async () => {
  for (const path of ['tracks', 'player']) {
    mockTrack(date, 200, { data: track });
    const response = await request(`/${path}/${date}`, { method: 'HEAD' });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'public, max-age=60');
    assert.equal(await response.text(), '');
  }
});

test('a missing or unusable cover falls back to the site image', async () => {
  mockTrack(date, 200, {
    data: { ...track, coverUrl: 'https://user:password@invalid.example/image' },
  });
  const response = await request(`/tracks/${date}`);
  const { document } = new JSDOM(await response.text()).window;
  assert.equal(meta(document, 'twitter:card'), 'player');
  assert.equal(meta(document, 'twitter:image'), `${site}/social-card.png`);
});

test('an upstream redirect does not supply metadata', async () => {
  upstream.set(
    `${config.apiBaseUrl}/tracks/${date}?timezone=UTC`,
    Response.redirect('https://invalid.example/another-edition'),
  );
  const response = await request(`/tracks/${date}`);
  assert.match(await response.text(), /summary_large_image/);
});

test('an invalid Spotify ID cannot escape the iframe URL', async () => {
  mockTrack(date, 200, { data: { ...track, spotifyTrackId: 'invalid/id' } });
  const response = await request(`/player/${date}`);
  assert.equal(response.status, 404);
  assert.doesNotMatch(await response.text(), /<iframe/);
});
