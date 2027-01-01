import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { OPCIONES_SIN_AVISO } from '../avisos/interceptor-errores';
import { ResultadoArchivo } from '../models/final';
import { ArchivoExportado, DetalleRegistro, EstadisticasHistorico, OpcionesNuevoTorneo, ResumenImportacion, ResumenRegistro } from '../models/historico';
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

/** Como `rechazo`, pero añade los primeros campos con fallo de la validación (un archivo importado puede fallar en muchos sitios). */
function rechazoImportacion(e: unknown): string {
  const base = rechazo(e);
  const detalles: unknown = e instanceof HttpErrorResponse && e.status === 400 ? e.error?.error?.detalles : undefined;
  if (base === SIN_SERVIDOR || !Array.isArray(detalles) || !detalles.length) return base;
  const lineas = detalles.slice(0, 3).map((d: { campo?: unknown; mensaje?: unknown }) => `${String(d.campo ?? '')}: ${String(d.mensaje ?? '')}`);
  const resto = detalles.length - lineas.length;
  return `${base} ${lineas.join('; ')}${resto > 0 ? `; y ${resto} más` : ''}.`;
}

/** Solo un nombre sencillo: el de la cabecera no se fía tal cual para guardar un archivo. */
function nombreDescarga(cabecera: string | null): string {
  const n = /filename="?([^";]+)"?/.exec(cabecera ?? '')?.[1];
  return n && /^[\w.-]+$/.test(n) && !n.includes('..') ? n : 'historico_torneos.json';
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

  override exportar(): Observable<ResultadoHistorico<ArchivoExportado>> {
    return this.#http.get(`${URL}/exportar`, { ...OPCIONES_SIN_AVISO, responseType: 'text', observe: 'response' }).pipe(
      map((r): ResultadoHistorico<ArchivoExportado> => ({ ok: true, valor: { nombre: nombreDescarga(r.headers.get('Content-Disposition')), contenido: r.body ?? '' } })),
      catchError(e => fallo<ArchivoExportado>(e)),
    );
  }

  override importar(archivo: unknown): Observable<ResultadoHistorico<ResumenImportacion>> {
    return this.#http.post<ResumenImportacion>(`${URL}/importar`, archivo, OPCIONES_SIN_AVISO).pipe(
      map((valor): ResultadoHistorico<ResumenImportacion> => ({ ok: true, valor })),
      catchError(e => of<ResultadoHistorico<ResumenImportacion>>({ ok: false, error: rechazoImportacion(e) })),
    );
  }

  override archivar(): Observable<ResultadoHistorico<ResultadoArchivo>> {
    return this.#http.post<ResumenRegistro>('/api/v1/torneo/archivar', {}, { ...OPCIONES_SIN_AVISO, observe: 'response' }).pipe(
      // 201 = registro nuevo; 200 = actualiza el que ya tenía este torneo.
      map((r): ResultadoHistorico<ResultadoArchivo> => ({ ok: true, valor: { creado: r.status === 201, resumen: r.body as ResumenRegistro } })),
      catchError(e => fallo<ResultadoArchivo>(e)),
    );
  }

  override nuevoTorneo(opciones: OpcionesNuevoTorneo): Observable<ResultadoHistorico> {
    return this.#http.post<void>('/api/v1/torneo/nuevo', opciones, OPCIONES_SIN_AVISO).pipe(
      map((): ResultadoHistorico => ({ ok: true })),
      catchError(e => fallo<void>(e)),
    );
  }
}
