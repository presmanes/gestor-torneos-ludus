import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { PlanDiplomas } from '../models/diplomas';
import { PremiosApi } from './premios-api';
import { PremiosApiHttp } from './premios-api.http';

const PLAN: PlanDiplomas = { diplomas: [{ id: 'p1', titulo: 'Primer clasificado', nombre: 'Aldo Pruebas', jugadorId: 'p1' }], sinGanador: ['FuBAR Team'] };

describe('PremiosApiHttp: diplomas', () => {
  let api: PremiosApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: PremiosApi, useClass: PremiosApiHttp }] });
    api = TestBed.inject(PremiosApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('diplomas: GET a /torneo/diplomas', async () => {
    const promesa = firstValueFrom(api.diplomas());
    const req = http.expectOne('/api/v1/torneo/diplomas');
    expect(req.request.method).toBe('GET');
    req.flush(PLAN);
    expect(await promesa).toEqual(PLAN);
  });
});
