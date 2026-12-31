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

describe('JugadoresApiMemoria.editar', () => {
  const crear = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    return TestBed.inject(JugadoresApi);
  };
  const editar = (api: JugadoresApi, id: string, nombre: string, club = '', ejercito = '') => firstValueFrom(api.editar(id, { nombre, club, ejercito }));

  it('cambia nombre, club y ejército (y deriva el bando) conservando id, posición y estado de baja', async () => {
    const api = crear();
    await firstValueFrom(api.marcarBaja('j2', true));
    const r = await editar(api, 'j2', '  Berta Renombrada ', ' Club Nuevo ', 'USA');
    expect(r).toEqual({ ok: true, jugador: { id: 'j2', nombre: 'Berta Renombrada', club: 'Club Nuevo', ejercito: 'USA', bando: 'Aliados', baja: true } });
    const js = await firstValueFrom(api.listar());
    expect(js).toHaveLength(9);
    expect(js[1]).toMatchObject({ id: 'j2', nombre: 'Berta Renombrada', baja: true });
  });

  it('puede quitar el ejército (queda sin bando)', async () => {
    const r = await editar(crear(), 'j1', 'Aldo Pruebas', 'Club Alfa', '');
    expect(r.ok && [r.jugador.ejercito, r.jugador.bando]).toEqual(['', '']);
  });

  it('conservar el propio nombre, aunque cambien mayúsculas, tildes o espacios, es válido', async () => {
    const r = await editar(crear(), 'j1', ' ALDO   pruebas ');
    expect(r.ok && r.jugador.nombre).toBe('ALDO   pruebas');
  });

  it('errores sin cambiar nada: nombre vacío, nombre de OTRO jugador, ejército desconocido, id inexistente', async () => {
    const api = crear();
    const antes = await firstValueFrom(api.listar());
    expect(await editar(api, 'j1', '  ')).toEqual({ ok: false, error: 'El nombre es obligatorio.' });
    expect(await editar(api, 'j1', 'berta ficticio')).toEqual({ ok: false, error: 'Ya existe un jugador con ese nombre.' });
    expect(await editar(api, 'j1', 'Aldo Pruebas', '', 'Marte')).toEqual({ ok: false, error: 'Ejército no reconocido.' });
    expect(await editar(api, 'zz', 'Alguien')).toEqual({ ok: false, error: 'El jugador no existe.' });
    expect(await firstValueFrom(api.listar())).toEqual(antes);
  });

  it('con 16 jugadores se puede editar (el tope solo afecta a las altas)', async () => {
    const api = crear();
    for (let i = 1; i <= 7; i++) await firstValueFrom(api.alta({ nombre: `Relleno ${i}`, club: '', ejercito: '' }));
    expect((await editar(api, 'j1', 'Aldo Cambiado')).ok).toBe(true);
  });
});

describe('JugadoresApiMemoria.borrar', () => {
  const crear = (rondas: boolean) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    const api = TestBed.inject(JugadoresApi) as JugadoresApiMemoria;
    api.rondasGeneradas = rondas;
    return api;
  };

  it('hayRondas refleja si el torneo tiene rondas (los datos de ejemplo tienen 3)', async () => {
    expect(await firstValueFrom(crear(true).hayRondas())).toBe(true);
    expect(await firstValueFrom(crear(false).hayRondas())).toBe(false);
  });

  it('sin rondas, borra al jugador y deja a los demás como estaban', async () => {
    const api = crear(false);
    expect(await firstValueFrom(api.borrar('j2'))).toEqual({ ok: true });
    const js = await firstValueFrom(api.listar());
    expect(js).toHaveLength(8);
    expect(js.map(j => j.id)).not.toContain('j2');
  });

  it('con rondas generadas no se puede borrar: hay que marcarlo como baja', async () => {
    const api = crear(true);
    expect(await firstValueFrom(api.borrar('j2'))).toEqual({ ok: false, error: 'No se puede borrar: hay rondas generadas. Márcalo como baja.' });
    expect(await firstValueFrom(api.listar())).toHaveLength(9);
  });

  it('un id inexistente da error', async () => {
    expect(await firstValueFrom(crear(false).borrar('zz'))).toEqual({ ok: false, error: 'El jugador no existe.' });
  });
});

describe('JugadoresApiMemoria.importarCsv', () => {
  const crear = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    return TestBed.inject(JugadoresApi);
  };
  const importar = (api: JugadoresApi, csv: string) => firstValueFrom(api.importarCsv(csv));

  it('importa las filas válidas; un ejército desconocido se lista pero el jugador se crea sin ejército', async () => {
    const api = crear();
    const r = await importar(api, 'Nombre;Club;Ejército\nNuevo Uno;Club Delta;USA\nNuevo Dos;;Marte');
    expect(r).toEqual({ ok: true, anadidos: 2, omitidas: 0, rechazadas: [], sinReconocer: ['Marte'] });
    const js = await firstValueFrom(api.listar());
    expect(js).toHaveLength(11);
    expect(js.at(-2)).toMatchObject({ nombre: 'Nuevo Uno', club: 'Club Delta', ejercito: 'USA', bando: 'Aliados' });
    expect(js.at(-1)).toMatchObject({ nombre: 'Nuevo Dos', ejercito: '', bando: '' });
  });

  it('opción A (parcial): rechaza los repetidos y los que superan el máximo de 16, con número de fila contando las omitidas', async () => {
    const api = crear();
    const filas = ['Nombre,Club', ',Alfa', 'aldo pruebas,', ...Array.from({ length: 8 }, (_, i) => `Nuevo ${i + 1},`)].join('\n');
    const r = await importar(api, filas);
    expect(r).toEqual({
      ok: true, anadidos: 7, omitidas: 1, sinReconocer: [],
      rechazadas: [
        { fila: 2, nombre: 'aldo pruebas', motivo: 'Ya existe un jugador con ese nombre.' },
        { fila: 10, nombre: 'Nuevo 8', motivo: 'Se ha alcanzado el máximo de 16 jugadores.' },
      ],
    });
    expect(await firstValueFrom(api.listar())).toHaveLength(16);
  });

  it('un repetido dentro del propio fichero se rechaza', async () => {
    const r = await importar(crear(), 'nombre\nAna\nANA');
    expect(r).toMatchObject({ ok: true, anadidos: 1, rechazadas: [{ fila: 2, nombre: 'ANA' }] });
  });

  it('errores: sin columna de nombre y sin filas', async () => {
    const api = crear();
    expect(await importar(api, 'club,ejercito\nAlfa,USA')).toEqual({ ok: false, error: 'No encuentro la columna del nombre.' });
    expect(await importar(api, '')).toEqual({ ok: false, error: 'El fichero no contiene filas.' });
    expect(await importar(api, 'nombre,club')).toEqual({ ok: false, error: 'El fichero no contiene filas.' });
    expect(await firstValueFrom(api.listar())).toHaveLength(9);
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
