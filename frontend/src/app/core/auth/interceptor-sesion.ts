import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { Sesion } from './sesion';

const esApi = (url: string): boolean => url.startsWith('/api/');
/** El 401 de estas dos rutas es una respuesta normal («credenciales incorrectas», «no hay sesión»), no una sesión caducada. */
const esSondeoDeSesion = (url: string): boolean => url.startsWith('/api/v1/auth/login') || url.startsWith('/api/v1/auth/sesion');

/** Un 401 de la API con la sesión ya iniciada significa que ha caducado: se limpia el estado y se va al login. */
export const interceptorSesion: HttpInterceptorFn = (req, next) => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse && e.status === 401 && esApi(req.url) && !esSondeoDeSesion(req.url)) {
        sesion.caducada();
        if (!router.url.startsWith('/login')) void router.navigate(['/login'], { queryParams: { volver: router.url } });
      }
      return throwError(() => e);
    }),
  );
};
