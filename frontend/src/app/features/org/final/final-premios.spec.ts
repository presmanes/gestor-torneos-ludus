import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HistoricoApi } from '../../../core/api/historico-api';
import { HistoricoApiMemoria } from '../../../core/api/historico-api.memoria';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { PREFERENCIAS_POR_DEFECTO } from '../../../core/models/preferencias';
import { FilaClasificacion } from '../../../core/models/clasificacion';
import { FinalPagina } from './final';

const fila = (posicion: number, id: string, nombre: string, club: string, baja = false): FilaClasificacion => ({
  posicion, jugador: { id, nombre, club, ejercito: '', bando: '' }, baja, puntos: 0, victorias: 0, empates: 0, derrotas: 0, descansos: 0,
  dados: { favor: 0, contra: 0, diferencia: 0 }, secundario: 0, coef: 1,
});

describe('FinalPagina: edición de premios', () => {
  const abrir = async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }],
    });
    const premios = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = structuredClone(PREFERENCIAS_POR_DEFECTO as never);
    premios.resultado = { ...premios.resultado, rondas: 1, clasificacion: [fila(1, 'p1', 'Aldo Pruebas', 'Club Alfa'), fila(2, 'p2', 'Beto Pruebas', 'Club Beta', true)] };
    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, premios };
  };

  it('debajo de la hoja hay un bloque «Configurar premios» que no se imprime, con los jugadores de la clasificación', async () => {
    const { el } = await abrir();
    const bloque = el.querySelector('app-config-premios') as HTMLElement;
    expect(bloque).not.toBeNull();
    expect(bloque.classList.contains('noprint')).toBe(true);
    expect(bloque.closest('article.hoja')).toBeNull();
    expect(bloque.textContent).toContain('Aldo Pruebas');
    expect(bloque.textContent).toContain('Beto Pruebas (baja)');
  });

  it('al guardar la configuración se vuelve a pedir la hoja final para que refleje los premios', async () => {
    const { fixture, el, premios } = await abrir();
    expect(premios.finales).toBe(1);
    (Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Guardar premios') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(premios.guardados).toHaveLength(1);
    expect(premios.finales).toBe(2);
  });

  it('si no se puede cargar la configuración, la pantalla muestra el error de carga y ninguna hoja', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }],
    });
    (TestBed.inject(PremiosApi) as PremiosApiMemoria).obtenerFalla = true;
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = structuredClone(PREFERENCIAS_POR_DEFECTO as never);
    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
    expect(el.querySelector('article.hoja')).toBeNull();
  });
});
