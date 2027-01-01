import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { FilaClasificacion } from '../models/clasificacion';
import { ClasificacionApi } from './clasificacion-api';
import { ClasificacionApiHttp } from './clasificacion-api.http';

const URL = '/api/v1/torneo/clasificacion';
const fila: FilaClasificacion = {
  posicion: 1, jugador: { id: 'p1', nombre: 'Aldo Pruebas', club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje' }, baja: false,
  puntos: 5, victorias: 1, empates: 1, derrotas: 0, descansos: 0, dados: { favor: 15, contra: 9, diferencia: 6 }, secundario: 1, coef: 1,
};

describe('ClasificacionApiHttp', () => {
  let api: ClasificacionApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ClasificacionApi, useClass: ClasificacionApiHttp }] });
    api = TestBed.inject(ClasificacionApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('cargar: GET /torneo/clasificacion y devuelve las filas tal cual', async () => {
    const p = firstValueFrom(api.cargar());
    const req = http.expectOne(URL);
    expect(req.request.method).toBe('GET');
    req.flush([fila]);
    expect(await p).toEqual([fila]);
  });

  it('cargar: los errores (5xx, red) se propagan; la pantalla los muestra', async () => {
    const p = firstValueFrom(api.cargar());
    http.expectOne(URL).flush({}, { status: 500, statusText: 'Server Error' });
    await expect(p).rejects.toBeTruthy();
  });
});
