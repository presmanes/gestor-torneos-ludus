import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HistoricoApi } from '../../../core/api/historico-api';
import { HistoricoApiMemoria } from '../../../core/api/historico-api.memoria';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { PREFERENCIAS_POR_DEFECTO } from '../../../core/models/preferencias';
import { Sorteo } from '../../../core/models/sorteo';
import { FinalPagina } from './final';

const SORTEO: Sorteo = {
  orden: [{ posicion: 1, id: 'p2', nombre: 'Beto Pruebas', baja: false }, { posicion: 2, id: 'p1', nombre: 'Aldo Pruebas', baja: true }],
  incluirBajas: true, desactualizado: false,
};

describe('FinalPagina: sorteo de premios', () => {
  const abrir = async (sorteo?: Sorteo) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }],
    });
    const premios = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = structuredClone(PREFERENCIAS_POR_DEFECTO as never);
    premios.resultado = { ...premios.resultado, rondas: 1 };
    if (sorteo) premios.sorteoValor = sorteo;
    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, premios };
  };

  it('sin sorteo la hoja no tiene la sección «Orden de elección de premios»', async () => {
    const { el } = await abrir();
    expect(el.querySelector('article.hoja .sorteo-seccion')).toBeNull();
  });

  it('con sorteo la hoja lista el orden de elección, con las bajas marcadas', async () => {
    const { el } = await abrir(SORTEO);
    const seccion = el.querySelector('article.hoja .sorteo-seccion') as HTMLElement;
    expect(seccion.querySelector('h3')?.textContent?.trim()).toBe('Orden de elección de premios');
    expect(Array.from(seccion.querySelectorAll('li')).map(l => l.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['1º Beto Pruebas', '2º Aldo Pruebas (baja)']);
  });

  it('debajo de la hoja hay un bloque «Sorteo de premios» que no se imprime', async () => {
    const { el } = await abrir();
    const bloque = el.querySelector('app-sorteo-premios') as HTMLElement;
    expect(bloque).not.toBeNull();
    expect(bloque.classList.contains('noprint')).toBe(true);
    expect(bloque.closest('article.hoja')).toBeNull();
  });

  it('al sortear desde el bloque la hoja se actualiza con el nuevo orden, sin volver a pedir la hoja final', async () => {
    const { fixture, el, premios } = await abrir();
    premios.sorteoSiguiente = SORTEO;
    (Array.from(el.querySelectorAll('app-sorteo-premios button')).find(b => b.textContent?.trim() === 'Sortear orden') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelectorAll('article.hoja .sorteo-seccion li')).toHaveLength(2);
    expect(premios.finales).toBe(1);
  });

  it('si no se puede cargar el sorteo no se muestra la hoja (datos a medias darían una hoja equivocada)', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }],
    });
    (TestBed.inject(PremiosApi) as PremiosApiMemoria).sorteoFalla = true;
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = structuredClone(PREFERENCIAS_POR_DEFECTO as never);
    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('article.hoja')).toBeNull();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
  });
});
