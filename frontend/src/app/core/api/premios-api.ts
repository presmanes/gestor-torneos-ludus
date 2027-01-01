import { Observable } from 'rxjs';
import { ResultadoFinal } from '../models/final';
import { ConfiguracionPremios, Premios } from '../models/premios';

/** El rechazo de negocio llega como valor (nunca lanza por 400, 404 o 409). */
export type ResultadoPremios = { ok: true; premios: Premios } | { ok: false; error: string };

/** Premios y hoja final del torneo activo. Las reglas de cálculo viven en el servidor. */
export abstract class PremiosApi {
  /** Los fallos se propagan. */
  abstract final(): Observable<ResultadoFinal>;
  /** Configuración de los premios y votaciones guardadas. Los fallos se propagan. */
  abstract obtener(): Observable<Premios>;
  /** Reemplazo completo de la configuración; las votaciones ya guardadas se conservan. */
  abstract guardar(config: ConfiguracionPremios): Observable<ResultadoPremios>;
}
