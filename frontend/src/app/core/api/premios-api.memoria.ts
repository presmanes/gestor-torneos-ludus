import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ResultadoFinal } from '../models/final';
import { PremiosApi } from './premios-api';

export const FINAL_VACIO: ResultadoFinal = { rondas: 0, podio: [], premios: [], duelo: { aliados: 0, eje: 0, empates: 0, espejo: 0, total: 0 }, clasificacion: [] };

/** Solo para tests: devuelve lo configurado, sin calcular nada. */
@Injectable()
export class PremiosApiMemoria extends PremiosApi {
  resultado: ResultadoFinal = structuredClone(FINAL_VACIO);
  cargaFalla = false;

  override final(): Observable<ResultadoFinal> {
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.resultado));
  }
}
