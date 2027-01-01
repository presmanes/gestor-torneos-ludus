import { Observable } from 'rxjs';

/** Los errores de credenciales o de límite de intentos son un valor, no una excepción. */
export type ResultadoLogin = { ok: true; usuario: string } | { ok: false; error: string };

/** Acceso a la sesión del organizador. Clase abstracta como token de inyección: la implementación se elige en `app.config.ts`. */
export abstract class AuthApi {
  /** Usuario con sesión iniciada, o `null` si no la hay (401). Un fallo de red o un 5xx sí es un error del Observable. */
  abstract sesion(): Observable<string | null>;
  abstract login(usuario: string, contrasena: string): Observable<ResultadoLogin>;
  abstract logout(): Observable<void>;
}
