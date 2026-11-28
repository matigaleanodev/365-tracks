import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  SpotifyPlayers,
  type SpotifyEmbedController,
  type SpotifyIframeApi,
} from './spotify-players';

type Listener = (event: { data: { playingURI: string } }) => void;

function fakeController() {
  const listeners = new Map<string, Listener[]>();
  return {
    addListener: vi.fn((name: string, listener: Listener) =>
      listeners.set(name, [...(listeners.get(name) ?? []), listener]),
    ),
    pause: vi.fn(),
    destroy: vi.fn(),
    emit: (name: string, uri = 'spotify:track:x') =>
      listeners.get(name)?.forEach((listener) => listener({ data: { playingURI: uri } })),
  };
}

describe('SpotifyPlayers', () => {
  let document: Document;
  let players: SpotifyPlayers;
  const scripts = () =>
    document.head.querySelectorAll('script[src="https://open.spotify.com/embed/iframe-api/v1"]');

  beforeEach(() => {
    document = TestBed.inject(DOCUMENT);
    players = TestBed.inject(SpotifyPlayers);
  });
  afterEach(() => {
    scripts().forEach((script) => script.remove());
    delete document.defaultView!.onSpotifyIframeApiReady;
    vi.useRealTimers();
  });

  it('adds the official script once, only when a player is requested', async () => {
    expect(scripts()).toHaveLength(0);
    const first = players.load();
    const second = players.load();
    expect(scripts()).toHaveLength(1);
    expect((scripts()[0] as HTMLScriptElement).async).toBe(true);
    const api = { createController: vi.fn() } satisfies SpotifyIframeApi;
    document.defaultView!.onSpotifyIframeApiReady!(api);
    await expect(first).resolves.toBe(api);
    await expect(second).resolves.toBe(api);
  });

  it('rejects when the script is blocked and retries on the next request', async () => {
    const failed = players.load();
    scripts()[0]!.dispatchEvent(new Event('error'));
    await expect(failed).rejects.toThrow();
    expect(scripts()).toHaveLength(0);
    const retry = players.load();
    expect(scripts()).toHaveLength(1);
    const api = { createController: vi.fn() } satisfies SpotifyIframeApi;
    document.defaultView!.onSpotifyIframeApiReady!(api);
    await expect(retry).resolves.toBe(api);
  });

  it('rejects when the script never becomes ready and reuses it if it arrives late', async () => {
    vi.useFakeTimers();
    const pending = players.load();
    const assertion = expect(pending).rejects.toThrow();
    vi.advanceTimersByTime(15_000);
    await assertion;

    const api = { createController: vi.fn() } satisfies SpotifyIframeApi;
    document.defaultView!.onSpotifyIframeApiReady!(api);
    await expect(players.load()).resolves.toBe(api);
    expect(scripts()).toHaveLength(1);
  });

  it('rejects URIs that are not Spotify tracks or playlists', async () => {
    await expect(
      players.create(document.createElement('div'), 'spotify:track:../album/x', 152),
    ).rejects.toThrow();
    expect(scripts()).toHaveLength(0);
  });

  it('pauses the other players when one starts and destroys released players', async () => {
    const controllers = [fakeController(), fakeController()];
    const api: SpotifyIframeApi = {
      createController: vi.fn((_element, _options, ready) =>
        ready(controllers.shift()! as SpotifyEmbedController),
      ),
    };
    const loading = players.load();
    document.defaultView!.onSpotifyIframeApiReady!(api);
    await loading;
    const a = (await players.create(
      document.createElement('div'),
      'spotify:track:aaaaaaaaaaaaaaaaaaaaaa',
      152,
    )) as ReturnType<typeof fakeController>;
    const b = (await players.create(
      document.createElement('div'),
      'spotify:playlist:bbbbbbbbbbbbbbbbbbbbbb',
      352,
    )) as ReturnType<typeof fakeController>;
    expect(api.createController).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      { uri: 'spotify:track:aaaaaaaaaaaaaaaaaaaaaa', width: '100%', height: 152 },
      expect.any(Function),
    );

    b.emit('playback_started');
    expect(a.pause).toHaveBeenCalledTimes(1);
    expect(b.pause).not.toHaveBeenCalled();

    players.release(a);
    expect(a.destroy).toHaveBeenCalledTimes(1);
    b.emit('playback_started');
    expect(a.pause).toHaveBeenCalledTimes(1);
  });
});
