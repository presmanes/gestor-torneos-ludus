import { Observable } from 'rxjs';
import { TorneoPublico } from '../models/torneo-publico';

/**
 * Acceso a los datos del torneo. Clase abstracta como token de inyección: las pantallas dependen de ella
 * y la implementación (en memoria ahora, HttpClient cuando exista la API) se elige en `app.config.ts`.
 */
export abstract class TorneoApi {
  /** Torneo activo con todo lo que muestra la vista pública. */
  abstract torneoActivo(): Observable<TorneoPublico>;
}
