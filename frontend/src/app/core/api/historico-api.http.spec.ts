import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom } from 'rxjs';
import { SIN_AVISO_GLOBAL } from '../avisos/interceptor-errores';
import { HistoricoApi } from './historico-api';
import { HistoricoApiHttp } from './historico-api.http';

const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
const errorApi = (codigo: string, mensaje: string) => ({ error: { codigo, mensaje } });
const resumen = { id: 'h1', nombre: 'Torneo de prueba', fecha: '2027-02-20', anio: '2027', organizador: 'Persona Organizadora', guardadoEn: '2027-05-01T10:00:00.000Z', jugadores: 4, campeon: 'Ana Prueba' };

describe('HistoricoApiHttp', () => {
  let api: HistoricoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: HistoricoApi, useClass: HistoricoApiHttp }] });
    api = TestBed.inject(HistoricoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('listar: GET /historico sin año y con ?anio=', async () => {
    const a = firstValueFrom(api.listar());
    http.expectOne('/api/v1/historico').flush([resumen]);
    expect(await a).toEqual([resumen]);
    const b = firstValueFrom(api.listar('2027'));
    http.expectOne('/api/v1/historico?anio=2027').flush([]);
    expect(await b).toEqual([]);
  });

  it('estadisticas: GET /historico/estadisticas con y sin año', async () => {
    const a = firstValueFrom(api.estadisticas());
    http.expectOne('/api/v1/historico/estadisticas').flush({ torneos: 0 });
    expect(await a).toEqual({ torneos: 0 } as never);
    const b = firstValueFrom(api.estadisticas('2026'));
    http.expectOne('/api/v1/historico/estadisticas?anio=2026').flush({ torneos: 1 });
    await b;
  });

  it('detalle: GET /historico/:id (el id se codifica)', async () => {
    const a = firstValueFrom(api.detalle('h 1'));
    http.expectOne('/api/v1/historico/h%201').flush({ id: 'h 1' });
    expect(await a).toEqual({ id: 'h 1' } as never);
  });

  it('listar, estadisticas y detalle propagan el fallo (la pantalla muestra el suyo)', async () => {
    const cargas: Array<[() => Observable<unknown>, string]> = [[() => api.listar(), '/api/v1/historico'], [() => api.estadisticas(), '/api/v1/historico/estadisticas'], [() => api.detalle('h1'), '/api/v1/historico/h1']];
    for (const [llamada, url] of cargas) {
      const p = firstValueFrom(llamada()).then(() => 'ok', () => 'error');
      http.expectOne(url).flush('x', { status: 500, statusText: 'Error' });
      expect(await p).toBe('error');
    }
  });

  it('editar: PUT con nombre y fecha; 200 → ok con el resumen', async () => {
    const p = firstValueFrom(api.editar('h1', { nombre: 'Nuevo', fecha: '' }));
    const r = http.expectOne('/api/v1/historico/h1');
    expect([r.request.method, r.request.body]).toEqual(['PUT', { nombre: 'Nuevo', fecha: '' }]);
    r.flush(resumen);
    expect(await p).toEqual({ ok: true, valor: resumen });
  });

  it.each([[400, 'VALIDACION', 'Datos no válidos.'], [404, 'NO_ENCONTRADO', 'Registro del histórico no encontrado.']])('editar: %i → rechazo con el mensaje del servidor', async (status, codigo, mensaje) => {
    const p = firstValueFrom(api.editar('h1', { nombre: 'x', fecha: '' }));
    http.expectOne('/api/v1/historico/h1').flush(errorApi(codigo, mensaje), { status, statusText: 'x' });
    expect(await p).toEqual({ ok: false, error: mensaje });
  });

  it('borrar: DELETE; 204 → ok; 404 → rechazo', async () => {
    const a = firstValueFrom(api.borrar('h1'));
    const r = http.expectOne('/api/v1/historico/h1');
    expect(r.request.method).toBe('DELETE');
    r.flush(null, { status: 204, statusText: 'No Content' });
    expect(await a).toEqual({ ok: true });
    const b = firstValueFrom(api.borrar('h1'));
    http.expectOne('/api/v1/historico/h1').flush(errorApi('NO_ENCONTRADO', 'Registro del histórico no encontrado.'), { status: 404, statusText: 'x' });
    expect(await b).toEqual({ ok: false, error: 'Registro del histórico no encontrado.' });
  });

  it('nuevoTorneo: POST /torneo/nuevo con las opciones; 204 → ok; 409 → rechazo', async () => {
    const a = firstValueFrom(api.nuevoTorneo({ archivar: true, confirmarDescarte: false }));
    const r = http.expectOne('/api/v1/torneo/nuevo');
    expect([r.request.method, r.request.body]).toEqual(['POST', { archivar: true, confirmarDescarte: false }]);
    r.flush(null, { status: 204, statusText: 'No Content' });
    expect(await a).toEqual({ ok: true });
    const b = firstValueFrom(api.nuevoTorneo({ archivar: false, confirmarDescarte: false }));
    http.expectOne('/api/v1/torneo/nuevo').flush(errorApi('REGLA_NEGOCIO', 'Hay un torneo sin archivar.'), { status: 409, statusText: 'x' });
    expect(await b).toEqual({ ok: false, error: 'Hay un torneo sin archivar.' });
  });

  it.each([[0], [500], [502]])('las operaciones con resultado ante %i dan «sin servidor»', async status => {
    const e = firstValueFrom(api.editar('h1', { nombre: 'x', fecha: '' }));
    http.expectOne('/api/v1/historico/h1').flush('x', { status, statusText: 'Error' });
    const b = firstValueFrom(api.borrar('h1'));
    http.expectOne('/api/v1/historico/h1').flush('x', { status, statusText: 'Error' });
    const n = firstValueFrom(api.nuevoTorneo({ archivar: false, confirmarDescarte: true }));
    http.expectOne('/api/v1/torneo/nuevo').flush('x', { status, statusText: 'Error' });
    expect(await Promise.all([e, b, n])).toEqual([{ ok: false, error: SIN_SERVIDOR }, { ok: false, error: SIN_SERVIDOR }, { ok: false, error: SIN_SERVIDOR }]);
  });

  describe('exportar', () => {
    it('GET /historico/exportar como texto; el nombre sale de Content-Disposition', async () => {
      const p = firstValueFrom(api.exportar());
      const r = http.expectOne('/api/v1/historico/exportar');
      expect([r.request.method, r.request.responseType]).toEqual(['GET', 'text']);
      r.flush('{"torneos":[]}', { headers: { 'Content-Disposition': 'attachment; filename="historico_torneos_2027-05-01.json"' } });
      expect(await p).toEqual({ ok: true, valor: { nombre: 'historico_torneos_2027-05-01.json', contenido: '{"torneos":[]}' } });
    });

    it('sin cabecera (o con un nombre raro) usa un nombre por defecto', async () => {
      const a = firstValueFrom(api.exportar());
      http.expectOne('/api/v1/historico/exportar').flush('[]');
      expect(await a).toMatchObject({ ok: true, valor: { nombre: 'historico_torneos.json' } });
      const b = firstValueFrom(api.exportar());
      http.expectOne('/api/v1/historico/exportar').flush('[]', { headers: { 'Content-Disposition': 'attachment; filename="../../x.json"' } });
      expect(await b).toMatchObject({ ok: true, valor: { nombre: 'historico_torneos.json' } });
    });

    it.each([[0], [500]])('ante %i da «sin servidor»', async status => {
      const p = firstValueFrom(api.exportar());
      http.expectOne('/api/v1/historico/exportar').flush('x', { status, statusText: 'Error' });
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });

  describe('importar', () => {
    it('POST /historico/importar con el contenido; 200 → ok con el resumen', async () => {
      const archivo = { app: 'gestor-torneos', version: 1, torneos: [] };
      const p = firstValueFrom(api.importar(archivo));
      const r = http.expectOne('/api/v1/historico/importar');
      expect([r.request.method, r.request.body]).toEqual(['POST', archivo]);
      r.flush({ leidos: 2, nuevos: 1, actualizados: 1 });
      expect(await p).toEqual({ ok: true, valor: { leidos: 2, nuevos: 1, actualizados: 1 } });
    });

    it('400 con detalles: el mensaje incluye los primeros campos con fallo y cuántos más hay', async () => {
      const detalles = [1, 2, 3, 4, 5].map(i => ({ campo: `torneos.${i}.date`, mensaje: `Fecha ${i} mal.` }));
      const p = firstValueFrom(api.importar([]));
      http.expectOne('/api/v1/historico/importar').flush({ error: { codigo: 'VALIDACION', mensaje: 'Datos no válidos.', detalles } }, { status: 400, statusText: 'x' });
      expect(await p).toEqual({ ok: false, error: 'Datos no válidos. torneos.1.date: Fecha 1 mal.; torneos.2.date: Fecha 2 mal.; torneos.3.date: Fecha 3 mal.; y 2 más.' });
    });

    it('400 sin detalles usa solo el mensaje; red y 5xx dan «sin servidor»', async () => {
      const a = firstValueFrom(api.importar([]));
      http.expectOne('/api/v1/historico/importar').flush(errorApi('VALIDACION', 'El cuerpo de la petición no es JSON válido.'), { status: 400, statusText: 'x' });
      expect(await a).toEqual({ ok: false, error: 'El cuerpo de la petición no es JSON válido.' });
      const b = firstValueFrom(api.importar([]));
      http.expectOne('/api/v1/historico/importar').flush('x', { status: 502, statusText: 'Error' });
      expect(await b).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });

  it('todas las llamadas llevan la marca de «sin aviso global» (la pantalla muestra el error)', () => {
    const llamadas: Array<[() => unknown, string]> = [
      [() => api.listar(), '/api/v1/historico'], [() => api.estadisticas(), '/api/v1/historico/estadisticas'], [() => api.detalle('h1'), '/api/v1/historico/h1'],
      [() => api.editar('h1', { nombre: 'x', fecha: '' }), '/api/v1/historico/h1'], [() => api.borrar('h1'), '/api/v1/historico/h1'],
      [() => api.nuevoTorneo({ archivar: false, confirmarDescarte: true }), '/api/v1/torneo/nuevo'],
      [() => api.exportar(), '/api/v1/historico/exportar'], [() => api.importar([]), '/api/v1/historico/importar'],
    ];
    for (const [llamar, url] of llamadas) {
      (llamar() as { subscribe: (f: () => void) => void }).subscribe(() => undefined);
      const r = http.expectOne(url);
      expect(r.request.context.get(SIN_AVISO_GLOBAL), url).toBe(true);
      r.flush(null);
    }
  });
});
