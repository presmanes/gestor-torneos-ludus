import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { JugadoresApi } from './jugadores-api';
import { JugadoresApiMemoria } from './jugadores-api.memoria';
import { EJERCITOS } from '../models/ejercitos';

describe('JugadoresApiMemoria', () => {
  const crear = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    return TestBed.inject(JugadoresApi);
  };
  const listar = (api: JugadoresApi) => firstValueFrom(api.listar());
  const alta = (api: JugadoresApi, nombre: string, club = '', ejercito = '') => firstValueFrom(api.alta({ nombre, club, ejercito }));

  it('empieza con 9 jugadores de ejemplo, con bando derivado de su ejército', async () => {
    const js = await listar(crear());
    expect(js).toHaveLength(9);
    expect(js.every(j => !j.baja)).toBe(true);
    for (const j of js) expect(j.bando, j.nombre).toBe(EJERCITOS.find(e => e.nombre === j.ejercito)?.bando ?? '');
  });

  it('alta correcta: id correlativo, nombre y club recortados, bando derivado y al final de la lista', async () => {
    const api = crear();
    const r = await alta(api, '  Nuevo Jugador ', ' Club Delta ', 'USA');
    expect(r).toEqual({ ok: true, jugador: { id: 'j10', nombre: 'Nuevo Jugador', club: 'Club Delta', ejercito: 'USA', bando: 'Aliados', baja: false } });
    expect((await listar(api)).at(-1)?.nombre).toBe('Nuevo Jugador');
  });

  it('un jugador sin ejército es válido y queda sin bando', async () => {
    const r = await alta(crear(), 'Sin Ejército');
    expect(r.ok && [r.jugador.ejercito, r.jugador.bando]).toEqual(['', '']);
  });

  it('errores: nombre vacío, ejército desconocido y nombre repetido (sin mayúsculas, tildes ni espacios) no cambian nada', async () => {
    const api = crear();
    expect(await alta(api, '   ')).toEqual({ ok: false, error: 'El nombre es obligatorio.' });
    expect(await alta(api, 'Otro', '', 'Marte')).toEqual({ ok: false, error: 'Ejército no reconocido.' });
    expect(await alta(api, ' ALDO   pruebas ')).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    expect(await alta(api, 'Áldo Pruebas')).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    expect(await listar(api)).toHaveLength(9);
  });

  it('máximo de 16 jugadores, contando las bajas', async () => {
    const api = crear();
    await firstValueFrom(api.marcarBaja('j1', true));
    for (let i = 1; i <= 7; i++) expect((await alta(api, `Relleno ${i}`)).ok).toBe(true);
    expect(await listar(api)).toHaveLength(16);
    expect(await alta(api, 'Uno de más')).toEqual({ ok: false, error: 'Se ha alcanzado el máximo de 16 jugadores.' });
    expect(await listar(api)).toHaveLength(16);
  });

  it('un nombre repetido con 16 jugadores se rechaza por repetido, no por el tope', async () => {
    const api = crear();
    for (let i = 1; i <= 7; i++) await alta(api, `Relleno ${i}`);
    expect(await alta(api, 'aldo pruebas')).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
  });

  it('marcarBaja cambia y revierte el estado; un id desconocido no cambia nada', async () => {
    const api = crear();
    await firstValueFrom(api.marcarBaja('j2', true));
    expect((await listar(api)).find(j => j.id === 'j2')?.baja).toBe(true);
    await firstValueFrom(api.marcarBaja('j2', false));
    expect((await listar(api)).find(j => j.id === 'j2')?.baja).toBe(false);
    await firstValueFrom(api.marcarBaja('zz', true));
    expect((await listar(api)).filter(j => j.baja)).toHaveLength(0);
  });

  it('cada lectura devuelve copias: modificar el resultado no altera el almacén', async () => {
    const api = crear();
    (await listar(api))[0]!.nombre = 'Alterado';
    expect((await listar(api))[0]?.nombre).not.toBe('Alterado');
  });
});

describe('EJERCITOS', () => {
  it('tiene los 39 ejércitos del motor, sin duplicados y con bando válido', () => {
    expect(EJERCITOS).toHaveLength(39);
    expect(new Set(EJERCITOS.map(e => e.nombre)).size).toBe(39);
    expect(EJERCITOS.every(e => e.bando === 'Aliados' || e.bando === 'Eje')).toBe(true);
    expect(EJERCITOS.find(e => e.nombre === 'Alemania')?.bando).toBe('Eje');
    expect(EJERCITOS.find(e => e.nombre === 'USA')?.bando).toBe('Aliados');
  });
});
