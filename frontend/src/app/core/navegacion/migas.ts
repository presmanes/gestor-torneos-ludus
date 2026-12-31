import { SECCIONES_ORGANIZADOR, SECCIONES_PUBLICAS } from './secciones';

/** Un nivel de las migas de pan. Sin `ruta`, es la página actual (no enlaza). */
export interface Miga {
  texto: string;
  ruta?: string;
}

const INICIO = 'Inicio';
const ORGANIZADOR = 'Organizador';

/** Migas de pan de una URL de la aplicación. Una URL desconocida da solo «Inicio». */
export function migasDe(url: string): Miga[] {
  const ruta = (url.split(/[?#]/)[0] ?? '').replace(/^\/+|\/+$/g, '');
  const inicio: Miga = { texto: INICIO, ruta: '/' };
  const solo: Miga[] = [{ texto: INICIO }];

  if (ruta === '') return solo;

  const publica = SECCIONES_PUBLICAS.find(s => s.ruta === ruta);
  if (publica) return [inicio, { texto: publica.titulo }];

  const ronda = /^rondas\/(\d+)$/.exec(ruta);
  if (ronda) return [inicio, { texto: `Ronda ${ronda[1]}` }];

  if (ruta === 'org') return [inicio, { texto: ORGANIZADOR }];
  const org = SECCIONES_ORGANIZADOR.find(s => s.ruta === ruta);
  if (org) return [inicio, { texto: ORGANIZADOR, ruta: '/org' }, { texto: org.titulo }];

  return solo;
}
