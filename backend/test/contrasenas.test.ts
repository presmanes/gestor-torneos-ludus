import { describe, expect, it } from 'vitest';
import { hashear, verificar } from '../src/auth/contrasenas';
import { crearOrganizador } from '../src/auth/crear-organizador';
import { crearRepositorioOrganizadoresMemoria } from '../src/auth/organizadores.repositorio';
import { opcionesCookie } from '../src/auth/sesion';

describe('contraseñas', () => {
  it('hashear produce un hash bcrypt distinto de la contraseña y distinto cada vez (sal)', async () => {
    const h1 = await hashear('clave-de-prueba', 4);
    const h2 = await hashear('clave-de-prueba', 4);
    expect(h1).toMatch(/^\$2[aby]\$04\$/);
    expect(h1).not.toContain('clave-de-prueba');
    expect(h1).not.toBe(h2);
  });

  it('verificar acepta la correcta y rechaza la incorrecta o un hash mal formado (sin lanzar)', async () => {
    const h = await hashear('clave-de-prueba', 4);
    expect(await verificar('clave-de-prueba', h)).toBe(true);
    expect(await verificar('otra-clave', h)).toBe(false);
    expect(await verificar('clave-de-prueba', 'no-es-un-hash')).toBe(false);
  });

  it('el coste por defecto es 12', async () => {
    expect(await hashear('clave-de-prueba')).toMatch(/^\$2[aby]\$12\$/);
  });
});

describe('crearOrganizador', () => {
  it('crea la cuenta con el usuario en minúsculas y guarda solo el hash', async () => {
    const repo = crearRepositorioOrganizadoresMemoria();
    expect(await crearOrganizador(repo, '  Ana.Org ', 'frase de prueba', 4)).toEqual({ ok: true });
    const o = await repo.buscar('ANA.ORG');
    expect(o?.usuario).toBe('ana.org');
    expect(o?.hash).not.toContain('frase de prueba');
    expect(await verificar('frase de prueba', o!.hash)).toBe(true);
  });

  it('con un usuario que ya existe cambia la contraseña', async () => {
    const repo = crearRepositorioOrganizadoresMemoria();
    await crearOrganizador(repo, 'ana', 'primera clave', 4);
    await crearOrganizador(repo, 'ANA', 'segunda clave', 4);
    const o = await repo.buscar('ana');
    expect(await verificar('segunda clave', o!.hash)).toBe(true);
    expect(await verificar('primera clave', o!.hash)).toBe(false);
  });

  it('exige usuario y una contraseña de al menos 8 caracteres (7 no vale, 8 sí)', async () => {
    const repo = crearRepositorioOrganizadoresMemoria();
    expect(await crearOrganizador(repo, '   ', 'frase de prueba', 4)).toEqual({ ok: false, error: 'El usuario es obligatorio.' });
    expect(await crearOrganizador(repo, 'ana', '1234567', 4)).toEqual({ ok: false, error: 'La contraseña debe tener al menos 8 caracteres.' });
    expect(await repo.buscar('ana')).toBeUndefined();
    expect(await crearOrganizador(repo, 'ana', '12345678', 4)).toEqual({ ok: true });
  });
});

describe('opcionesCookie', () => {
  it('HttpOnly, SameSite=Lax, 8 horas; Secure solo en producción', () => {
    expect(opcionesCookie(false)).toEqual({ httpOnly: true, sameSite: 'lax', secure: false, maxAge: 8 * 60 * 60 * 1000 });
    expect(opcionesCookie(true).secure).toBe(true);
  });
});
