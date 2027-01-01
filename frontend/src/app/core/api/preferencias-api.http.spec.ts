import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Preferencias } from '../models/preferencias';
import { PreferenciasApi } from './preferencias-api';
import { PreferenciasApiHttp } from './preferencias-api.http';

const URL = '/api/v1/torneo/preferencias';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
const ejemplo: Preferencias = {
  nombre: 'Torneo de prueba', fecha: '2027-03-06',
  puntos: { victoria: 4, empate: 2, derrota: 1, secundario: 0, descanso: 5 },
  rondasPrevistas: 5, evitarMismoClubEnSiguientes: true, clubesExentos: ['Club Uno'],
  hoja: { fechaLugar: 'Sábado, local de pruebas', organizador: 'Club de prueba', lema: 'Lema', condiciones: ['1000 ptos'] },
};
const errorApi = (codigo: string, mensaje: string) => ({ error: { codigo, mensaje } });

describe('PreferenciasApiHttp', () => {
  let api: PreferenciasApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PreferenciasApi, useClass: PreferenciasApiHttp }] });
    api = TestBed.inject(PreferenciasApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('cargar: GET /torneo/preferencias', async () => {
    const p = firstValueFrom(api.cargar());
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush(ejemplo);
    expect(await p).toEqual(ejemplo);
  });

  it('cargar: un fallo se propaga como error del Observable', async () => {
    const p = firstValueFrom(api.cargar());
    http.expectOne(URL).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
    await expect(p).rejects.toBeTruthy();
  });

  it('guardar: PUT con el objeto completo; 200 → { ok: true, preferencias } con lo que devuelve el servidor', async () => {
    const normalizado = { ...ejemplo, nombre: 'Torneo de prueba' };
    const p = firstValueFrom(api.guardar(ejemplo));
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(ejemplo);
    req.flush(normalizado);
    expect(await p).toEqual({ ok: true, preferencias: normalizado });
  });

  it('guardar: 400 → { ok: false, error: mensaje del servidor }', async () => {
    const p = firstValueFrom(api.guardar(ejemplo));
    http.expectOne(URL).flush(errorApi('VALIDACION', 'Datos no válidos.'), { status: 400, statusText: 'Bad Request' });
    expect(await p).toEqual({ ok: false, error: 'Datos no válidos.' });
  });

  it('guardar: 500, sin red o un 400 sin el cuerpo esperado → mensaje genérico', async () => {
    const p1 = firstValueFrom(api.guardar(ejemplo));
    http.expectOne(URL).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
    expect(await p1).toEqual({ ok: false, error: SIN_SERVIDOR });
    const p2 = firstValueFrom(api.guardar(ejemplo));
    http.expectOne(URL).error(new ProgressEvent('error'));
    expect(await p2).toEqual({ ok: false, error: SIN_SERVIDOR });
    const p3 = firstValueFrom(api.guardar(ejemplo));
    http.expectOne(URL).flush('<html>proxy</html>', { status: 400, statusText: 'Bad Request' });
    expect(await p3).toEqual({ ok: false, error: SIN_SERVIDOR });
  });
});
