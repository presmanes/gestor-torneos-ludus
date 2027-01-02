import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { Estadisticas, SIN_ESTADISTICAS } from '../models/estadisticas';
import { EstadisticasApi } from './estadisticas-api';

/** Solo para tests: devuelve lo configurado, sin calcular nada. */
@Injectable()
export class EstadisticasApiMemoria extends EstadisticasApi {
  valor: Estadisticas = structuredClone(SIN_ESTADISTICAS) as Estadisticas;
  cargaFalla = false;

  override cargar(): Observable<Estadisticas> {
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.valor));
  }
}
