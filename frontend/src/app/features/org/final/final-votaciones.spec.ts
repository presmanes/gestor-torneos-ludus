import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HistoricoApi } from '../../../core/api/historico-api';
import { HistoricoApiMemoria } from '../../../core/api/historico-api.memoria';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { FilaClasificacion } from '../../../core/models/clasificacion';
import { PREFERENCIAS_POR_DEFECTO } from '../../../core/models/preferencias';
import { FinalPagina } from './final';

const fila = (posicion: number, id: string, nombre: string): FilaClasificacion => ({
  posicion, jugador: { id, nombre, club: '', ejercito: '', bando: '' }, baja: false, puntos: 0, victorias: 0, empates: 0, derrotas: 0, descansos: 0,
  dados: { favor: 0, contra: 0, diferencia: 0 }, secundario: 0, coef: 1,
});

describe('FinalPagina: votaciones', () => {
  it('debajo de la configuración hay un bloque «Votaciones» que no se imprime; al guardar votos se recarga la hoja', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }],
    });
    const premios = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = structuredClone(PREFERENCIAS_POR_DEFECTO as never);
    premios.resultado = { ...premios.resultado, rondas: 1, clasificacion: [fila(1, 'p1', 'Aldo Pruebas'), fila(2, 'p2', 'Beto Pruebas')] };
    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const bloque = el.querySelector('app-votaciones') as HTMLElement;
    expect(bloque).not.toBeNull();
    expect(bloque.classList.contains('noprint')).toBe(true);
    expect(bloque.closest('article.hoja')).toBeNull();

    const select = bloque.querySelector('select') as HTMLSelectElement;
    select.value = 'p1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const campo = bloque.querySelector('li input') as HTMLInputElement;
    campo.value = '7';
    campo.dispatchEvent(new Event('input'));
    (Array.from(bloque.querySelectorAll('button')).find(b => b.textContent?.trim().startsWith('Guardar votos de')) as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(premios.votosGuardados).toEqual([{ tipo: 'deportividad', votante: 'p1', notas: { p2: 7 } }]);
    expect(premios.finales).toBe(2);
  });
});
