import { ChangeDetectionStrategy, Component } from '@angular/core';
import { VinylRecord } from './vinyl-record';

/** Prelaunch artwork: the Daywave sleeve of edition 001 with its record, turning slowly. */
@Component({
  selector: 'app-launch-art',
  imports: [VinylRecord],
  host: { 'aria-hidden': 'true' },
  template: `<span class="folio">001</span>
    <span class="sleeve"><span class="wordmark">daywave</span></span>
    <span class="record">
      <app-vinyl-record label="DAYWAVE · EDICIÓN 001 · 1 DE ENERO DE 2027 · " number="001" />
    </span>`,
  styles: `
    :host {
      display: grid;
      position: relative;
      width: min(100%, 24rem);
      margin-top: 2rem;
    }
    .folio,
    .sleeve {
      grid-area: 1 / 1;
    }
    .sleeve {
      z-index: 2;
      display: grid;
      place-items: end start;
      width: 70%;
      aspect-ratio: 1;
      padding: 1.1rem;
      background: var(--surface);
      border: 1px solid var(--rule);
    }
    .wordmark {
      font: 600 1.7rem/1 var(--font-body);
      letter-spacing: -0.02em;
    }
    .folio {
      z-index: 3;
      align-self: start;
      justify-self: start;
      margin: 1.4rem 0 0 1.1rem;
      color: var(--edition-accent);
      font: 520 clamp(3.5rem, 15vw, 5.75rem) / 0.78 var(--font-display);
      letter-spacing: -0.045em;
    }
    .record {
      position: absolute;
      z-index: 1;
      top: 2%;
      right: 0;
      width: 66%;
      /* Clips the rotation so the record never adds horizontal scroll while it rolls. */
      border-radius: 50%;
      overflow: clip;
    }
    @media (width >= 46rem) {
      :host {
        position: absolute;
        top: 50%;
        right: 0;
        /* The share cap keeps the sleeve clear of the title on narrow two-column widths. */
        width: min(21.5rem, 43%);
        margin: 0;
        translate: 0 -50%;
      }
    }
    /* Only decoration moves: the text is readable from the first paint. */
    @media (prefers-reduced-motion: no-preference) {
      /* The sleeve settles with its folio, then the record rolls out of it. The host already uses
         translate to center itself, so its entrance goes through transform. */
      :host {
        animation: settle var(--motion-enter) var(--motion-ease) backwards;
      }
      .folio {
        animation: rise var(--motion-enter) var(--motion-ease) backwards;
      }
      .record {
        animation: slide-out 1200ms 250ms var(--motion-ease) backwards;
      }
      /* Rolls out once and keeps turning slowly. */
      app-vinyl-record {
        animation:
          roll 1200ms 250ms var(--motion-ease) backwards,
          turn 12s 1450ms linear infinite;
      }
    }
    @keyframes settle {
      from {
        transform: translateY(0.75rem);
      }
    }
    @keyframes rise {
      from {
        translate: 0 0.12em;
      }
    }
    @keyframes slide-out {
      from {
        translate: -36% 0;
      }
    }
    @keyframes roll {
      from {
        rotate: -120deg;
      }
    }
    @keyframes turn {
      to {
        rotate: 360deg;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LaunchArt {}
