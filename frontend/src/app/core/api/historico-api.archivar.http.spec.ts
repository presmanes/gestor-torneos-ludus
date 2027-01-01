import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ResumenRegistro } from '../models/historico';
import { HistoricoApi } from './historico-api';
import { HistoricoApiHttp } from './historico-api.http';

const URL = '/api/v1/torneo/archivar';
const RESUMEN: ResumenRegistro = { id: 'h1', nombre: 'Torneo de prueba', fecha: '2027-03-06', anio: '2027', organizador: '', guardadoEn: '2027-03-06T10:00:00.000Z', jugadores: 4, campeon: 'Aldo Pruebas' };

describe('HistoricoApiHttp.archivar', () => {
  let api: HistoricoApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: HistoricoApi, useClass: HistoricoApiHttp }] });
    api = TestBed.inject(HistoricoApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('201: registro nuevo (creado = true)', async () => {
    const promesa = firstValueFrom(api.archivar());
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('POST');
    req.flush(RESUMEN, { status: 201, statusText: 'Created' });
    expect(await promesa).toEqual({ ok: true, valor: { creado: true, resumen: RESUMEN } });
  });

  it('200: actualiza el registro que ya tenía este torneo (creado = false)', async () => {
    const promesa = firstValueFrom(api.archivar());
    http.expectOne(URL).flush(RESUMEN, { status: 200, statusText: 'OK' });
    expect(await promesa).toEqual({ ok: true, valor: { creado: false, resumen: RESUMEN } });
  });

  it('409 (sin rondas): el mensaje del servidor llega como rechazo, no como excepción', async () => {
    const promesa = firstValueFrom(api.archivar());
    http.expectOne(URL).flush({ error: { codigo: 'REGLA_NEGOCIO', mensaje: 'No hay rondas que archivar.' } }, { status: 409, statusText: 'Conflict' });
    expect(await promesa).toEqual({ ok: false, error: 'No hay rondas que archivar.' });
  });

  it('un fallo de red o un 500 dan un mensaje genérico', async () => {
    const promesa = firstValueFrom(api.archivar());
    http.expectOne(URL).flush('x', { status: 500, statusText: 'Error' });
    expect(await promesa).toEqual({ ok: false, error: 'No se pudo contactar con el servidor. Inténtalo de nuevo.' });
  });
});
