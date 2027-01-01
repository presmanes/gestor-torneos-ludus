import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { TORNEO_EJEMPLO } from './datos-ejemplo';
import { TorneoApi } from './torneo-api';
import { TorneoApiHttp } from './torneo-api.http';

const URL = '/api/v1/publico/torneo';

describe('TorneoApiHttp', () => {
  let api: TorneoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TorneoApi, useClass: TorneoApiHttp }] });
    api = TestBed.inject(TorneoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('torneoActivo: GET /publico/torneo y devuelve el cuerpo tal cual', async () => {
    const p = firstValueFrom(api.torneoActivo());
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush(TORNEO_EJEMPLO);
    expect(await p).toEqual(TORNEO_EJEMPLO);
  });

  it('no manda credenciales ni cuerpo: es una petición pública', async () => {
    const p = firstValueFrom(api.torneoActivo());
    const req = http.expectOne(URL);
    expect(req.request.body).toBeNull();
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(TORNEO_EJEMPLO);
    await p;
  });

  it('los errores (429, 5xx, red) se propagan: la vista pública muestra su aviso de carga fallida', async () => {
    const p = firstValueFrom(api.torneoActivo());
    http.expectOne(URL).flush({}, { status: 429, statusText: 'Too Many Requests' });
    await expect(p).rejects.toBeTruthy();
  });
});
