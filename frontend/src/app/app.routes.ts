import { Routes } from '@angular/router';
import { Inicio } from './features/publico/inicio/inicio';
import { Ronda } from './features/publico/ronda/ronda';
import { SECCIONES_ORGANIZADOR, SECCIONES_PUBLICAS } from './core/navegacion/secciones';

/** Secciones de organizador que ya tienen pantalla propia (el resto usa la página «Próximamente»). */
const IMPLEMENTADAS: ReadonlySet<string> = new Set(['org/jugadores']);

const proximamente = () => import('./features/proximamente/proximamente').then(m => m.Proximamente);

export const routes: Routes = [
  { path: '', component: Inicio, pathMatch: 'full' },
  { path: 'rondas/:n', component: Ronda },
  // Secciones públicas aún sin contenido (no muestran datos hasta confirmar qué se publica).
  ...SECCIONES_PUBLICAS.map(s => ({ path: s.ruta, loadComponent: proximamente, data: { titulo: s.titulo } })),
  // Zona de organizador: sin guard hasta decidir el método de autenticación (docs/arquitectura.md §9).
  { path: 'org', loadComponent: () => import('./features/org/org-inicio/org-inicio').then(m => m.OrgInicio) },
  { path: 'org/jugadores', loadComponent: () => import('./features/org/jugadores/jugadores').then(m => m.Jugadores) },
  ...SECCIONES_ORGANIZADOR.filter(s => !IMPLEMENTADAS.has(s.ruta)).map(s => ({ path: s.ruta, loadComponent: proximamente, data: { titulo: s.titulo } })),
  { path: '**', redirectTo: '' },
];
