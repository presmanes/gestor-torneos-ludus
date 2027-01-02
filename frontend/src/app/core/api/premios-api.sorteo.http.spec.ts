import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Sorteo } from '../models/sorteo';
import { PremiosApi } from './premios-api';
import { PremiosApiHttp } from './premios-api.http';

const SORTEO: Sorteo = { orden: [{ posicion: 1, id: 'p2', nombre: 'Beto Pruebas', baja: false }, { posicion: 2, id: 'p1', nombre: 'Aldo Pruebas', baja: true }], incluirBajas: true, desactualizado: false };

describe('PremiosApiHttp: sorteo', () => {
  let api: PremiosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PremiosApi, useClass: PremiosApiHttp }] });
    api = TestBed.inject(PremiosApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sorteo: GET a /torneo/premios/sorteo', async () => {
    const promesa = firstValueFrom(api.sorteo());
    const req = http.expectOne('/api/v1/torneo/premios/sorteo');
    expect(req.request.method).toBe('GET');
    req.flush(SORTEO);
    expect(await promesa).toEqual(SORTEO);
  });

  it('sortear: POST con incluirBajas y devuelve el sorteo', async () => {
    const promesa = firstValueFrom(api.sortear(false));
    const req = http.expectOne('/api/v1/torneo/premios/sorteo');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ incluirBajas: false });
    req.flush(SORTEO);
    expect(await promesa).toEqual({ ok: true, sorteo: SORTEO });
  });

  it('sortear: un 409 vuelve como rechazo con el mensaje del servidor', async () => {
    const promesa = firstValueFrom(api.sortear(true));
    http.expectOne('/api/v1/torneo/premios/sorteo').flush({ error: { codigo: 'REGLA_NEGOCIO', mensaje: 'El sorteo necesita al menos 2 participantes.' } }, { status: 409, statusText: 'Conflict' });
    expect(await promesa).toEqual({ ok: false, error: 'El sorteo necesita al menos 2 participantes.' });
  });

  it('sortear: un 500 vuelve como «sin servidor»', async () => {
    const promesa = firstValueFrom(api.sortear(true));
    http.expectOne('/api/v1/torneo/premios/sorteo').flush('boom', { status: 500, statusText: 'Server Error' });
    expect(await promesa).toEqual({ ok: false, error: 'No se pudo contactar con el servidor. Inténtalo de nuevo.' });
  });
});
