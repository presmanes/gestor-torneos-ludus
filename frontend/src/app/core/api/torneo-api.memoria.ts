import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { TorneoPublico } from '../models/torneo-publico';
import { TORNEO_EJEMPLO } from './datos-ejemplo';
import { TorneoApi } from './torneo-api';

/** Implementación provisional con datos de ejemplo; se sustituye por HttpClient cuando exista la API. */
@Injectable()
export class TorneoApiMemoria extends TorneoApi {
  override torneoActivo(): Observable<TorneoPublico> {
    // Una copia por emisión: los consumidores no pueden alterar el fixture.
    return of(structuredClone(TORNEO_EJEMPLO));
  }
}
