import { destinoSeguro } from './destino';

describe('destinoSeguro (evita redirecciones abiertas tras el login)', () => {
  it('acepta rutas internas, con su query y fragmento', () => {
    expect(destinoSeguro('/org/jugadores')).toBe('/org/jugadores');
    expect(destinoSeguro('/rondas/2?x=1#a')).toBe('/rondas/2?x=1#a');
  });

  it.each([undefined, null, '', 'org', 'https://malo.example', 'http://malo.example/org', '//malo.example', '/\\malo.example', '\\\\malo.example', 'javascript:alert(1)', ' /org'])(
    'con %j vuelve al destino por defecto /org', v => {
      expect(destinoSeguro(v as string | undefined)).toBe('/org');
    });

  it('no vuelve a /login (evita el bucle)', () => {
    expect(destinoSeguro('/login')).toBe('/org');
    expect(destinoSeguro('/login?volver=%2Forg')).toBe('/org');
  });
});
