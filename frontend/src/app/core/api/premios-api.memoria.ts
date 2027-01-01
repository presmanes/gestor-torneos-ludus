import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ResultadoFinal } from '../models/final';
import { ConfiguracionPremios, Premios, PREMIOS_POR_DEFECTO } from '../models/premios';
import { PremiosApi, ResultadoPremios } from './premios-api';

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
  /** Cuántas veces se ha pedido la hoja final. */
  finales = 0;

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
}
