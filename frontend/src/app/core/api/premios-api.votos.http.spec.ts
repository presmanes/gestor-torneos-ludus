import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Premios, PREMIOS_POR_DEFECTO } from '../models/premios';
import { PremiosApi } from './premios-api';
import { PremiosApiHttp } from './premios-api.http';

const NOTAS = { p2: 8, p3: null };

describe('PremiosApiHttp: votaciones', () => {
  let api: PremiosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PremiosApi, useClass: PremiosApiHttp }] });
    api = TestBed.inject(PremiosApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('guardarVotos: PUT a /votos/:tipo/:votante con las notas y devuelve los premios con los votos', async () => {
    const guardado: Premios = { ...PREMIOS_POR_DEFECTO, votos: { deportividad: { p1: { p2: 8 } }, pintura: {} } };
    const promesa = firstValueFrom(api.guardarVotos('deportividad', 'p1', NOTAS));
    const req = http.expectOne('/api/v1/torneo/premios/votos/deportividad/p1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ notas: NOTAS });
    req.flush(guardado);
    expect(await promesa).toEqual({ ok: true, premios: guardado });
  });

  it('el id del votante se codifica en la URL', async () => {
    const promesa = firstValueFrom(api.guardarVotos('pintura', 'a/b', {}));
    http.expectOne('/api/v1/torneo/premios/votos/pintura/a%2Fb').flush(PREMIOS_POR_DEFECTO);
    await promesa;
  });

  it.each([[400], [404], [409]])('un %i con mensaje llega como rechazo, no como excepción', async estado => {
    const promesa = firstValueFrom(api.guardarVotos('deportividad', 'p1', NOTAS));
    http.expectOne('/api/v1/torneo/premios/votos/deportividad/p1').flush({ error: { codigo: 'X', mensaje: 'Un jugador no puede votarse a sí mismo.' } }, { status: estado, statusText: 'x' });
    expect(await promesa).toEqual({ ok: false, error: 'Un jugador no puede votarse a sí mismo.' });
  });

  it('un 500 o un fallo de red dan un mensaje genérico', async () => {
    const promesa = firstValueFrom(api.guardarVotos('deportividad', 'p1', NOTAS));
    http.expectOne('/api/v1/torneo/premios/votos/deportividad/p1').flush('x', { status: 500, statusText: 'Error' });
    expect(await promesa).toEqual({ ok: false, error: 'No se pudo contactar con el servidor. Inténtalo de nuevo.' });
  });
});
