import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { MesaRonda, OpcionesSorteo, Ronda } from '../models/ronda';
import { ResultadoBorradoRonda, ResultadoSorteo, RondasApi } from './rondas-api';

/** Solo para tests: estado en memoria con interruptores. No reimplementa el sorteo: devuelve las mesas configuradas en `siguiente`. */
@Injectable()
export class RondasApiMemoria extends RondasApi {
  rondas: Ronda[] = [];
  /** Mesas de la ronda que devolverá el siguiente sorteo o resorteo. */
  siguiente: MesaRonda[] = [{ mesa: 1, a: { id: 'j1', nombre: 'Aldo Pruebas' }, b: { id: 'j2', nombre: 'Berta Pruebas' }, forzada: false }];
  avisos: string[] = [];
  /** Si no está vacío, sortear, resortear y borrar responden con este rechazo. */
  fallo = '';
  /** Sortear con rondas previas exige `confirmarSinResultados`. */
  exigeConfirmacion = false;
  cargaFalla = false;
  readonly llamadas = { sortear: [] as OpcionesSorteo[], resortear: 0, borrar: 0 };

  override listar(): Observable<Ronda[]> {
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.rondas));
  }

  override sortear(opciones: OpcionesSorteo): Observable<ResultadoSorteo> {
    this.llamadas.sortear.push(structuredClone(opciones));
    if (this.fallo) return of({ ok: false, error: this.fallo });
    if (this.exigeConfirmacion && this.rondas.length && !opciones.confirmarSinResultados) {
      return of({ ok: false, error: `La ronda ${this.rondas.length} tiene mesas sin resultado.`, requiereConfirmacion: true });
    }
    const ronda: Ronda = { numero: this.rondas.length + 1, mesas: structuredClone(this.siguiente) };
    this.rondas.push(ronda);
    return of({ ok: true, ronda: structuredClone(ronda), avisos: [...this.avisos] });
  }

  override resortearUltima(): Observable<ResultadoSorteo> {
    this.llamadas.resortear++;
    if (this.fallo) return of({ ok: false, error: this.fallo });
    if (!this.rondas.length) return of({ ok: false, error: 'No hay rondas generadas.' });
    const ronda: Ronda = { numero: this.rondas.length, mesas: structuredClone(this.siguiente) };
    this.rondas[this.rondas.length - 1] = ronda;
    return of({ ok: true, ronda: structuredClone(ronda), avisos: [...this.avisos] });
  }

  override borrarUltima(): Observable<ResultadoBorradoRonda> {
    this.llamadas.borrar++;
    if (this.fallo) return of({ ok: false, error: this.fallo });
    if (!this.rondas.length) return of({ ok: false, error: 'No hay rondas generadas.' });
    this.rondas.pop();
    return of({ ok: true });
  }
}
