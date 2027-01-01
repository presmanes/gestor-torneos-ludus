import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { PREFERENCIAS_POR_DEFECTO, Preferencias } from '../models/preferencias';
import { PreferenciasApi, ResultadoPreferencias } from './preferencias-api';

/** Solo para tests: estado en memoria, con interruptores para simular un error del servidor o una carga fallida. */
@Injectable()
export class PreferenciasApiMemoria extends PreferenciasApi {
  valor: Preferencias = structuredClone(PREFERENCIAS_POR_DEFECTO) as Preferencias;
  /** Si no está vacío, `guardar` responde con este error de validación. */
  fallo = '';
  cargaFalla = false;

  override cargar(): Observable<Preferencias> {
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.valor));
  }

  override guardar(preferencias: Preferencias): Observable<ResultadoPreferencias> {
    if (this.fallo) return of({ ok: false, error: this.fallo });
    this.valor = structuredClone(preferencias);
    return of({ ok: true, preferencias: structuredClone(preferencias) });
  }
}
