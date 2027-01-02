import { Routes } from '@angular/router';
import { Inicio } from './features/publico/inicio/inicio';
import { Ronda } from './features/publico/ronda/ronda';
import { guardOrganizador } from './core/auth/guard-organizador';
import { SECCIONES_ORGANIZADOR, SECCIONES_PUBLICAS } from './core/navegacion/secciones';

/** Secciones de organizador que ya tienen pantalla propia (el resto usa la página «Próximamente»). */
const IMPLEMENTADAS: ReadonlySet<string> = new Set(['org/estadisticas', 'org/diplomas', 'org/jugadores', 'org/rondas', 'org/clasificacion', 'org/hoja-inicio', 'org/preferencias', 'org/historico', 'org/final']);

/** Secciones públicas que ya tienen pantalla propia (el resto usa la página «Próximamente»). */
const IMPLEMENTADAS_PUBLICAS: ReadonlySet<string> = new Set(['ayuda']);

const proximamente = () => import('./features/proximamente/proximamente').then(m => m.Proximamente);

export const routes: Routes = [
  { path: '', component: Inicio, pathMatch: 'full' },
  { path: 'rondas/:n', component: Ronda },
  // Secciones públicas aún sin contenido (no muestran datos hasta confirmar qué se publica).
  { path: 'ayuda', loadComponent: () => import('./features/ayuda/ayuda').then(m => m.Ayuda) },
  ...SECCIONES_PUBLICAS.filter(s => !IMPLEMENTADAS_PUBLICAS.has(s.ruta)).map(s => ({ path: s.ruta, loadComponent: proximamente, data: { titulo: s.titulo } })),
  { path: 'login', loadComponent: () => import('./features/acceso/login/login').then(m => m.Login) },
  // Zona de organizador: exige sesión (el guard lleva a /login). Ruta padre sin segmento: las URL no cambian.
  {
    path: '',
    canActivateChild: [guardOrganizador],
    children: [
      { path: 'org', loadComponent: () => import('./features/org/org-inicio/org-inicio').then(m => m.OrgInicio) },
      { path: 'org/jugadores', loadComponent: () => import('./features/org/jugadores/jugadores').then(m => m.Jugadores) },
      { path: 'org/rondas', loadComponent: () => import('./features/org/rondas/rondas').then(m => m.RondasPagina) },
      { path: 'org/clasificacion', loadComponent: () => import('./features/org/clasificacion/clasificacion').then(m => m.ClasificacionPagina) },
      { path: 'org/estadisticas', loadComponent: () => import('./features/org/estadisticas/estadisticas').then(m => m.EstadisticasPagina) },
      { path: 'org/diplomas', loadComponent: () => import('./features/org/diplomas/diplomas').then(m => m.DiplomasPagina) },
      { path: 'org/final', loadComponent: () => import('./features/org/final/final').then(m => m.FinalPagina) },
      { path: 'org/hoja-inicio', loadComponent: () => import('./features/org/hoja-inicio/hoja-inicio').then(m => m.HojaInicioPagina) },
      { path: 'org/preferencias', loadComponent: () => import('./features/org/preferencias/preferencias').then(m => m.PreferenciasPagina) },
      { path: 'org/historico', loadComponent: () => import('./features/org/historico/historico').then(m => m.HistoricoPagina) },
      ...SECCIONES_ORGANIZADOR.filter(s => !IMPLEMENTADAS.has(s.ruta)).map(s => ({ path: s.ruta, loadComponent: proximamente, data: { titulo: s.titulo } })),
    ],
  },
  { path: '**', redirectTo: '' },
];
