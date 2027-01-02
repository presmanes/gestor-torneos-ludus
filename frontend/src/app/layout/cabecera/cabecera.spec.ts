import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../../core/api/auth-api';
import { AuthApiMemoria } from '../../core/api/auth-api.memoria';
import { Sesion } from '../../core/auth/sesion';
import { ICONOS } from '../menu-lateral/iconos';
import { Cabecera } from './cabecera';

describe('Cabecera: sesión de organizador', () => {
  const crear = () => {
    TestBed.resetTestingModule();
    localStorage.clear();
    TestBed.configureTestingModule({ imports: [Cabecera], providers: [provideRouter([]), { provide: AuthApi, useClass: AuthApiMemoria }] });
    const fixture = TestBed.createComponent(Cabecera);
    fixture.detectChanges();
    const salir = () => Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(b => b.textContent?.includes('Salir')) as HTMLButtonElement | undefined;
    return { fixture, salir };
  };

  it('sin sesión no muestra «Salir»', () => {
    expect(crear().salir()).toBeUndefined();
  });

  it('con sesión muestra «Salir (usuario)» con una etiqueta accesible', async () => {
    const { fixture, salir } = crear();
    await firstValueFrom(TestBed.inject(Sesion).iniciar('organizador', 'clave-de-prueba'));
    fixture.detectChanges();
    expect(salir()?.textContent?.trim()).toBe('Salir (organizador)');
    expect(salir()?.getAttribute('aria-label')).toBe('Cerrar la sesión de organizador');
  });

  it('«Salir» lleva un icono decorativo (no cambia el texto ni la etiqueta accesible)', async () => {
    const { fixture, salir } = crear();
    await firstValueFrom(TestBed.inject(Sesion).iniciar('organizador', 'clave-de-prueba'));
    fixture.detectChanges();
    const icono = salir()!.querySelector('svg');
    expect(icono?.getAttribute('aria-hidden')).toBe('true');
    expect(icono?.getAttribute('focusable')).toBe('false');
    expect(icono?.querySelector('path')?.getAttribute('d')).toBe(ICONOS.salir);
    expect(salir()?.textContent?.trim()).toBe('Salir (organizador)');
    expect(salir()?.getAttribute('aria-label')).toBe('Cerrar la sesión de organizador');
  });

  it('pulsar «Salir» cierra la sesión, oculta el botón y va a la página de inicio', async () => {
    const { fixture, salir } = crear();
    await firstValueFrom(TestBed.inject(Sesion).iniciar('organizador', 'clave-de-prueba'));
    fixture.detectChanges();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    salir()!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((TestBed.inject(AuthApi) as AuthApiMemoria).usuario).toBeNull();
    expect(TestBed.inject(Sesion).usuario()).toBeNull();
    expect(salir()).toBeUndefined();
    expect(navegar).toHaveBeenCalledWith('/');
  });

  it('no hay botón de tema: la aplicación solo tiene tema claro', () => {
    const el = crear().fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Tema');
    expect(el.querySelector('[aria-label*="tema" i]')).toBeNull();
    expect(document.documentElement.style.colorScheme).not.toBe('dark');
  });
});
