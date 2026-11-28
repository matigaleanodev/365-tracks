import { DOCUMENT, Injectable, inject } from '@angular/core';

const scriptUrl = 'https://open.spotify.com/embed/iframe-api/v1';
const loadTimeout = 15_000;

/** Subset of Spotify's official iFrame API used by Daywave. */
export interface SpotifyEmbedController {
  addListener(event: 'ready' | 'playback_started', listener: () => void): void;
  pause(): void;
  destroy(): void;
}

export interface SpotifyIframeApi {
  createController(
    element: HTMLElement,
    options: { uri: string; width: string; height: number },
    ready: (controller: SpotifyEmbedController) => void,
  ): void;
}

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
  }
}

/** Accepts only track and playlist URIs with Spotify's 22-character base-62 IDs. */
export function isSpotifyUri(value: string): boolean {
  return /^spotify:(?:track|playlist):[A-Za-z0-9]{22}$/.test(value);
}

/**
 * Loads Spotify's iFrame API on demand, once per page, and keeps a single player sounding:
 * when one starts, the others are paused.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyPlayers {
  private readonly document = inject(DOCUMENT);
  private readonly controllers = new Set<SpotifyEmbedController>();
  private api: SpotifyIframeApi | null = null;
  private loading: Promise<SpotifyIframeApi> | null = null;
  private script: HTMLScriptElement | null = null;
  private settle: { resolve: (api: SpotifyIframeApi) => void; reject: () => void } | null = null;

  load(): Promise<SpotifyIframeApi> {
    if (this.api) return Promise.resolve(this.api);
    this.loading ??= new Promise<SpotifyIframeApi>((resolve, reject) => {
      const timer = setTimeout(() => this.settle?.reject(), loadTimeout);
      this.settle = {
        resolve: (api) => {
          clearTimeout(timer);
          this.settle = null;
          resolve(api);
        },
        reject: () => {
          clearTimeout(timer);
          this.settle = null;
          this.loading = null;
          reject(new Error('Spotify iFrame API unavailable'));
        },
      };
      // A slow script keeps loading after the timeout; when it arrives it is reused, not added again.
      if (!this.script) this.addScript();
    });
    return this.loading;
  }

  async create(element: HTMLElement, uri: string, height: number): Promise<SpotifyEmbedController> {
    if (!isSpotifyUri(uri)) throw new Error('Invalid Spotify URI');
    const api = await this.load();
    return new Promise((resolve) =>
      api.createController(element, { uri, width: '100%', height }, (controller) => {
        this.controllers.add(controller);
        controller.addListener('playback_started', () => {
          for (const other of this.controllers) if (other !== controller) other.pause();
        });
        resolve(controller);
      }),
    );
  }

  release(controller: SpotifyEmbedController): void {
    this.controllers.delete(controller);
    controller.destroy();
  }

  private addScript(): void {
    const script = this.document.createElement('script');
    this.document.defaultView!.onSpotifyIframeApiReady = (api) => {
      this.api = api;
      this.loading = null;
      this.settle?.resolve(api);
    };
    script.src = scriptUrl;
    script.async = true;
    script.addEventListener('error', () => {
      script.remove();
      this.script = null;
      this.settle?.reject();
    });
    this.document.head.append(script);
    this.script = script;
  }
}
