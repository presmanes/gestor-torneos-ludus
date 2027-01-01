import { HttpClient, HttpContext, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { Avisos } from './avisos';
import { MENSAJE_SIN_SERVIDOR, SIN_AVISO_GLOBAL, interceptorErrores } from './interceptor-errores';

describe('interceptorErrores', () => {
  let http: HttpClient;
  let control: HttpTestingController;
  let avisos: Avisos;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([interceptorErrores])), provideHttpClientTesting()] });
    http = TestBed.inject(HttpClient);
    control = TestBed.inject(HttpTestingController);
    avisos = TestBed.inject(Avisos);
  });
  afterEach(() => control.verify());

  const fallar = async (url: string, cuerpo: object, opciones: { status: number; statusText: string }, contexto?: HttpContext) => {
    const p = firstValueFrom(http.get(url, { context: contexto })).catch((e: unknown) => e);
    control.expectOne(url).flush(cuerpo, opciones);
    return p;
  };
  const textos = () => avisos.lista().map(a => a.texto);

  it('el mensaje es único, en español y sin detalles técnicos', () => {
    expect(MENSAJE_SIN_SERVIDOR).toBe('No se pudo contactar con el servidor. Inténtalo de nuevo.');
  });

  it.each([[500, 'Internal Server Error'], [502, 'Bad Gateway'], [503, 'Service Unavailable']])('un %s de la API avisa', async (status, statusText) => {
    await fallar('/api/v1/jugadores', {}, { status, statusText });
    expect(textos()).toEqual([MENSAJE_SIN_SERVIDOR]);
  });

  it('un fallo de red (status 0) avisa', async () => {
    const p = firstValueFrom(http.get('/api/v1/jugadores')).catch((e: unknown) => e);
    control.expectOne('/api/v1/jugadores').error(new ProgressEvent('error'));
    await p;
    expect(textos()).toEqual([MENSAJE_SIN_SERVIDOR]);
  });

  it.each([[400], [401], [404], [409], [429]])('un %s no avisa: ya es un rechazo de negocio, una sesión caducada o un límite', async status => {
    await fallar('/api/v1/jugadores', { error: { mensaje: 'x' } }, { status, statusText: 'Error' });
    expect(textos()).toEqual([]);
  });

  it.each([['/api/v1/auth/sesion'], ['/api/v1/auth/login']])('%s no avisa aunque falle el servidor (tiene su propio tratamiento)', async url => {
    await fallar(url, {}, { status: 500, statusText: 'Server Error' });
    expect(textos()).toEqual([]);
  });

  it('las peticiones marcadas con SIN_AVISO_GLOBAL no avisan', async () => {
    await fallar('/api/v1/torneo/rondas', {}, { status: 500, statusText: 'Server Error' }, new HttpContext().set(SIN_AVISO_GLOBAL, true));
    expect(textos()).toEqual([]);
  });

  it('por defecto las peticiones no están marcadas', () => {
    expect(new HttpContext().get(SIN_AVISO_GLOBAL)).toBe(false);
  });

  it('solo se avisa de la API: otras URL no cuentan', async () => {
    await fallar('/assets/logo.png', {}, { status: 500, statusText: 'Server Error' });
    expect(textos()).toEqual([]);
  });

  it('el error llega intacto a quien llama', async () => {
    const e = await fallar('/api/v1/jugadores', { detalle: 'x' }, { status: 500, statusText: 'Server Error' });
    expect(e).toBeInstanceOf(HttpErrorResponse);
    expect((e as HttpErrorResponse).status).toBe(500);
  });

  it('una respuesta correcta no avisa', async () => {
    const p = firstValueFrom(http.get('/api/v1/jugadores'));
    control.expectOne('/api/v1/jugadores').flush([]);
    await p;
    expect(textos()).toEqual([]);
  });

  it('varias peticiones que fallan a la vez dan un solo aviso', async () => {
    const ps = ['/api/v1/jugadores', '/api/v1/torneo/estado', '/api/v1/torneo/rondas'].map(u => firstValueFrom(http.get(u)).catch(() => undefined));
    for (const u of ['/api/v1/jugadores', '/api/v1/torneo/estado', '/api/v1/torneo/rondas']) control.expectOne(u).flush({}, { status: 500, statusText: 'Server Error' });
    await Promise.all(ps);
    expect(textos()).toEqual([MENSAJE_SIN_SERVIDOR]);
  });
});
