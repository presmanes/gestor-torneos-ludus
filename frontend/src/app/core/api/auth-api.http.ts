import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { AuthApi, ResultadoLogin } from './auth-api';

const BASE = '/api/v1/auth';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
/** Estados con los que el login informa de un error de credenciales, de datos o de límite de intentos. */
const ESTADOS_DE_LOGIN: readonly number[] = [400, 401, 429];

/** Mensaje del servidor si es un error esperado con el cuerpo `{error:{mensaje}}`; si no (red, 5xx, proxy…), uno genérico. */
function mensajeDe(e: unknown): string {
  if (e instanceof HttpErrorResponse && ESTADOS_DE_LOGIN.includes(e.status)) {
    const mensaje: unknown = e.error?.error?.mensaje;
    if (typeof mensaje === 'string' && mensaje) return mensaje;
  }
  return SIN_SERVIDOR;
}

/** Implementación contra la API REST del backend. La cookie de sesión la gestiona el navegador (mismo origen). */
@Injectable()
export class AuthApiHttp extends AuthApi {
  readonly #http = inject(HttpClient);

  override sesion(): Observable<string | null> {
    return this.#http.get<{ usuario: string }>(`${BASE}/sesion`).pipe(
      map(r => r.usuario),
      catchError(e => (e instanceof HttpErrorResponse && e.status === 401 ? of(null) : throwError(() => e))),
    );
  }

  override login(usuario: string, contrasena: string): Observable<ResultadoLogin> {
    return this.#http.post<{ usuario: string }>(`${BASE}/login`, { usuario, contrasena }).pipe(
      map((r): ResultadoLogin => ({ ok: true, usuario: r.usuario })),
      catchError(e => of<ResultadoLogin>({ ok: false, error: mensajeDe(e) })),
    );
  }

  override logout(): Observable<void> {
    return this.#http.post<void>(`${BASE}/logout`, {}).pipe(map(() => undefined));
  }
}
