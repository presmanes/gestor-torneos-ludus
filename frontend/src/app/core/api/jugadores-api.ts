import { Observable } from 'rxjs';
import { AltaJugador, JugadorOrg, ResultadoAlta, ResultadoBorrado, ResultadoImportacion } from '../models/jugador-org';

/** Contrato de la zona de organizador para jugadores. Hoy en memoria; después, HttpClient contra la API. */
export abstract class JugadoresApi {
  abstract listar(): Observable<JugadorOrg[]>;
  abstract alta(datos: AltaJugador): Observable<ResultadoAlta>;
  abstract editar(id: string, datos: AltaJugador): Observable<ResultadoAlta>;
  /** Recibe el TEXTO del CSV: el servidor lo valida y aplica las reglas del motor. */
  abstract importarCsv(texto: string): Observable<ResultadoImportacion>;
  /** Con rondas generadas no se puede borrar a nadie: hay que marcarlo como baja. */
  abstract hayRondas(): Observable<boolean>;
  abstract borrar(id: string): Observable<ResultadoBorrado>;
  abstract marcarBaja(id: string, baja: boolean): Observable<void>;
}
