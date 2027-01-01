import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Sesion } from './sesion';

/** Protege la zona de organizador: sin sesión (o sin poder comprobarla) lleva a `/login` recordando la URL pedida. */
export const guardOrganizador: CanActivateChildFn = (_ruta, estado) => {
  const router = inject(Router);
  return inject(Sesion).comprobar().pipe(
    map(hay => hay || router.createUrlTree(['/login'], { queryParams: { volver: estado.url } })),
  );
};
