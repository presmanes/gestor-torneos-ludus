// Caracterización de AF §4.1 (L2437–L2449): normalización y naciones.

export function suite(M, test, assert) {
  test('_norm: minúsculas, sin tildes, espacios colapsados y recortados', () => {
    assert.equal(M._norm('  ÁrBOL   ñandú '), 'arbol nandu');
    assert.equal(M._norm('Gran   Bretaña'), 'gran bretana');
  });

  test('_norm: null, undefined y vacío dan cadena vacía', () => {
    assert.equal(M._norm(null), '');
    assert.equal(M._norm(undefined), '');
    assert.equal(M._norm(''), '');
  });

  test('matchNation: coincidencia exacta normalizada devuelve el nombre canónico', () => {
    assert.equal(M.matchNation('alemania'), 'Alemania');
    assert.equal(M.matchNation('  ALEMANIA '), 'Alemania');
    assert.equal(M.matchNation('gran bretana'), 'Gran Bretaña');
  });

  test('matchNation: alias', () => {
    assert.equal(M.matchNation('EEUU'), 'USA');
    assert.equal(M.matchNation('ee.uu.'), 'USA');
    assert.equal(M.matchNation('Estados Unidos'), 'USA');
    assert.equal(M.matchNation('Rusia'), 'URSS');
    assert.equal(M.matchNation('Italia'), 'Italia Regio Ejercito');
    assert.equal(M.matchNation('vichy'), 'Francia de Vichi');
  });

  test('matchNation: desconocida o vacía devuelve cadena vacía', () => {
    assert.equal(M.matchNation('Marte'), '');
    assert.equal(M.matchNation(''), '');
    assert.equal(M.matchNation(null), '');
  });

  test('bandoOf y flagOf derivan de matchNation', () => {
    assert.equal(M.bandoOf('Alemania'), 'Eje');
    assert.equal(M.bandoOf('australia'), 'Aliados');
    assert.equal(M.flagOf('Alemania'), 'de');
    assert.equal(M.flagOf('EEUU'), M.flagOf('USA'));
    assert.equal(M.bandoOf('Marte'), '');
    assert.equal(M.flagOf('Marte'), '');
  });

  test('todas las naciones se reconocen a sí mismas y tienen bando válido', () => {
    for (const [nombre, bando] of M.NATIONS) {
      assert.equal(M.matchNation(nombre), nombre, nombre);
      assert.ok(bando === 'Aliados' || bando === 'Eje', `${nombre}: ${bando}`);
    }
  });
}
