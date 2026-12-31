import { Observable } from 'rxjs';
import { AltaJugador, JugadorOrg, ResultadoAlta } from '../models/jugador-org';

/** Contrato de la zona de organizador para jugadores. Hoy en memoria; después, HttpClient contra la API. */
export abstract class JugadoresApi {
  abstract listar(): Observable<JugadorOrg[]>;
  abstract alta(datos: AltaJugador): Observable<ResultadoAlta>;
  abstract marcarBaja(id: string, baja: boolean): Observable<void>;
}
