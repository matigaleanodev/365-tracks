import { Injectable, signal } from '@angular/core';

const spotifyOrigin = 'https://open.spotify.com';
/** The embed reports its position about once per second while it plays. */
const silenceTimeout = 2500;

/** Whether the song of one edition is audibly playing. Provided by the view that draws the record. */
@Injectable()
export class SongPlayback {
  readonly playing = signal(false);
}

/**
 * Reads, without ever commanding the player, the `playback_update` messages of one Spotify embed.
 * The iFrame API checks which window a message comes from but not its origin, so both are checked
 * here. Anything uncertain (silence, hidden tab, unexpected data) counts as not playing.
 *
 * @returns a function that reports "not playing" and releases the listeners and the timer.
 */
export function watchPlayback(
  frame: HTMLIFrameElement,
  uri: string,
  onChange: (playing: boolean) => void,
): () => void {
  let playing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const set = (value: boolean) => {
    clearTimeout(timer);
    if (value) timer = setTimeout(() => set(false), silenceTimeout);
    if (value === playing) return;
    playing = value;
    onChange(value);
  };
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== spotifyOrigin || !frame.contentWindow) return;
    if (event.source !== frame.contentWindow || event.data?.type !== 'playback_update') return;
    const update = event.data.payload;
    if (update?.playingURI !== uri) return;
    set(
      document.visibilityState === 'visible' &&
        update.isPaused === false &&
        update.isBuffering === false &&
        typeof update.position === 'number' &&
        typeof update.duration === 'number' &&
        update.position < update.duration,
    );
  };
  const onVisibility = () => {
    if (document.visibilityState !== 'visible') set(false);
  };
  window.addEventListener('message', onMessage);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    window.removeEventListener('message', onMessage);
    document.removeEventListener('visibilitychange', onVisibility);
    set(false);
  };
}
