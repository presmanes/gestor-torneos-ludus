import { Observable } from 'rxjs';
import { OpcionesSorteo, Ronda } from '../models/ronda';

/** Los rechazos del servidor (regla de negocio, validación…) son un valor, no una excepción. */
export type ResultadoSorteo =
  | { ok: true; ronda: Ronda; avisos: string[] }
  | { ok: false; error: string; /** La ronda anterior tiene mesas sin resultado: se puede repetir confirmándolo. */ requiereConfirmacion?: boolean };

export type ResultadoBorradoRonda = { ok: true } | { ok: false; error: string };

/** Rondas del torneo activo. Clase abstracta como token de inyección: la implementación se elige en `app.config.ts`. */
export abstract class RondasApi {
  /** Un fallo de red o un 5xx es un error del Observable. */
  abstract listar(): Observable<Ronda[]>;
  abstract sortear(opciones: OpcionesSorteo): Observable<ResultadoSorteo>;
  /** Vuelve a sortear la última ronda (solo si no tiene resultados), conservando los fijados. */
  abstract resortearUltima(): Observable<ResultadoSorteo>;
  abstract borrarUltima(): Observable<ResultadoBorradoRonda>;
}
