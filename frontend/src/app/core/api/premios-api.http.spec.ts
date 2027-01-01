import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FINAL_VACIO } from './premios-api.memoria';
import { PremiosApi } from './premios-api';
import { PremiosApiHttp } from './premios-api.http';

describe('PremiosApiHttp', () => {
  let api: PremiosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PremiosApi, useClass: PremiosApiHttp }] });
    api = TestBed.inject(PremiosApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('final: GET /api/v1/torneo/final y devuelve el cuerpo tal cual', async () => {
    const promesa = firstValueFrom(api.final());
    const req = http.expectOne('/api/v1/torneo/final');
    expect(req.request.method).toBe('GET');
    req.flush(FINAL_VACIO);
    expect(await promesa).toEqual(FINAL_VACIO);
  });

  it('final: un fallo del servidor se propaga (la pantalla muestra su propio mensaje)', async () => {
    const promesa = firstValueFrom(api.final());
    http.expectOne('/api/v1/torneo/final').flush({ error: { codigo: 'INTERNO', mensaje: 'x' } }, { status: 500, statusText: 'Error' });
    await expect(promesa).rejects.toBeInstanceOf(HttpErrorResponse);
  });
});
