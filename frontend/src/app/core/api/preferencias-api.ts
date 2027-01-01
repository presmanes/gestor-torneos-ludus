import { Observable } from 'rxjs';
import { Preferencias } from '../models/preferencias';

/** Los errores de validación del servidor son un valor, no una excepción. */
export type ResultadoPreferencias = { ok: true; preferencias: Preferencias } | { ok: false; error: string };

/** Preferencias del torneo activo. Clase abstracta como token de inyección: la implementación se elige en `app.config.ts`. */
export abstract class PreferenciasApi {
  /** Un fallo de red o un 5xx es un error del Observable. */
  abstract cargar(): Observable<Preferencias>;
  /** Reemplazo completo. Devuelve lo que el servidor ha guardado (ya normalizado). */
  abstract guardar(preferencias: Preferencias): Observable<ResultadoPreferencias>;
}
