import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ResultadoArchivo } from '../models/final';
import { ArchivoExportado, DetalleRegistro, EstadisticasHistorico, OpcionesNuevoTorneo, ResumenImportacion, ResumenRegistro } from '../models/historico';
import { HistoricoApi, ResultadoHistorico } from './historico-api';

export const ESTADISTICAS_VACIAS: EstadisticasHistorico = {
  anios: [], torneos: 0, participaciones: 0, jugadores: 0, partidas: 0, bando: { aliados: 0, eje: 0, empates: 0, espejo: 0 }, ejercitos: [], palmares: [], ultimo: null,
};

/** Solo para tests: devuelve lo configurado, sin calcular nada. Registra las llamadas que cambian datos. */
@Injectable()
export class HistoricoApiMemoria extends HistoricoApi {
  registros: ResumenRegistro[] = [];
  estadisticasDe: EstadisticasHistorico = structuredClone(ESTADISTICAS_VACIAS);
  detalles = new Map<string, DetalleRegistro>();
  cargaFalla = false;
  /** Mensaje de rechazo de la próxima operación que cambia datos (se gasta al usarlo). */
  rechazo: string | null = null;
  consultas: Array<{ que: 'listar' | 'estadisticas'; anio: string | undefined }> = [];
  ediciones: Array<{ id: string; nombre: string; fecha: string }> = [];
  borrados: string[] = [];
  nuevos: OpcionesNuevoTorneo[] = [];
  archivoExportado: ArchivoExportado = { nombre: 'historico_torneos_2027-05-01.json', contenido: '{"torneos":[]}' };
  resumenImportacion: ResumenImportacion = { leidos: 0, nuevos: 0, actualizados: 0 };
  importaciones: unknown[] = [];
  exportaciones = 0;
  archivados = 0;
  /** Lo que devuelve `archivar` cuando no hay rechazo. */
  resultadoArchivo: ResultadoArchivo = { creado: true, resumen: { id: 'h1', nombre: 'Torneo de prueba', fecha: '2027-03-06', anio: '2027', organizador: '', guardadoEn: '2027-03-06T10:00:00.000Z', jugadores: 4, campeon: 'Aldo Pruebas' } };

  override listar(anio?: string): Observable<ResumenRegistro[]> {
    this.consultas.push({ que: 'listar', anio });
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.registros.filter(r => !anio || r.anio === anio)));
  }

  override estadisticas(anio?: string): Observable<EstadisticasHistorico> {
    this.consultas.push({ que: 'estadisticas', anio });
    return this.cargaFalla ? throwError(() => new Error('sin servidor')) : of(structuredClone(this.estadisticasDe));
  }

  override detalle(id: string): Observable<DetalleRegistro> {
    const d = this.detalles.get(id);
    return this.cargaFalla || !d ? throwError(() => new Error('sin servidor')) : of(structuredClone(d));
  }

  override editar(id: string, datos: { nombre: string; fecha: string }): Observable<ResultadoHistorico<ResumenRegistro>> {
    this.ediciones.push({ id, ...datos });
    const mal = this.#rechazar();
    if (mal) return of({ ok: false, error: mal });
    const r = this.registros.find(x => x.id === id);
    if (!r) return of({ ok: false, error: 'Registro del histórico no encontrado.' });
    Object.assign(r, { nombre: datos.nombre, fecha: datos.fecha, anio: (datos.fecha || r.guardadoEn).slice(0, 4) });
    return of({ ok: true, valor: structuredClone(r) });
  }

  override borrar(id: string): Observable<ResultadoHistorico> {
    this.borrados.push(id);
    const mal = this.#rechazar();
    if (mal) return of({ ok: false, error: mal });
    this.registros = this.registros.filter(r => r.id !== id);
    return of({ ok: true });
  }

  override exportar(): Observable<ResultadoHistorico<ArchivoExportado>> {
    this.exportaciones++;
    const mal = this.#rechazar();
    return of(mal ? { ok: false, error: mal } : { ok: true, valor: { ...this.archivoExportado } });
  }

  override importar(archivo: unknown): Observable<ResultadoHistorico<ResumenImportacion>> {
    this.importaciones.push(archivo);
    const mal = this.#rechazar();
    return of(mal ? { ok: false, error: mal } : { ok: true, valor: { ...this.resumenImportacion } });
  }

  override archivar(): Observable<ResultadoHistorico<ResultadoArchivo>> {
    this.archivados++;
    const mal = this.#rechazar();
    return of(mal ? { ok: false, error: mal } : { ok: true, valor: structuredClone(this.resultadoArchivo) });
  }

  override nuevoTorneo(opciones: OpcionesNuevoTorneo): Observable<ResultadoHistorico> {
    this.nuevos.push({ ...opciones });
    const mal = this.#rechazar();
    return of(mal ? { ok: false, error: mal } : { ok: true });
  }

  #rechazar(): string | null {
    const m = this.rechazo;
    this.rechazo = null;
    return m;
  }
}
