import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Estadisticas } from '../models/estadisticas';
import { EstadisticasApi } from './estadisticas-api';
import { EstadisticasApiHttp } from './estadisticas-api.http';

const DATOS: Estadisticas = {
  jugadores: 2,
  bandos: { Aliados: 1, Eje: 1, 'Sin ejército': 0 },
  ejercitos: [{ nombre: 'USA', n: 1, bando: 'Aliados' }],
  metricas: [{ clave: 'dados', etiqueta: 'Dados de órdenes', n: 1, histograma: [[7, 1]], total: 7, aliados: 7, eje: 0, media: 7 }],
};

describe('EstadisticasApiHttp', () => {
  it('cargar: GET a /torneo/estadisticas', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: EstadisticasApi, useClass: EstadisticasApiHttp }] });
    const api = TestBed.inject(EstadisticasApi);
    const http = TestBed.inject(HttpTestingController);
    const promesa = firstValueFrom(api.cargar());
    const req = http.expectOne('/api/v1/torneo/estadisticas');
    expect(req.request.method).toBe('GET');
    req.flush(DATOS);
    expect(await promesa).toEqual(DATOS);
    http.verify();
  });
});
