import { Observable } from 'rxjs';
import { Estadisticas } from '../models/estadisticas';

/** Estadísticas de inicio (listas de ejército), solo lectura. El cálculo vive en el servidor. */
export abstract class EstadisticasApi {
  abstract cargar(): Observable<Estadisticas>;
}
