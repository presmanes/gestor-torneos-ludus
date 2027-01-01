import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { PreferenciasApi, ResultadoPreferencias } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { Preferencias } from '../../../core/models/preferencias';
import { PreferenciasPagina } from './preferencias';

const ejemplo: Preferencias = {
  nombre: 'Torneo de prueba', fecha: '2027-03-06',
  puntos: { victoria: 4, empate: 2, derrota: 1, secundario: 0, descanso: 5 },
  rondasPrevistas: 5, evitarMismoClubEnSiguientes: true, clubesExentos: ['Club Uno', 'Club Dos'],
  hoja: { fechaLugar: 'Sábado, local de pruebas', organizador: 'Club de prueba', lema: 'Lema de prueba', condiciones: ['1000 ptos', '20 dados'] },
};

describe('PreferenciasPagina', () => {
  let api: PreferenciasApiMemoria;
  let jugadores: JugadoresApiMemoria;

  const abrir = async (opciones: { valor?: Preferencias; hayRondas?: boolean } = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }],
    });
    api = TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria;
    jugadores = TestBed.inject(JugadoresApi) as JugadoresApiMemoria;
    if (opciones.valor) api.valor = structuredClone(opciones.valor);
    jugadores.rondasGeneradas = opciones.hayRondas ?? false;
    return montar();
  };

  const montar = async () => {
    const fixture = TestBed.createComponent(PreferenciasPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const campo = (n: string) => el.querySelector(`[name="${n}"]`) as HTMLInputElement & HTMLTextAreaElement;
    const escribir = (n: string, v: string) => { const c = campo(n); c.value = v; c.dispatchEvent(new Event('input')); };
    const marcar = (n: string, v: boolean) => { const c = campo(n); c.checked = v; c.dispatchEvent(new Event('change')); };
    const boton = () => el.querySelector('button[type="submit"]') as HTMLButtonElement;
    const enviar = async () => { boton().click(); await fixture.whenStable(); fixture.detectChanges(); };
    return { fixture, el, campo, escribir, marcar, boton, enviar };
  };

  it('es la página «Preferencias» y muestra lo guardado en cada campo', async () => {
    const { el, campo } = await abrir({ valor: ejemplo });
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Preferencias');
    expect(campo('nombre').value).toBe('Torneo de prueba');
    expect(campo('fecha').value).toBe('2027-03-06');
    expect(['victoria', 'empate', 'derrota', 'secundario', 'descanso'].map(n => campo(n).value)).toEqual(['4', '2', '1', '0', '5']);
    expect(campo('evitarMismoClub').checked).toBe(true);
    expect(campo('clubesExentos').value).toBe('Club Uno, Club Dos');
    expect(campo('fechaLugar').value).toBe('Sábado, local de pruebas');
    expect(campo('organizador').value).toBe('Club de prueba');
    expect(campo('lema').value).toBe('Lema de prueba');
    expect(campo('condiciones').value).toBe('1000 ptos\n20 dados');
  });

  it('sin nada guardado muestra los valores por defecto (3/1/0, secundario 1, descanso 3)', async () => {
    const { campo } = await abrir();
    expect(['victoria', 'empate', 'derrota', 'secundario', 'descanso'].map(n => campo(n).value)).toEqual(['3', '1', '0', '1', '3']);
    expect(campo('nombre').value).toBe('');
    expect(campo('evitarMismoClub').checked).toBe(false);
  });

  it('guardar envía el objeto completo: clubes separados por comas y condiciones una por línea, sin vacías ni espacios', async () => {
    const { escribir, marcar, enviar } = await abrir();
    escribir('nombre', 'Torneo nuevo');
    escribir('fecha', '2027-05-01');
    escribir('victoria', '5');
    escribir('empate', '2');
    marcar('evitarMismoClub', true);
    escribir('clubesExentos', ' Club Uno ,, Club Dos , ');
    escribir('fechaLugar', 'Domingo');
    escribir('organizador', 'Org');
    escribir('lema', 'Lema');
    escribir('condiciones', '  1000 ptos \n\n 20 dados \n');
    await enviar();
    expect(api.valor).toEqual({
      nombre: 'Torneo nuevo', fecha: '2027-05-01',
      puntos: { victoria: 5, empate: 2, derrota: 0, secundario: 1, descanso: 3 },
      rondasPrevistas: 3,
      evitarMismoClubEnSiguientes: true, clubesExentos: ['Club Uno', 'Club Dos'],
      hoja: { fechaLugar: 'Domingo', organizador: 'Org', lema: 'Lema', condiciones: ['1000 ptos', '20 dados'] },
    });
  });

  it('tras guardar avisa con un mensaje de estado y el aviso desaparece al volver a editar', async () => {
    const { el, escribir, enviar, fixture } = await abrir();
    expect(el.querySelector('[role="status"]')).toBeNull();
    await enviar();
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('Preferencias guardadas.');
    escribir('nombre', 'Otro');
    fixture.detectChanges();
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it.each([
    ['victoria', '-1'], ['empate', '21'], ['derrota', '1.5'], ['secundario', ''],
  ])('un punto no válido (%s = «%s») no se envía y muestra un error en el campo', async (nombre, valor) => {
    const { el, escribir, enviar } = await abrir();
    const guardar = vi.spyOn(api, 'guardar');
    escribir(nombre, valor);
    await enviar();
    expect(guardar).not.toHaveBeenCalled();
    expect(el.querySelector('mat-error')?.textContent?.trim()).toBe('Un número entero entre 0 y 20.');
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('un texto de más de 100 caracteres no se envía', async () => {
    const { el, escribir, enviar } = await abrir();
    const guardar = vi.spyOn(api, 'guardar');
    escribir('nombre', 'n'.repeat(101));
    await enviar();
    expect(guardar).not.toHaveBeenCalled();
    expect(el.querySelector('mat-error')?.textContent).toContain('100');
  });

  it('más de 20 condiciones o una condición de más de 100 caracteres no se envían', async () => {
    const { el, escribir, enviar } = await abrir();
    const guardar = vi.spyOn(api, 'guardar');
    escribir('condiciones', Array.from({ length: 21 }, (_, i) => `c${i}`).join('\n'));
    await enviar();
    escribir('condiciones', 'c'.repeat(101));
    await enviar();
    expect(guardar).not.toHaveBeenCalled();
    expect(el.querySelector('mat-error')).not.toBeNull();
  });

  it('un error del servidor se muestra en un aviso accesible, conserva lo escrito y no marca «guardado»', async () => {
    const { el, escribir, enviar, campo } = await abrir();
    api.fallo = 'Datos no válidos.';
    escribir('nombre', 'Lo que escribí');
    await enviar();
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('Datos no válidos.');
    expect(campo('nombre').value).toBe('Lo que escribí');
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('el botón queda desactivado mientras se guarda y se reactiva al terminar', async () => {
    const { fixture, boton } = await abrir();
    const respuesta = new Subject<ResultadoPreferencias>();
    vi.spyOn(api, 'guardar').mockReturnValue(respuesta);
    boton().click();
    fixture.detectChanges();
    expect(boton().disabled).toBe(true);
    respuesta.next({ ok: true, preferencias: ejemplo });
    respuesta.complete();
    fixture.detectChanges();
    expect(boton().disabled).toBe(false);
  });

  it('si no se pueden cargar, lo dice en un aviso y no deja guardar valores por defecto encima', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).cargaFalla = true;
    const { el, boton } = await montar();
    expect(el.querySelector('p.error[role="alert"]')?.textContent).toContain('No se pudieron cargar');
    expect(boton().disabled).toBe(true);
  });

  it('con rondas generadas avisa de que cambiar los puntos recalcula la clasificación', async () => {
    const { el } = await abrir({ hayRondas: true });
    expect(el.querySelector('[role="note"]')?.textContent).toContain('clasificación');
  });

  it('sin rondas generadas no muestra ese aviso', async () => {
    const { el } = await abrir({ hayRondas: false });
    expect(el.querySelector('[role="note"]')).toBeNull();
  });

  describe('número de rondas previstas', () => {
    it('muestra lo guardado y, sin nada guardado, el valor por defecto (3)', async () => {
      const con = await abrir({ valor: ejemplo });
      expect(con.campo('rondasPrevistas').value).toBe('5');
      const sin = await abrir();
      expect(sin.campo('rondasPrevistas').value).toBe('3');
    });

    it('guardar lo envía en el objeto de preferencias', async () => {
      const { escribir, enviar } = await abrir();
      escribir('rondasPrevistas', '7');
      await enviar();
      expect(api.valor.rondasPrevistas).toBe(7);
    });

    it.each([['0'], ['16'], ['2.5'], ['']])('un número de rondas no válido («%s») no se envía y muestra un error en el campo', async valor => {
      const { el, escribir, enviar } = await abrir();
      const guardar = vi.spyOn(api, 'guardar');
      escribir('rondasPrevistas', valor);
      await enviar();
      expect(guardar).not.toHaveBeenCalled();
      expect(el.querySelector('mat-error')?.textContent?.trim()).toBe('Un número entero entre 1 y 15.');
    });

    it('el rechazo del servidor (menos rondas que las ya generadas) se muestra y conserva lo escrito', async () => {
      const { el, escribir, campo, enviar } = await abrir();
      api.fallo = 'Ya hay 4 rondas generadas: el número de rondas previstas no puede ser menor.';
      escribir('rondasPrevistas', '2');
      await enviar();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Ya hay 4 rondas generadas');
      expect(campo('rondasPrevistas').value).toBe('2');
    });
  });
});
