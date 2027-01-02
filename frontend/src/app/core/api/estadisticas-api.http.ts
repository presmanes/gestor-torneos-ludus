import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';
import { Estadisticas } from '../models/estadisticas';
import { EstadisticasApi } from './estadisticas-api';

@Injectable()
export class EstadisticasApiHttp extends EstadisticasApi {
  readonly #http = inject(HttpClient);

  override cargar(): Observable<Estadisticas> {
    return this.#http.get<Estadisticas>('/api/v1/torneo/estadisticas', OPCIONES_SIN_AVISO);
  }
}
