import { Observable } from 'rxjs';
import { ResultadoFinal } from '../models/final';
import { ConfiguracionPremios, Premios, TipoVotacion } from '../models/premios';
import { PlanDiplomas } from '../models/diplomas';
import { Sorteo } from '../models/sorteo';

/** El rechazo de negocio llega como valor (nunca lanza por 400, 404 o 409). */
export type ResultadoPremios = { ok: true; premios: Premios } | { ok: false; error: string };

/** Igual que `ResultadoPremios`, para el sorteo del orden de elección. */
export type ResultadoSorteo = { ok: true; sorteo: Sorteo } | { ok: false; error: string };

/** Premios y hoja final del torneo activo. Las reglas de cálculo viven en el servidor. */
export abstract class PremiosApi {
  /** Los fallos se propagan. */
  abstract final(): Observable<ResultadoFinal>;
  /** Configuración de los premios y votaciones guardadas. Los fallos se propagan. */
  abstract obtener(): Observable<Premios>;
  /** Reemplazo completo de la configuración; las votaciones ya guardadas se conservan. */
  abstract guardar(config: ConfiguracionPremios): Observable<ResultadoPremios>;
  /** Reemplaza las notas de un votante (candidato → nota 0–10; `null` quita la nota). */
  abstract guardarVotos(tipo: TipoVotacion, votante: string, notas: Record<string, number | null>): Observable<ResultadoPremios>;
  /** Diplomas a imprimir (uno por ganador) y premios activos sin ganador. Los fallos se propagan. */
  abstract diplomas(): Observable<PlanDiplomas>;
  /** Sorteo del orden de elección de premios (vacío si no se ha sorteado). Los fallos se propagan. */
  abstract sorteo(): Observable<Sorteo>;
  /** Sortea de nuevo (reemplaza el anterior). Un 400 o 409 vuelve como rechazo. */
  abstract sortear(incluirBajas: boolean): Observable<ResultadoSorteo>;
}
