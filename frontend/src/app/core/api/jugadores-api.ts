import { Observable } from 'rxjs';
import { AltaJugador, JugadorOrg, ResultadoAlta, ResultadoImportacion } from '../models/jugador-org';

/** Contrato de la zona de organizador para jugadores. Hoy en memoria; después, HttpClient contra la API. */
export abstract class JugadoresApi {
  abstract listar(): Observable<JugadorOrg[]>;
  abstract alta(datos: AltaJugador): Observable<ResultadoAlta>;
  abstract editar(id: string, datos: AltaJugador): Observable<ResultadoAlta>;
  /** Recibe el TEXTO del CSV: el servidor lo valida y aplica las reglas del motor. */
  abstract importarCsv(texto: string): Observable<ResultadoImportacion>;
  abstract marcarBaja(id: string, baja: boolean): Observable<void>;
}
