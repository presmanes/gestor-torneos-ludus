import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Ronda } from '../models/ronda';
import { RondasApi } from './rondas-api';
import { RondasApiHttp } from './rondas-api.http';

const URL = '/api/v1/torneo/rondas';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
const ronda: Ronda = {
  numero: 1,
  mesas: [
    { mesa: 1, a: { id: 'p1', nombre: 'Aldo Pruebas' }, b: { id: 'p2', nombre: 'Berta Pruebas' }, forzada: true },
    { mesa: 2, a: { id: 'p3', nombre: 'Carlos Pruebas' }, b: null, forzada: false },
  ],
};
const errorApi = (codigo: string, mensaje: string) => ({ error: { codigo, mensaje } });

describe('RondasApiHttp', () => {
  let api: RondasApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: RondasApi, useClass: RondasApiHttp }] });
    api = TestBed.inject(RondasApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('listar: GET /torneo/rondas', async () => {
    const p = firstValueFrom(api.listar());
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush([ronda]);
    expect(await p).toEqual([ronda]);
  });

  it('listar: un fallo se propaga como error del Observable', async () => {
    const p = firstValueFrom(api.listar());
    http.expectOne(URL).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
    await expect(p).rejects.toBeTruthy();
  });

  it('sortear: POST con fijados y confirmación; 201 → { ok: true, ronda, avisos }', async () => {
    const opciones = { fijados: [['p1', 'p2'], ['p3', null]] as Array<[string, string | null]>, confirmarSinResultados: true };
    const p = firstValueFrom(api.sortear(opciones));
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(opciones);
    req.flush({ ronda, avisos: ['Un aviso'] }, { status: 201, statusText: 'Created' });
    expect(await p).toEqual({ ok: true, ronda, avisos: ['Un aviso'] });
  });

  it('sortear: 409 RONDA_ANTERIOR_SIN_RESULTADOS → { ok: false, error, requiereConfirmacion: true }', async () => {
    const p = firstValueFrom(api.sortear({ fijados: [], confirmarSinResultados: false }));
    http.expectOne(URL).flush(errorApi('RONDA_ANTERIOR_SIN_RESULTADOS', 'La ronda 1 tiene mesas sin resultado.'), { status: 409, statusText: 'Conflict' });
    expect(await p).toEqual({ ok: false, error: 'La ronda 1 tiene mesas sin resultado.', requiereConfirmacion: true });
  });

  it('sortear: 409 REGLA_NEGOCIO y 400 → { ok: false, error } con el mensaje del servidor, sin requiereConfirmacion', async () => {
    const p1 = firstValueFrom(api.sortear({ fijados: [], confirmarSinResultados: false }));
    http.expectOne(URL).flush(errorApi('REGLA_NEGOCIO', 'Hacen falta al menos 2 jugadores activos.'), { status: 409, statusText: 'Conflict' });
    expect(await p1).toEqual({ ok: false, error: 'Hacen falta al menos 2 jugadores activos.' });
    const p2 = firstValueFrom(api.sortear({ fijados: [], confirmarSinResultados: false }));
    http.expectOne(URL).flush(errorApi('VALIDACION', 'Datos no válidos.'), { status: 400, statusText: 'Bad Request' });
    expect(await p2).toEqual({ ok: false, error: 'Datos no válidos.' });
  });

  it('resortearUltima: POST /torneo/rondas/ultima/resorteo; 200 → { ok: true, ronda, avisos }', async () => {
    const p = firstValueFrom(api.resortearUltima());
    const req = http.expectOne(`${URL}/ultima/resorteo`);
    expect(req.request.method).toBe('POST');
    req.flush({ ronda, avisos: [] });
    expect(await p).toEqual({ ok: true, ronda, avisos: [] });
  });

  it('resortearUltima: 404 y 409 → { ok: false, error }', async () => {
    const p1 = firstValueFrom(api.resortearUltima());
    http.expectOne(`${URL}/ultima/resorteo`).flush(errorApi('NO_ENCONTRADO', 'No hay rondas generadas.'), { status: 404, statusText: 'Not Found' });
    expect(await p1).toEqual({ ok: false, error: 'No hay rondas generadas.' });
    const p2 = firstValueFrom(api.resortearUltima());
    http.expectOne(`${URL}/ultima/resorteo`).flush(errorApi('REGLA_NEGOCIO', 'La ronda ya tiene resultados.'), { status: 409, statusText: 'Conflict' });
    expect(await p2).toEqual({ ok: false, error: 'La ronda ya tiene resultados.' });
  });

  it('borrarUltima: DELETE /torneo/rondas/ultima; 204 → { ok: true }', async () => {
    const p = firstValueFrom(api.borrarUltima());
    const req = http.expectOne(`${URL}/ultima`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(await p).toEqual({ ok: true });
  });

  it('borrarUltima: 404 y 409 → { ok: false, error }', async () => {
    const p1 = firstValueFrom(api.borrarUltima());
    http.expectOne(`${URL}/ultima`).flush(errorApi('NO_ENCONTRADO', 'No hay rondas generadas.'), { status: 404, statusText: 'Not Found' });
    expect(await p1).toEqual({ ok: false, error: 'No hay rondas generadas.' });
    const p2 = firstValueFrom(api.borrarUltima());
    http.expectOne(`${URL}/ultima`).flush(errorApi('REGLA_NEGOCIO', 'La ronda ya tiene resultados.'), { status: 409, statusText: 'Conflict' });
    expect(await p2).toEqual({ ok: false, error: 'La ronda ya tiene resultados.' });
  });

  it('en las tres operaciones, 500, sin red o un cuerpo inesperado dan el mensaje genérico', async () => {
    const operaciones: Array<[() => ReturnType<RondasApi['borrarUltima']>, string]> = [
      [() => api.sortear({ fijados: [], confirmarSinResultados: false }), URL],
      [() => api.resortearUltima(), `${URL}/ultima/resorteo`],
      [() => api.borrarUltima(), `${URL}/ultima`],
    ];
    for (const [llamar, url] of operaciones) {
      const p1 = firstValueFrom(llamar());
      http.expectOne(url).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
      expect(await p1).toEqual({ ok: false, error: SIN_SERVIDOR });
      const p2 = firstValueFrom(llamar());
      http.expectOne(url).error(new ProgressEvent('error'));
      expect(await p2).toEqual({ ok: false, error: SIN_SERVIDOR });
      const p3 = firstValueFrom(llamar());
      http.expectOne(url).flush('<html>proxy</html>', { status: 409, statusText: 'Conflict' });
      expect(await p3).toEqual({ ok: false, error: SIN_SERVIDOR });
    }
  });
});
