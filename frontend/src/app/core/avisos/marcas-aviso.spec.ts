import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable } from 'rxjs';
import { AuthApiHttp } from '../api/auth-api.http';
import { ClasificacionApiHttp } from '../api/clasificacion-api.http';
import { EstadisticasApiHttp } from '../api/estadisticas-api.http';
import { HistoricoApiHttp } from '../api/historico-api.http';
import { JugadoresApiHttp } from '../api/jugadores-api.http';
import { PremiosApiHttp } from '../api/premios-api.http';
import { PreferenciasApiHttp } from '../api/preferencias-api.http';
import { RondasApiHttp } from '../api/rondas-api.http';
import { TorneoApiHttp } from '../api/torneo-api.http';
import { PREFERENCIAS_POR_DEFECTO, Preferencias } from '../models/preferencias';
import { PREMIOS_POR_DEFECTO } from '../models/premios';
import { Avisos } from './avisos';
import { interceptorErrores } from './interceptor-errores';

const DATOS = { nombre: 'Aldo Pruebas', club: 'Club Alfa', ejercito: '' };
const CONFIG_PREMIOS = (({ votos: _v, ...config }) => config)(PREMIOS_POR_DEFECTO);
const MESA = { resultado: '' as const, dados: { a: null, b: null }, secundario: { a: false, b: false }, estadisticas: { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } } };

/**
 * Qué llamadas dejan el aviso global a cargo del interceptor (`avisa: true`) y cuáles ya muestran su propio mensaje
 * (un rechazo como valor `{ ok: false }` o el `errorCarga` de su pantalla), para no duplicar avisos.
 */
const CASOS: Array<{ nombre: string; metodo: string; url: string; avisa: boolean; llamar: () => Observable<unknown> }> = [
  // Huecos cubiertos por el aviso global.
  { nombre: 'jugadores.listar', metodo: 'GET', url: '/api/v1/jugadores', avisa: true, llamar: () => TestBed.inject(JugadoresApiHttp).listar() },
  { nombre: 'jugadores.marcarBaja', metodo: 'PUT', url: '/api/v1/jugadores/p1/baja', avisa: true, llamar: () => TestBed.inject(JugadoresApiHttp).marcarBaja('p1', true) },
  { nombre: 'jugadores.hayRondas', metodo: 'GET', url: '/api/v1/torneo/estado', avisa: true, llamar: () => TestBed.inject(JugadoresApiHttp).hayRondas() },
  { nombre: 'auth.logout', metodo: 'POST', url: '/api/v1/auth/logout', avisa: true, llamar: () => TestBed.inject(AuthApiHttp).logout() },
  // Ya tienen su mensaje: rechazo como valor.
  { nombre: 'jugadores.alta', metodo: 'POST', url: '/api/v1/jugadores', avisa: false, llamar: () => TestBed.inject(JugadoresApiHttp).alta(DATOS) },
  { nombre: 'jugadores.editar', metodo: 'PUT', url: '/api/v1/jugadores/p1', avisa: false, llamar: () => TestBed.inject(JugadoresApiHttp).editar('p1', DATOS) },
  { nombre: 'jugadores.importarCsv', metodo: 'POST', url: '/api/v1/jugadores/importar-csv', avisa: false, llamar: () => TestBed.inject(JugadoresApiHttp).importarCsv('nombre\nAna') },
  { nombre: 'jugadores.borrar', metodo: 'DELETE', url: '/api/v1/jugadores/p1', avisa: false, llamar: () => TestBed.inject(JugadoresApiHttp).borrar('p1') },
  { nombre: 'rondas.sortear', metodo: 'POST', url: '/api/v1/torneo/rondas', avisa: false, llamar: () => TestBed.inject(RondasApiHttp).sortear({ fijados: [], confirmarSinResultados: false }) },
  { nombre: 'rondas.resortearUltima', metodo: 'POST', url: '/api/v1/torneo/rondas/ultima/resorteo', avisa: false, llamar: () => TestBed.inject(RondasApiHttp).resortearUltima() },
  { nombre: 'rondas.borrarUltima', metodo: 'DELETE', url: '/api/v1/torneo/rondas/ultima', avisa: false, llamar: () => TestBed.inject(RondasApiHttp).borrarUltima() },
  { nombre: 'rondas.guardarMesa', metodo: 'PUT', url: '/api/v1/torneo/rondas/1/mesas/1', avisa: false, llamar: () => TestBed.inject(RondasApiHttp).guardarMesa(1, 1, MESA) },
  { nombre: 'preferencias.guardar', metodo: 'PUT', url: '/api/v1/torneo/preferencias', avisa: false, llamar: () => TestBed.inject(PreferenciasApiHttp).guardar(PREFERENCIAS_POR_DEFECTO as Preferencias) },
  { nombre: 'historico.archivar', metodo: 'POST', url: '/api/v1/torneo/archivar', avisa: false, llamar: () => TestBed.inject(HistoricoApiHttp).archivar() },
  { nombre: 'premios.guardar', metodo: 'PUT', url: '/api/v1/torneo/premios', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).guardar(CONFIG_PREMIOS) },
  { nombre: 'premios.sortear', metodo: 'POST', url: '/api/v1/torneo/premios/sorteo', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).sortear(true) },
  { nombre: 'premios.guardarVotos', metodo: 'PUT', url: '/api/v1/torneo/premios/votos/deportividad/p1', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).guardarVotos('deportividad', 'p1', { p2: 8 }) },
  { nombre: 'auth.login', metodo: 'POST', url: '/api/v1/auth/login', avisa: false, llamar: () => TestBed.inject(AuthApiHttp).login('organizador', 'clave-de-prueba') },
  { nombre: 'auth.sesion', metodo: 'GET', url: '/api/v1/auth/sesion', avisa: false, llamar: () => TestBed.inject(AuthApiHttp).sesion() },
  // Ya tienen su mensaje: `errorCarga` de la pantalla.
  { nombre: 'rondas.listar', metodo: 'GET', url: '/api/v1/torneo/rondas', avisa: false, llamar: () => TestBed.inject(RondasApiHttp).listar() },
  { nombre: 'preferencias.cargar', metodo: 'GET', url: '/api/v1/torneo/preferencias', avisa: false, llamar: () => TestBed.inject(PreferenciasApiHttp).cargar() },
  { nombre: 'premios.obtener', metodo: 'GET', url: '/api/v1/torneo/premios', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).obtener() },
  { nombre: 'premios.sorteo', metodo: 'GET', url: '/api/v1/torneo/premios/sorteo', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).sorteo() },
  { nombre: 'estadisticas.cargar', metodo: 'GET', url: '/api/v1/torneo/estadisticas', avisa: false, llamar: () => TestBed.inject(EstadisticasApiHttp).cargar() },
  { nombre: 'premios.diplomas', metodo: 'GET', url: '/api/v1/torneo/diplomas', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).diplomas() },
  { nombre: 'premios.final', metodo: 'GET', url: '/api/v1/torneo/final', avisa: false, llamar: () => TestBed.inject(PremiosApiHttp).final() },
  { nombre: 'clasificacion.cargar', metodo: 'GET', url: '/api/v1/torneo/clasificacion', avisa: false, llamar: () => TestBed.inject(ClasificacionApiHttp).cargar() },
  { nombre: 'torneo.torneoActivo (vista pública)', metodo: 'GET', url: '/api/v1/publico/torneo', avisa: false, llamar: () => TestBed.inject(TorneoApiHttp).torneoActivo() },
];

describe('marcas de aviso global por llamada (un 500 de cada método de la API)', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorErrores])), provideHttpClientTesting(),
        JugadoresApiHttp, RondasApiHttp, PreferenciasApiHttp, ClasificacionApiHttp, TorneoApiHttp, AuthApiHttp, HistoricoApiHttp, PremiosApiHttp, EstadisticasApiHttp,
      ],
    });
  });

  it.each(CASOS)('$nombre: $metodo $url → ${avisa ? "avisa" : "no avisa (ya tiene su mensaje)"}', async ({ metodo, url, avisa, llamar }) => {
    const control = TestBed.inject(HttpTestingController);
    const p = firstValueFrom(llamar()).then(() => undefined, () => undefined);
    const req = control.expectOne(r => r.url === url && r.method === metodo);
    req.flush({}, { status: 500, statusText: 'Server Error' });
    await p;
    expect(TestBed.inject(Avisos).lista().length).toBe(avisa ? 1 : 0);
    control.verify();
  });

  it('un 409 (rechazo de negocio) nunca avisa, ni en las llamadas sin marca', async () => {
    const control = TestBed.inject(HttpTestingController);
    const p = firstValueFrom(TestBed.inject(JugadoresApiHttp).listar()).then(() => undefined, () => undefined);
    control.expectOne('/api/v1/jugadores').flush({ error: { mensaje: 'x' } }, { status: 409, statusText: 'Conflict' });
    await p;
    expect(TestBed.inject(Avisos).lista()).toEqual([]);
  });
});
