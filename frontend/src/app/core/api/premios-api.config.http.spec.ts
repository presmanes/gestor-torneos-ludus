import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ConfiguracionPremios, Premios, PREMIOS_POR_DEFECTO } from '../models/premios';
import { PremiosApi } from './premios-api';
import { PremiosApiHttp } from './premios-api.http';

const URL = '/api/v1/torneo/premios';
const CONFIG: ConfiguracionPremios = {
  oficiales: false, blindados: true, fubar: true, bandos: true, cuchara: true, deportividad: true,
  pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: ['p4'] },
  mejorDelClub: { activo: true, club: 'Club Alfa', elegido: 'p3' },
};

describe('PremiosApiHttp: configuración', () => {
  let api: PremiosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PremiosApi, useClass: PremiosApiHttp }] });
    api = TestBed.inject(PremiosApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('obtener: GET /api/v1/torneo/premios y devuelve el cuerpo tal cual', async () => {
    const promesa = firstValueFrom(api.obtener());
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush(PREMIOS_POR_DEFECTO);
    expect(await promesa).toEqual(PREMIOS_POR_DEFECTO);
  });

  it('obtener: un fallo del servidor se propaga (la pantalla muestra su propio mensaje)', async () => {
    const promesa = firstValueFrom(api.obtener());
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Error' });
    await expect(promesa).rejects.toBeInstanceOf(HttpErrorResponse);
  });

  it('guardar: PUT con la configuración completa y devuelve lo guardado', async () => {
    const guardado: Premios = { ...CONFIG, votos: { deportividad: { p1: { p2: 8 } }, pintura: {} } };
    const promesa = firstValueFrom(api.guardar(CONFIG));
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(CONFIG);
    req.flush(guardado);
    expect(await promesa).toEqual({ ok: true, premios: guardado });
  });

  it.each([[400], [404], [409]])('guardar: un %i con mensaje llega como rechazo, no como excepción', async estado => {
    const promesa = firstValueFrom(api.guardar(CONFIG));
    http.expectOne(URL).flush({ error: { codigo: 'X', mensaje: 'No existe el jugador p9.' } }, { status: estado, statusText: 'x' });
    expect(await promesa).toEqual({ ok: false, error: 'No existe el jugador p9.' });
  });

  it('guardar: un 500 o un fallo de red dan un mensaje genérico', async () => {
    const promesa = firstValueFrom(api.guardar(CONFIG));
    http.expectOne(URL).flush('x', { status: 500, statusText: 'Error' });
    expect(await promesa).toEqual({ ok: false, error: 'No se pudo contactar con el servidor. Inténtalo de nuevo.' });
  });
});
