import { HttpContext, HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Avisos } from './avisos';

export const MENSAJE_SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';

/** Las llamadas que ya muestran su propio mensaje (un rechazo como valor o el `errorCarga` de su pantalla) se marcan para no duplicarlo. */
export const SIN_AVISO_GLOBAL = new HttpContextToken<boolean>(() => false);
export const OPCIONES_SIN_AVISO = { context: new HttpContext().set(SIN_AVISO_GLOBAL, true) } as const;

/** Tienen su propio tratamiento del fallo (sondeo de sesión y formulario de acceso). */
const EXENTAS = ['/api/v1/auth/sesion', '/api/v1/auth/login'];

/**
 * Avisa de lo que el usuario no puede resolver ni ve de otro modo: fallos de red (0) y del servidor (5xx).
 * El 400, 404, 409 y 429 son rechazos de negocio o límites, y el 401 lo trata `interceptorSesion`. El error siempre se propaga.
 */
export const interceptorErrores: HttpInterceptorFn = (req, next) => {
  const avisos = inject(Avisos);
  return next(req).pipe(
    catchError((e: unknown) => {
      const sinServidor = e instanceof HttpErrorResponse && (e.status === 0 || e.status >= 500);
      if (sinServidor && req.url.startsWith('/api/') && !EXENTAS.some(u => req.url.startsWith(u)) && !req.context.get(SIN_AVISO_GLOBAL)) {
        avisos.error(MENSAJE_SIN_SERVIDOR);
      }
      return throwError(() => e);
    }),
  );
};
