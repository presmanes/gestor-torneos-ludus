import { migasDe } from './migas';

describe('migasDe', () => {
  const inicio = { texto: 'Inicio', ruta: '/' };

  it('la portada es solo «Inicio»', () => {
    expect(migasDe('/')).toEqual([{ texto: 'Inicio' }]);
  });

  it('las secciones públicas cuelgan de Inicio', () => {
    expect(migasDe('/cartel')).toEqual([inicio, { texto: 'Cartel del torneo' }]);
    expect(migasDe('/escenarios')).toEqual([inicio, { texto: 'Escenarios' }]);
    expect(migasDe('/ayuda')).toEqual([inicio, { texto: 'Ayuda' }]);
  });

  it('una ronda cuelga de Inicio', () => {
    expect(migasDe('/rondas/2')).toEqual([inicio, { texto: 'Ronda 2' }]);
  });

  it('el organizador cuelga de Inicio y sus secciones de Organizador', () => {
    expect(migasDe('/org')).toEqual([inicio, { texto: 'Organizador' }]);
    expect(migasDe('/org/jugadores')).toEqual([inicio, { texto: 'Organizador', ruta: '/org' }, { texto: 'Jugadores' }]);
    expect(migasDe('/org/premios')).toEqual([inicio, { texto: 'Organizador', ruta: '/org' }, { texto: 'Sorteo de premios y deportividad' }]);
  });

  it('ignora parámetros de consulta, fragmento y barra final', () => {
    expect(migasDe('/cartel?x=1#a')).toEqual([inicio, { texto: 'Cartel del torneo' }]);
    expect(migasDe('/org/final/')).toEqual([inicio, { texto: 'Organizador', ruta: '/org' }, { texto: 'Final' }]);
  });

  it('una ruta desconocida o una ronda no numérica da solo «Inicio»', () => {
    expect(migasDe('/no-existe')).toEqual([{ texto: 'Inicio' }]);
    expect(migasDe('/rondas/abc')).toEqual([{ texto: 'Inicio' }]);
    expect(migasDe('/org/otra')).toEqual([{ texto: 'Inicio' }]);
  });
});
