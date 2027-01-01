import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { AuthApi, ResultadoLogin } from '../api/auth-api';

/**
 * Estado de la sesión del organizador en el navegador. El servidor es la autoridad: esto solo recuerda lo último que dijo
 * para no preguntar en cada navegación. Un 401 inesperado lo invalida (`caducada`, desde el interceptor).
 */
@Injectable({ providedIn: 'root' })
export class Sesion {
  readonly #api = inject(AuthApi);
  readonly #usuario = signal<string | null>(null);
  /** Usuario con sesión, o `null`. Solo es fiable tras `comprobar`, `iniciar`, `cerrar` o `caducada`. */
  readonly usuario = this.#usuario.asReadonly();
  #conocida = false;

  /** ¿Hay sesión? Pregunta al servidor una sola vez; un fallo de red cuenta como «no» y no se cachea. */
  comprobar(): Observable<boolean> {
    if (this.#conocida) return of(this.#usuario() !== null);
    return this.#api.sesion().pipe(
      tap(u => { this.#usuario.set(u); this.#conocida = true; }),
      map(u => u !== null),
      catchError(() => of(false)),
    );
  }

  iniciar(usuario: string, contrasena: string): Observable<ResultadoLogin> {
    return this.#api.login(usuario, contrasena).pipe(
      tap(r => { if (r.ok) { this.#usuario.set(r.usuario); this.#conocida = true; } }),
    );
  }

  /** El estado local se limpia aunque el servidor no responda. */
  cerrar(): Observable<void> {
    return this.#api.logout().pipe(
      catchError(() => of(undefined)),
      tap(() => this.caducada()),
    );
  }

  caducada(): void {
    this.#usuario.set(null);
    this.#conocida = true;
  }
}
