import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { FilaClasificacion } from '../models/clasificacion';
import { ClasificacionApi } from './clasificacion-api';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';

@Injectable()
export class ClasificacionApiHttp extends ClasificacionApi {
  readonly #http = inject(HttpClient);

  override cargar(): Observable<FilaClasificacion[]> {
    return this.#http.get<FilaClasificacion[]>('/api/v1/torneo/clasificacion', OPCIONES_SIN_AVISO);
  }
}
