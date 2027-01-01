import { TestBed } from '@angular/core/testing';
import { Avisos, DURACION_MS } from './avisos';
import { AvisosLista } from './avisos-lista';

describe('AvisosLista', () => {
  const crear = async () => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(AvisosLista);
    const avisos = TestBed.inject(Avisos);
    const el = fixture.nativeElement as HTMLElement;
    const pintar = () => { fixture.detectChanges(); };
    pintar();
    return { fixture, avisos, el, pintar, items: () => Array.from(el.querySelectorAll('[role="alert"]')) as HTMLElement[] };
  };
  afterEach(() => vi.useRealTimers());

  it('sin avisos no pinta ninguno', async () => {
    const { items } = await crear();
    expect(items()).toHaveLength(0);
  });

  it('cada aviso es un role="alert" con su texto y un botón «Cerrar aviso»', async () => {
    const { avisos, pintar, items } = await crear();
    avisos.error('Algo falló');
    pintar();
    expect(items()).toHaveLength(1);
    expect(items()[0]!.textContent).toContain('Algo falló');
    const boton = items()[0]!.querySelector('button') as HTMLButtonElement;
    expect(boton.getAttribute('aria-label')).toBe('Cerrar aviso');
    expect(boton.type).toBe('button');
  });

  it('pinta todos los avisos activos', async () => {
    const { avisos, pintar, items } = await crear();
    avisos.error('Uno');
    avisos.error('Dos');
    pintar();
    expect(items().map(i => i.textContent?.replace('Cerrar', '').trim())).toEqual(['Uno', 'Dos']);
  });

  it('el botón de cerrar retira el aviso', async () => {
    const { avisos, pintar, items } = await crear();
    avisos.error('Uno');
    avisos.error('Dos');
    pintar();
    (items()[0]!.querySelector('button') as HTMLButtonElement).click();
    pintar();
    expect(items()).toHaveLength(1);
    expect(items()[0]!.textContent).toContain('Dos');
  });

  it('desaparece solo pasados los 8 segundos', async () => {
    const { avisos, pintar, items } = await crear();
    avisos.error('Temporal');
    pintar();
    vi.advanceTimersByTime(DURACION_MS);
    pintar();
    expect(items()).toHaveLength(0);
  });

  it('con el foco dentro del aviso se pausa el temporizador y al salir se reanuda', async () => {
    const { avisos, pintar, items } = await crear();
    avisos.error('Leyendo');
    pintar();
    const item = items()[0]!;
    item.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    vi.advanceTimersByTime(DURACION_MS * 3);
    pintar();
    expect(items()).toHaveLength(1);
    item.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    vi.advanceTimersByTime(DURACION_MS);
    pintar();
    expect(items()).toHaveLength(0);
  });

  it('con el ratón encima se pausa y al salir se reanuda', async () => {
    const { avisos, pintar, items } = await crear();
    avisos.error('Leyendo');
    pintar();
    const item = items()[0]!;
    item.dispatchEvent(new MouseEvent('mouseenter'));
    vi.advanceTimersByTime(DURACION_MS * 3);
    pintar();
    expect(items()).toHaveLength(1);
    item.dispatchEvent(new MouseEvent('mouseleave'));
    vi.advanceTimersByTime(DURACION_MS);
    pintar();
    expect(items()).toHaveLength(0);
  });

  it('el texto se muestra como texto, no como HTML', async () => {
    const { avisos, pintar, items, el } = await crear();
    avisos.error('<b>Negrita</b>');
    pintar();
    expect(el.querySelector('[role="alert"] b')).toBeNull();
    expect(items()[0]!.textContent).toContain('<b>Negrita</b>');
  });
});
