import { Observable } from 'rxjs';
import { DetalleRegistro, EstadisticasHistorico, OpcionesNuevoTorneo, ResumenRegistro } from '../models/historico';

/** Las operaciones que cambian datos devuelven el rechazo de negocio como valor (nunca lanzan por 400, 404 o 409). */
export type ResultadoHistorico<T = void> = ({ ok: true } & (T extends void ? object : { valor: T })) | { ok: false; error: string };

/** Histórico de torneos y cierre del torneo activo. Las reglas viven en el servidor. */
export abstract class HistoricoApi {
  /** Del más reciente al más antiguo; con `anio`, solo ese año. Los fallos se propagan. */
  abstract listar(anio?: string): Observable<ResumenRegistro[]>;
  abstract estadisticas(anio?: string): Observable<EstadisticasHistorico>;
  abstract detalle(id: string): Observable<DetalleRegistro>;
  abstract editar(id: string, datos: { nombre: string; fecha: string }): Observable<ResultadoHistorico<ResumenRegistro>>;
  abstract borrar(id: string): Observable<ResultadoHistorico>;
  abstract nuevoTorneo(opciones: OpcionesNuevoTorneo): Observable<ResultadoHistorico>;
}
