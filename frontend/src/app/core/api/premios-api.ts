import { Observable } from 'rxjs';
import { ResultadoFinal } from '../models/final';

/** Premios y hoja final del torneo activo. Las reglas de cálculo viven en el servidor. */
export abstract class PremiosApi {
  /** Los fallos se propagan. */
  abstract final(): Observable<ResultadoFinal>;
}
