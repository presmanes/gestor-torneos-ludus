import { BreakpointObserver } from '@angular/cdk/layout';
import { BehaviorSubject, map } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';
import { TorneoApi } from './core/api/torneo-api';
import { TorneoApiMemoria } from './core/api/torneo-api.memoria';
import { AuthApi } from './core/api/auth-api';
import { AuthApiMemoria } from './core/api/auth-api.memoria';

/** Los tests de estas rutas navegan a la zona de organizador: se parte con la sesión ya iniciada (datos sintéticos). */
const SESION_INICIADA = { provide: AuthApi, useFactory: () => Object.assign(new AuthApiMemoria(), { usuario: 'organizador' }) };

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withComponentInputBinding()), { provide: TorneoApi, useClass: TorneoApiMemoria }, SESION_INICIADA],
    }).compileComponents();
  });

  it('crea la aplicación', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('muestra el contenido de la ruta activa dentro del shell', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Torneo activo');
  });
});

describe('App: shell (cabecera, contenido y pie)', () => {
  const crear = async () => {
    TestBed.resetTestingModule();
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes, withComponentInputBinding()), { provide: TorneoApi, useClass: TorneoApiMemoria }, SESION_INICIADA],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };

  it('tiene cabecera con el nombre de la aplicación enlazado al inicio', async () => {
    const { el } = await crear();
    const enlace = el.querySelector('header a[href="/"]');
    expect(enlace?.textContent).toContain('LUDUS Foramontanos');
  });

  it('la cabecera muestra el logotipo del club, con texto alternativo, enlazado al inicio', async () => {
    const { el } = await crear();
    const logo = el.querySelector('header a[href="/"] img') as HTMLImageElement | null;
    expect(logo).not.toBeNull();
    expect(logo?.getAttribute('src')).toBe('logo-ludus.png');
    expect(logo?.getAttribute('alt')).toBe('Logotipo de LUDUS Foramontanos');
  });

  it('el título de la aplicación (Gestor de torneos) sigue visible como subtítulo', async () => {
    const { el } = await crear();
    expect(el.querySelector('header .subtitulo')?.textContent?.trim()).toBe('Gestor de torneos');
  });

  it('muestra las migas de pan encima del contenido de cada página', async () => {
    const { fixture, el } = await crear();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/org/diplomas');
    await fixture.whenStable();
    const migas = el.querySelector('main app-migas nav');
    expect(migas?.getAttribute('aria-label')).toBe('Migas de pan');
    expect(Array.from(migas?.querySelectorAll('li') ?? []).map(li => li.textContent?.trim())).toEqual(['Inicio', 'Organizador', 'Diplomas']);
  });

  it('tiene enlace para saltar al contenido y un <main> con ese id', async () => {
    const { el } = await crear();
    expect(el.querySelector('a.saltar')?.getAttribute('href')).toBe('#contenido');
    expect(el.querySelector('main#contenido')).not.toBeNull();
  });

  it('el acceso de organizador está en el menú lateral y ya no en el pie', async () => {
    const { el } = await crear();
    expect(el.querySelector('footer a[href="/org"]')).toBeNull();
    expect(el.querySelector('mat-sidenav a[href="/org"]')?.textContent).toContain('organizador');
  });

  it('el botón de tema cambia entre automático, claro y oscuro', async () => {
    const { fixture, el } = await crear();
    const boton = el.querySelector('header button') as HTMLButtonElement;
    expect(boton.textContent).toContain('Tema: automático');
    boton.click();
    await fixture.whenStable();
    expect(boton.textContent).toContain('Tema: claro');
    expect(document.documentElement.style.colorScheme).toBe('light');
    boton.click();
    await fixture.whenStable();
    expect(boton.textContent).toContain('Tema: oscuro');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(boton.getAttribute('aria-label')).toContain('oscuro');
  });
});

describe('App: menú lateral', () => {
  const ancho = new BehaviorSubject<boolean>(false);
  const crear = async (esAncho: boolean) => {
    ancho.next(esAncho);
    TestBed.resetTestingModule();
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TorneoApi, useClass: TorneoApiMemoria }, SESION_INICIADA,
        { provide: BreakpointObserver, useValue: { observe: () => ancho.pipe(map(matches => ({ matches, breakpoints: {} }))) } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, boton: () => el.querySelector('header button[aria-controls]') as HTMLButtonElement | null, menu: () => el.querySelector('mat-sidenav') as HTMLElement };
  };

  it('en pantalla ancha el menú está fijo a la izquierda, abierto, y no hay botón de menú', async () => {
    const { el, boton, menu } = await crear(true);
    expect(boton()).toBeNull();
    expect(menu().classList.contains('mat-drawer-opened')).toBe(true);
    expect(el.querySelector('mat-sidenav-container')?.classList.contains('mat-drawer-container-explicit-backdrop')).toBe(false);
    expect(menu().classList.contains('mat-drawer-side')).toBe(true);
  });

  it('en móvil el menú empieza cerrado y el botón «Abrir menú» lo abre y lo cierra', async () => {
    const { fixture, boton, menu } = await crear(false);
    expect(menu().classList.contains('mat-drawer-opened')).toBe(false);
    expect(boton()?.getAttribute('aria-label')).toBe('Abrir menú');
    expect(boton()?.getAttribute('aria-expanded')).toBe('false');
    boton()!.click();
    await fixture.whenStable();
    expect(menu().classList.contains('mat-drawer-opened')).toBe(true);
    expect(menu().classList.contains('mat-drawer-over')).toBe(true);
    expect(boton()?.getAttribute('aria-expanded')).toBe('true');
    expect(boton()?.getAttribute('aria-label')).toBe('Cerrar menú');
    boton()!.click();
    await fixture.whenStable();
    expect(menu().classList.contains('mat-drawer-opened')).toBe(false);
  });

  it('en móvil, Escape cierra el menú y pulsar un enlace también', async () => {
    const { fixture, el, boton, menu } = await crear(false);
    boton()!.click();
    await fixture.whenStable();
    menu().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await fixture.whenStable();
    expect(menu().classList.contains('mat-drawer-opened')).toBe(false);
    expect(boton()?.getAttribute('aria-expanded')).toBe('false');
    boton()!.click();
    await fixture.whenStable();
    (el.querySelector('mat-sidenav a[href="/rondas/2"]') as HTMLAnchorElement).click();
    await fixture.whenStable();
    expect(menu().classList.contains('mat-drawer-opened')).toBe(false);
  });

  it('en pantalla ancha la cabecera es una barra superior fuera del menú lateral, sin botón de menú', async () => {
    const { el, boton } = await crear(true);
    const cabeceras = el.querySelectorAll('app-cabecera');
    expect(cabeceras.length).toBe(1);
    expect(cabeceras[0].closest('mat-sidenav')).toBeNull();
    expect(cabeceras[0].querySelector('a[href="/"]')?.textContent).toContain('LUDUS Foramontanos');
    expect(boton()).toBeNull();
  });

  it('en móvil la cabecera es una barra superior fuera del cajón, con el botón de menú', async () => {
    const { el, boton } = await crear(false);
    const cabeceras = el.querySelectorAll('app-cabecera');
    expect(cabeceras.length).toBe(1);
    expect(cabeceras[0].closest('mat-sidenav')).toBeNull();
    expect(boton()).not.toBeNull();
  });

  it('al pasar de móvil a ancho, el menú queda abierto y fijo', async () => {
    const { fixture, boton, menu } = await crear(false);
    boton()!.click();
    await fixture.whenStable();
    ancho.next(true);
    await fixture.whenStable();
    expect(boton()).toBeNull();
    expect(menu().classList.contains('mat-drawer-side')).toBe(true);
    expect(menu().classList.contains('mat-drawer-opened')).toBe(true);
  });
});
