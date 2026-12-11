import { DatePipe, UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { environment } from '../../environments/environment';
import type { Track } from '../core/track';
import { AlbumCover } from './album-cover';
import { RecordSleeve } from './record-sleeve';
import { SpotifyListen } from './spotify-listen';
import { SpotifyAttribution } from './spotify-attribution';
import { SongPlayback } from './spotify-playback';

const editionStart = Date.UTC(2027, 0, 1);
const millisecondsPerDay = 86_400_000;

@Component({
  selector: 'app-track-feature',
  imports: [DatePipe, UpperCasePipe, AlbumCover, RecordSleeve, SpotifyAttribution, SpotifyListen],
  providers: [SongPlayback],
  templateUrl: './track-feature.html',
  styleUrl: './track-feature.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrackFeature {
  readonly track = input.required<Track>();
  protected readonly fixtures = environment.fixtures;
  protected readonly playback = inject(SongPlayback);
  protected readonly folio = computed(() => {
    const date = this.track().date;
    if (!date.startsWith('2027-')) return null;
    return String((Date.parse(date) - editionStart) / millisecondsPerDay + 1).padStart(3, '0');
  });
  /** Taken from the validated Spotify link, so the player and the link always match. */
  protected readonly trackUri = computed(
    () => `spotify:track:${new URL(this.track().spotifyUrl).pathname.split('/')[2]}`,
  );
  protected readonly paragraphs = computed(() => {
    const note = this.track().description?.trim();
    return note
      ? note
          .split(/\r?\n[^\S\r\n]*\r?\n+/)
          .map((part) => part.trim())
          .filter(Boolean)
      : [];
  });
  /**
   * Only a Latin letter gets a drop cap: `::first-letter` would also enlarge opening punctuation
   * (quotes, ¿, ¡), split a number or break joined and right-to-left scripts.
   */
  protected readonly dropCap = computed(() =>
    /^(?=\p{Script=Latin})\p{L}\p{M}*(?![\p{M}\p{P}])/u.test(this.paragraphs()[0] ?? ''),
  );
}
