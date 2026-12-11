import { TestBed } from '@angular/core/testing';
import { SongPlayback } from './spotify-playback';
import { TrackFeature } from './track-feature';

function render(description: string): HTMLElement {
  const fixture = TestBed.createComponent(TrackFeature);
  fixture.componentRef.setInput('track', {
    date: '2027-01-03',
    title: 'Sample title',
    artist: 'Sample artist',
    album: 'Sample album',
    releaseYear: 2020,
    spotifyUrl: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    description,
  });
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('TrackFeature editorial note', () => {
  it.each(['Una canción para empezar.', 'Árboles y viento.', 'A veces alcanza.'])(
    'adds a drop cap when the note starts with a Latin letter: %s',
    (note) => {
      expect(render(note).querySelector('.editorial-note.drop-cap')).toBeTruthy();
    },
  );

  it.each([
    '“Comillas” de apertura.',
    '"Comillas" rectas.',
    '«Comillas» angulares.',
    '¿Escuchaste el bajo?',
    '¡Qué entrada!',
    '(Paréntesis) inicial.',
    '— Una raya inicial.',
    '1969 fue el año.',
    '🎧 Con auriculares.',
    'مرحبا بالعالم',
    '夜の歌です。',
    'L’amour toujours.',
    'A. Pérez canta.',
  ])('keeps a plain paragraph for: %s', (note) => {
    expect(render(note).querySelector('.editorial-note')).toBeTruthy();
    expect(render(note).querySelector('.drop-cap')).toBeNull();
  });
});

describe('TrackFeature record', () => {
  it('draws the record behind the cover as decoration with the edition on its label', () => {
    const element = render('');
    const art = element.querySelector('app-record-sleeve.edition-art')!;
    const record = art.querySelector('.record')!;
    expect(record.getAttribute('aria-hidden')).toBe('true');
    expect(record.querySelector('button, a, [tabindex]')).toBeNull();
    expect(record.textContent).toContain('DAYWAVE · EDICIÓN 003');
    expect(record.textContent).toContain('ONE DAY. ONE SONG. ONE WORLD.');
    expect(art.querySelector('app-album-cover.edition-jacket')).toBeTruthy();
    expect(art.classList).not.toContain('playing');
  });

  it('turns the record only while its own song plays', () => {
    const fixture = TestBed.createComponent(TrackFeature);
    fixture.componentRef.setInput('track', {
      date: '2027-01-03',
      title: 'Sample title',
      artist: 'Sample artist',
      album: 'Sample album',
      releaseYear: 2020,
      spotifyUrl: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
    });
    fixture.detectChanges();
    const art = (fixture.nativeElement as HTMLElement).querySelector('app-record-sleeve')!;
    const playback = fixture.debugElement.injector.get(SongPlayback);
    playback.playing.set(true);
    fixture.detectChanges();
    expect(art.classList).toContain('playing');
    playback.playing.set(false);
    fixture.detectChanges();
    expect(art.classList).not.toContain('playing');
  });
});
