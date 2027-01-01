import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { DatosMesa, MesaRonda, OpcionesSorteo, Ronda } from '../models/ronda';
import { ResultadoBorradoRonda, ResultadoGuardarMesa, ResultadoSorteo, RondasApi } from './rondas-api';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';

const URL = '/api/v1/torneo/rondas';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';

interface CuerpoSorteo { ronda: Ronda; avisos: string[] }

/** Rechazo del servidor (400, 404 o 409 con `{error:{codigo,mensaje}}`); cualquier otra cosa (red, 5xx, proxy…) es «sin servidor». */
function rechazo(e: unknown): { error: string; codigo: string } {
  if (e instanceof HttpErrorResponse && [400, 404, 409].includes(e.status)) {
    const mensaje: unknown = e.error?.error?.mensaje;
    const codigo: unknown = e.error?.error?.codigo;
    if (typeof mensaje === 'string' && mensaje) return { error: mensaje, codigo: typeof codigo === 'string' ? codigo : '' };
  }
  return { error: SIN_SERVIDOR, codigo: '' };
}

const sorteoOk = (c: CuerpoSorteo): ResultadoSorteo => ({ ok: true, ronda: c.ronda, avisos: c.avisos });
const sorteoError = (e: unknown): Observable<ResultadoSorteo> => {
  const { error, codigo } = rechazo(e);
  return of(codigo === 'RONDA_ANTERIOR_SIN_RESULTADOS' ? { ok: false, error, requiereConfirmacion: true } : { ok: false, error });
};

@Injectable()
export class RondasApiHttp extends RondasApi {
  readonly #http = inject(HttpClient);

  override listar(): Observable<Ronda[]> {
    return this.#http.get<Ronda[]>(URL, OPCIONES_SIN_AVISO);
  }

  override sortear(opciones: OpcionesSorteo): Observable<ResultadoSorteo> {
    return this.#http.post<CuerpoSorteo>(URL, opciones, OPCIONES_SIN_AVISO).pipe(map(sorteoOk), catchError(sorteoError));
  }

  override resortearUltima(): Observable<ResultadoSorteo> {
    return this.#http.post<CuerpoSorteo>(`${URL}/ultima/resorteo`, {}, OPCIONES_SIN_AVISO).pipe(map(sorteoOk), catchError(sorteoError));
  }

  override borrarUltima(): Observable<ResultadoBorradoRonda> {
    return this.#http.delete<void>(`${URL}/ultima`, OPCIONES_SIN_AVISO).pipe(
      map((): ResultadoBorradoRonda => ({ ok: true })),
      catchError(e => of<ResultadoBorradoRonda>({ ok: false, error: rechazo(e).error })),
    );
  }

  override guardarMesa(ronda: number, mesa: number, datos: DatosMesa): Observable<ResultadoGuardarMesa> {
    return this.#http.put<MesaRonda>(`${URL}/${ronda}/mesas/${mesa}`, datos, OPCIONES_SIN_AVISO).pipe(
      map((m): ResultadoGuardarMesa => ({ ok: true, mesa: m })),
      catchError(e => of<ResultadoGuardarMesa>({ ok: false, error: rechazo(e).error })),
    );
  }
}
