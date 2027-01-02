import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';
import { ResultadoFinal } from '../models/final';
import { ConfiguracionPremios, Premios, TipoVotacion } from '../models/premios';
import { PlanDiplomas } from '../models/diplomas';
import { Sorteo } from '../models/sorteo';
import { PremiosApi, ResultadoPremios, ResultadoSorteo } from './premios-api';

const URL = '/api/v1/torneo/premios';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';

/** Rechazo del servidor (400, 404 o 409 con `{error:{mensaje}}`); cualquier otra cosa (red, 5xx, proxy…) es «sin servidor». */
function rechazo(e: unknown): string {
  if (e instanceof HttpErrorResponse && [400, 404, 409].includes(e.status)) {
    const mensaje: unknown = e.error?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje) return mensaje;
  }
  return SIN_SERVIDOR;
}

@Injectable()
export class PremiosApiHttp extends PremiosApi {
  readonly #http = inject(HttpClient);

  override final(): Observable<ResultadoFinal> {
    return this.#http.get<ResultadoFinal>('/api/v1/torneo/final', OPCIONES_SIN_AVISO);
  }

  override obtener(): Observable<Premios> {
    return this.#http.get<Premios>(URL, OPCIONES_SIN_AVISO);
  }

  override guardar(config: ConfiguracionPremios): Observable<ResultadoPremios> {
    return this.#http.put<Premios>(URL, config, OPCIONES_SIN_AVISO).pipe(
      map((premios): ResultadoPremios => ({ ok: true, premios })),
      catchError(e => of<ResultadoPremios>({ ok: false, error: rechazo(e) })),
    );
  }

  override guardarVotos(tipo: TipoVotacion, votante: string, notas: Record<string, number | null>): Observable<ResultadoPremios> {
    return this.#http.put<Premios>(`${URL}/votos/${tipo}/${encodeURIComponent(votante)}`, { notas }, OPCIONES_SIN_AVISO).pipe(
      map((premios): ResultadoPremios => ({ ok: true, premios })),
      catchError(e => of<ResultadoPremios>({ ok: false, error: rechazo(e) })),
    );
  }

  override diplomas(): Observable<PlanDiplomas> {
    return this.#http.get<PlanDiplomas>('/api/v1/torneo/diplomas', OPCIONES_SIN_AVISO);
  }

  override sorteo(): Observable<Sorteo> {
    return this.#http.get<Sorteo>(`${URL}/sorteo`, OPCIONES_SIN_AVISO);
  }

  override sortear(incluirBajas: boolean): Observable<ResultadoSorteo> {
    return this.#http.post<Sorteo>(`${URL}/sorteo`, { incluirBajas }, OPCIONES_SIN_AVISO).pipe(
      map((sorteo): ResultadoSorteo => ({ ok: true, sorteo })),
      catchError(e => of<ResultadoSorteo>({ ok: false, error: rechazo(e) })),
    );
  }
}
