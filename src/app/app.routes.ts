import type { Routes } from '@angular/router';
export const routes: Routes = [
  {
    path: '',
    title: 'La canción del día · Daywave',
    loadComponent: () => import('./pages/track-page').then((m) => m.TrackPage),
  },
  {
    path: 'history',
    title: 'Historial · Daywave',
    loadComponent: () => import('./pages/history-page').then((m) => m.HistoryPage),
  },
  {
    path: 'tracks/:date',
    title: 'Selección del día · Daywave',
    loadComponent: () => import('./pages/track-page').then((m) => m.TrackPage),
  },
  {
    path: 'privacidad',
    title: 'Política de privacidad · Daywave',
    data: { lang: 'es' },
    loadComponent: () => import('./pages/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'privacy',
    title: 'Privacy policy · Daywave',
    data: { lang: 'en' },
    loadComponent: () => import('./pages/privacy-page').then((m) => m.PrivacyPage),
  },
  {
    path: 'terminos',
    title: 'Términos de uso · Daywave',
    data: { lang: 'es' },
    loadComponent: () => import('./pages/terms-page').then((m) => m.TermsPage),
  },
  {
    path: 'terms',
    title: 'Terms of use · Daywave',
    data: { lang: 'en' },
    loadComponent: () => import('./pages/terms-page').then((m) => m.TermsPage),
  },
  {
    path: '**',
    title: 'Página no encontrada · Daywave',
    loadComponent: () => import('./pages/not-found').then((m) => m.NotFound),
  },
];
