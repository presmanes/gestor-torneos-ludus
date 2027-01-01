import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { AuthApi, ResultadoLogin } from './auth-api';

/** Solo para tests: una cuenta fija (`organizador` / `clave-de-prueba`, datos sintéticos) y un usuario con sesión editable. */
@Injectable()
export class AuthApiMemoria extends AuthApi {
  /** Usuario con sesión iniciada; los tests lo fijan directamente. */
  usuario: string | null = null;

  override sesion(): Observable<string | null> {
    return of(this.usuario);
  }

  override login(usuario: string, contrasena: string): Observable<ResultadoLogin> {
    if (usuario === 'organizador' && contrasena === 'clave-de-prueba') {
      this.usuario = usuario;
      return of({ ok: true, usuario });
    }
    return of({ ok: false, error: 'Usuario o contraseña incorrectos.' });
  }

  override logout(): Observable<void> {
    this.usuario = null;
    return of(undefined);
  }
}
