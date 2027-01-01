import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';
import { ResultadoFinal } from '../models/final';
import { PremiosApi } from './premios-api';

@Injectable()
export class PremiosApiHttp extends PremiosApi {
  readonly #http = inject(HttpClient);

  override final(): Observable<ResultadoFinal> {
    return this.#http.get<ResultadoFinal>('/api/v1/torneo/final', OPCIONES_SIN_AVISO);
  }
}
