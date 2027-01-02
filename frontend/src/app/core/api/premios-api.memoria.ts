import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ResultadoFinal } from '../models/final';
import { ConfiguracionPremios, Premios, PREMIOS_POR_DEFECTO, TipoVotacion } from '../models/premios';
import { PlanDiplomas, SIN_DIPLOMAS } from '../models/diplomas';
import { SIN_SORTEO, Sorteo } from '../models/sorteo';
import { PremiosApi, ResultadoPremios, ResultadoSorteo } from './premios-api';

export const FINAL_VACIO: ResultadoFinal = { rondas: 0, podio: [], premios: [], duelo: { aliados: 0, eje: 0, empates: 0, espejo: 0, total: 0 }, clasificacion: [] };

/** Solo para tests: devuelve lo configurado, sin calcular nada. Registra lo que se guarda. */
@Injectable()
export class PremiosApiMemoria extends PremiosApi {
  resultado: ResultadoFinal = structuredClone(FINAL_VACIO);
  valor: Premios = structuredClone(PREMIOS_POR_DEFECTO);
  cargaFalla = false;
  obtenerFalla = false;
  /** Mensaje de rechazo del próximo `guardar` (se gasta al usarlo). */
  rechazo: string | null = null;
  guardados: ConfiguracionPremios[] = [];
  votosGuardados: Array<{ tipo: TipoVotacion; votante: string; notas: Record<string, number | null> }> = [];
  /** Cuántas veces se ha pedido la hoja final. */
  finales = 0;
  diplomasValor: PlanDiplomas = structuredClone(SIN_DIPLOMAS);
  diplomasFalla = false;
  sorteoValor: Sorteo = structuredClone(SIN_SORTEO);
  sorteoFalla = false;
  /** Lo que devolverá el próximo `sortear`; si es `null`, el sorteo actual con `incluirBajas` pedido. */
  sorteoSiguiente: Sorteo | null = null;
  /** Mensaje de rechazo del próximo `sortear` (se gasta al usarlo). */
  rechazoSorteo: string | null = null;
  /** `incluirBajas` de cada sorteo pedido. */
  sorteos: boolean[] = [];

  override final(): Observable<ResultadoFinal> {
    this.finales++;
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.resultado));
  }

  override obtener(): Observable<Premios> {
    return this.obtenerFalla || this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.valor));
  }

  override guardar(config: ConfiguracionPremios): Observable<ResultadoPremios> {
    this.guardados.push(structuredClone(config));
    const mal = this.rechazo;
    this.rechazo = null;
    if (mal) return of({ ok: false, error: mal });
    this.valor = { ...structuredClone(config), votos: this.valor.votos };
    return of({ ok: true, premios: structuredClone(this.valor) });
  }

  override guardarVotos(tipo: TipoVotacion, votante: string, notas: Record<string, number | null>): Observable<ResultadoPremios> {
    this.votosGuardados.push({ tipo, votante, notas: { ...notas } });
    const mal = this.rechazo;
    this.rechazo = null;
    if (mal) return of({ ok: false, error: mal });
    const fila = Object.fromEntries(Object.entries(notas).filter((e): e is [string, number] => e[1] !== null));
    const votos = structuredClone(this.valor.votos[tipo]);
    if (Object.keys(fila).length) votos[votante] = fila; else delete votos[votante];
    this.valor = { ...this.valor, votos: { ...this.valor.votos, [tipo]: votos } };
    return of({ ok: true, premios: structuredClone(this.valor) });
  }

  override diplomas(): Observable<PlanDiplomas> {
    return this.diplomasFalla || this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.diplomasValor));
  }

  override sorteo(): Observable<Sorteo> {
    return this.sorteoFalla || this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.sorteoValor));
  }

  override sortear(incluirBajas: boolean): Observable<ResultadoSorteo> {
    this.sorteos.push(incluirBajas);
    const mal = this.rechazoSorteo;
    this.rechazoSorteo = null;
    if (mal) return of({ ok: false, error: mal });
    this.sorteoValor = structuredClone(this.sorteoSiguiente ?? { ...this.sorteoValor, incluirBajas });
    this.sorteoSiguiente = null;
    return of({ ok: true, sorteo: structuredClone(this.sorteoValor) });
  }
}
