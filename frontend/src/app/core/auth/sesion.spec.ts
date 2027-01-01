import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { AuthApi, ResultadoLogin } from '../api/auth-api';
import { Sesion } from './sesion';

class ApiFalsa extends AuthApi {
  llamadasSesion = 0;
  respuestaSesion: Observable<string | null> = of('ana');
  respuestaLogout: Observable<void> = of(undefined);
  override sesion() { this.llamadasSesion++; return this.respuestaSesion; }
  override login(usuario: string, contrasena: string): Observable<ResultadoLogin> {
    return of(contrasena === 'buena' ? { ok: true, usuario } : { ok: false, error: 'Usuario o contraseña incorrectos.' });
  }
  override logout() { return this.respuestaLogout; }
}

describe('Sesion', () => {
  let api: ApiFalsa;
  let sesion: Sesion;
  beforeEach(() => {
    TestBed.resetTestingModule();
    api = new ApiFalsa();
    TestBed.configureTestingModule({ providers: [{ provide: AuthApi, useValue: api }] });
    sesion = TestBed.inject(Sesion);
  });

  it('empieza sin usuario y sin haber preguntado al servidor', () => {
    expect(sesion.usuario()).toBeNull();
    expect(api.llamadasSesion).toBe(0);
  });

  it('comprobar: pregunta una sola vez y cachea el resultado', async () => {
    expect(await firstValueFrom(sesion.comprobar())).toBe(true);
    expect(sesion.usuario()).toBe('ana');
    expect(await firstValueFrom(sesion.comprobar())).toBe(true);
    expect(api.llamadasSesion).toBe(1);
  });

  it('comprobar sin sesión (null) → false, y también se cachea', async () => {
    api.respuestaSesion = of(null);
    expect(await firstValueFrom(sesion.comprobar())).toBe(false);
    expect(await firstValueFrom(sesion.comprobar())).toBe(false);
    expect(api.llamadasSesion).toBe(1);
  });

  it('si la comprobación falla (servidor caído) se trata como sin sesión y NO se cachea', async () => {
    api.respuestaSesion = throwError(() => new Error('sin red'));
    expect(await firstValueFrom(sesion.comprobar())).toBe(false);
    api.respuestaSesion = of('ana');
    expect(await firstValueFrom(sesion.comprobar())).toBe(true);
    expect(api.llamadasSesion).toBe(2);
  });

  it('iniciar con credenciales correctas fija el usuario', async () => {
    expect(await firstValueFrom(sesion.iniciar('ana', 'buena'))).toEqual({ ok: true, usuario: 'ana' });
    expect(sesion.usuario()).toBe('ana');
    expect(await firstValueFrom(sesion.comprobar())).toBe(true);
    expect(api.llamadasSesion).toBe(0);
  });

  it('iniciar con credenciales incorrectas no cambia el usuario', async () => {
    expect(await firstValueFrom(sesion.iniciar('ana', 'mala'))).toEqual({ ok: false, error: 'Usuario o contraseña incorrectos.' });
    expect(sesion.usuario()).toBeNull();
  });

  it('cerrar limpia el usuario', async () => {
    await firstValueFrom(sesion.iniciar('ana', 'buena'));
    await firstValueFrom(sesion.cerrar());
    expect(sesion.usuario()).toBeNull();
    expect(await firstValueFrom(sesion.comprobar())).toBe(false);
  });

  it('cerrar limpia el estado local aunque el servidor no responda', async () => {
    await firstValueFrom(sesion.iniciar('ana', 'buena'));
    api.respuestaLogout = throwError(() => new Error('sin red'));
    await firstValueFrom(sesion.cerrar());
    expect(sesion.usuario()).toBeNull();
  });

  it('caducada (un 401 inesperado) limpia el usuario', async () => {
    await firstValueFrom(sesion.iniciar('ana', 'buena'));
    sesion.caducada();
    expect(sesion.usuario()).toBeNull();
    expect(await firstValueFrom(sesion.comprobar())).toBe(false);
    expect(api.llamadasSesion).toBe(0);
  });
});
