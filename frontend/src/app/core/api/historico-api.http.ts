import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';
import { DetalleRegistro, EstadisticasHistorico, OpcionesNuevoTorneo, ResumenRegistro } from '../models/historico';
import { HistoricoApi, ResultadoHistorico } from './historico-api';

const URL = '/api/v1/historico';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';

/** Rechazo del servidor (400, 404 o 409 con `{error:{mensaje}}`); cualquier otra cosa (red, 5xx, proxy…) es «sin servidor». */
function rechazo(e: unknown): string {
  if (e instanceof HttpErrorResponse && [400, 404, 409].includes(e.status)) {
    const mensaje: unknown = e.error?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje) return mensaje;
  }
  return SIN_SERVIDOR;
}

const conAnio = (anio?: string) => ({ ...OPCIONES_SIN_AVISO, ...(anio && { params: new HttpParams().set('anio', anio) }) });
const fallo = <T>(e: unknown) => of<ResultadoHistorico<T>>({ ok: false, error: rechazo(e) });

@Injectable()
export class HistoricoApiHttp extends HistoricoApi {
  readonly #http = inject(HttpClient);

  override listar(anio?: string): Observable<ResumenRegistro[]> {
    return this.#http.get<ResumenRegistro[]>(URL, conAnio(anio));
  }

  override estadisticas(anio?: string): Observable<EstadisticasHistorico> {
    return this.#http.get<EstadisticasHistorico>(`${URL}/estadisticas`, conAnio(anio));
  }

  override detalle(id: string): Observable<DetalleRegistro> {
    return this.#http.get<DetalleRegistro>(`${URL}/${encodeURIComponent(id)}`, OPCIONES_SIN_AVISO);
  }

  override editar(id: string, datos: { nombre: string; fecha: string }): Observable<ResultadoHistorico<ResumenRegistro>> {
    return this.#http.put<ResumenRegistro>(`${URL}/${encodeURIComponent(id)}`, datos, OPCIONES_SIN_AVISO).pipe(
      map((valor): ResultadoHistorico<ResumenRegistro> => ({ ok: true, valor })),
      catchError(e => fallo<ResumenRegistro>(e)),
    );
  }

  override borrar(id: string): Observable<ResultadoHistorico> {
    return this.#http.delete<void>(`${URL}/${encodeURIComponent(id)}`, OPCIONES_SIN_AVISO).pipe(
      map((): ResultadoHistorico => ({ ok: true })),
      catchError(e => fallo<void>(e)),
    );
  }

  override nuevoTorneo(opciones: OpcionesNuevoTorneo): Observable<ResultadoHistorico> {
    return this.#http.post<void>('/api/v1/torneo/nuevo', opciones, OPCIONES_SIN_AVISO).pipe(
      map((): ResultadoHistorico => ({ ok: true })),
      catchError(e => fallo<void>(e)),
    );
  }
}
