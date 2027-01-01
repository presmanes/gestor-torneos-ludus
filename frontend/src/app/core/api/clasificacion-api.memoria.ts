import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { FilaClasificacion } from '../models/clasificacion';
import { ClasificacionApi } from './clasificacion-api';

/** Solo para tests: devuelve las filas configuradas, sin calcular nada. */
@Injectable()
export class ClasificacionApiMemoria extends ClasificacionApi {
  filas: FilaClasificacion[] = [];
  cargaFalla = false;

  override cargar(): Observable<FilaClasificacion[]> {
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.filas));
  }
}
