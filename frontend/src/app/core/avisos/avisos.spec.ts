import { TestBed } from '@angular/core/testing';
import { ANTIRREBOTE_MS, Avisos, DURACION_MS } from './avisos';

describe('Avisos', () => {
  let avisos: Avisos;
  const textos = () => avisos.lista().map(a => a.texto);

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    avisos = TestBed.inject(Avisos);
  });
  afterEach(() => vi.useRealTimers());

  it('empieza sin avisos', () => {
    expect(avisos.lista()).toEqual([]);
  });

  it('error añade un aviso con su texto', () => {
    avisos.error('Algo falló');
    expect(textos()).toEqual(['Algo falló']);
  });

  it('avisos distintos conviven, cada uno con su id', () => {
    avisos.error('Uno');
    avisos.error('Dos');
    expect(textos()).toEqual(['Uno', 'Dos']);
    expect(new Set(avisos.lista().map(a => a.id)).size).toBe(2);
  });

  it('el mismo texto dentro del antirrebote no se repite', () => {
    avisos.error('Igual');
    vi.advanceTimersByTime(ANTIRREBOTE_MS - 1);
    avisos.error('Igual');
    expect(textos()).toEqual(['Igual']);
  });

  it('pasado el antirrebote el mismo texto vuelve a avisar', () => {
    avisos.error('Igual');
    vi.advanceTimersByTime(ANTIRREBOTE_MS);
    avisos.error('Igual');
    expect(textos()).toEqual(['Igual', 'Igual']);
  });

  it('el antirrebote es por texto: otro texto dentro de la ventana sí avisa', () => {
    avisos.error('Uno');
    avisos.error('Dos');
    expect(textos()).toEqual(['Uno', 'Dos']);
  });

  it('desaparece solo a los 8 segundos', () => {
    avisos.error('Temporal');
    expect(DURACION_MS).toBe(8000);
    vi.advanceTimersByTime(DURACION_MS - 1);
    expect(textos()).toEqual(['Temporal']);
    vi.advanceTimersByTime(1);
    expect(textos()).toEqual([]);
  });

  it('cada aviso tiene su propio temporizador', () => {
    avisos.error('Primero');
    vi.advanceTimersByTime(5000);
    avisos.error('Segundo');
    vi.advanceTimersByTime(3000);
    expect(textos()).toEqual(['Segundo']);
    vi.advanceTimersByTime(5000);
    expect(textos()).toEqual([]);
  });

  it('cerrar retira el aviso y no falla cuando vence el temporizador', () => {
    avisos.error('Uno');
    avisos.error('Dos');
    avisos.cerrar(avisos.lista()[0]!.id);
    expect(textos()).toEqual(['Dos']);
    expect(() => vi.advanceTimersByTime(DURACION_MS * 2)).not.toThrow();
    expect(textos()).toEqual([]);
  });

  it('cerrar un id que no existe no hace nada', () => {
    avisos.error('Uno');
    avisos.cerrar(9999);
    expect(textos()).toEqual(['Uno']);
  });

  it('pausar detiene el temporizador y reanudar lo reinicia con la duración completa', () => {
    avisos.error('Pausado');
    const { id } = avisos.lista()[0]!;
    vi.advanceTimersByTime(5000);
    avisos.pausar(id);
    vi.advanceTimersByTime(60_000);
    expect(textos()).toEqual(['Pausado']);
    avisos.reanudar(id);
    vi.advanceTimersByTime(DURACION_MS - 1);
    expect(textos()).toEqual(['Pausado']);
    vi.advanceTimersByTime(1);
    expect(textos()).toEqual([]);
  });

  it('reanudar sin haber pausado no duplica el temporizador', () => {
    avisos.error('Uno');
    const { id } = avisos.lista()[0]!;
    avisos.reanudar(id);
    vi.advanceTimersByTime(DURACION_MS);
    expect(textos()).toEqual([]);
  });
});
