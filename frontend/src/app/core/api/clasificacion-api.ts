import { Observable } from 'rxjs';
import { FilaClasificacion } from '../models/clasificacion';

/** Clasificación del torneo activo, solo lectura. Las reglas de cálculo viven en el servidor. */
export abstract class ClasificacionApi {
  abstract cargar(): Observable<FilaClasificacion[]>;
}
