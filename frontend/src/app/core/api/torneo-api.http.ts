import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { TorneoPublico } from '../models/torneo-publico';
import { TorneoApi } from './torneo-api';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';

/** Vista pública: endpoint sin sesión del torneo activo. Los errores se propagan; las pantallas muestran su aviso. */
@Injectable()
export class TorneoApiHttp extends TorneoApi {
  readonly #http = inject(HttpClient);

  override torneoActivo(): Observable<TorneoPublico> {
    return this.#http.get<TorneoPublico>('/api/v1/publico/torneo', OPCIONES_SIN_AVISO);
  }
}
