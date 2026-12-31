// Naciones, bandos y banderas. Port de L2437–L2449 del prototipo 9 (AF §4.1).
// Los nombres canónicos conservan la grafía del prototipo (sin tildes en varios casos) porque son la clave de identidad.

export type Bando = 'Aliados' | 'Eje';
export type NacionEntrada = readonly [nombre: string, bando: Bando, bandera: string];

export const NATIONS: readonly NacionEntrada[] = [
  ['Alemania', 'Eje', 'de'], ['Australia', 'Aliados', 'au'], ['Belgica', 'Aliados', 'be'], ['Bulgaria', 'Eje', 'bg'],
  ['China Nacionalista KMT', 'Aliados', 'tw'], ['China Comunista', 'Aliados', 'cn'], ['China Señores de la guerra', 'Aliados', 'cn'],
  ['Eslovaquia', 'Eje', 'sk'], ['Finlandia', 'Eje', 'fi'], ['Francia', 'Aliados', 'fr'], ['Francia Libre', 'Aliados', 'fr'],
  ['Francia de Vichi', 'Eje', 'fr'], ['Gran Bretaña', 'Aliados', 'gb'], ['Grecia', 'Aliados', 'gr'], ['Holanda', 'Aliados', 'nl'],
  ['Hungria', 'Eje', 'hu'], ['Italia Regio Ejercito', 'Eje', 'it'], ['Republica Nacional de Italia', 'Eje', 'it'],
  ['Italia Cobeligerante', 'Aliados', 'it'], ['Japon', 'Eje', 'jp'], ['SNLF Janpones', 'Eje', 'jp'], ['Noruega', 'Aliados', 'no'],
  ['Partisanos', 'Aliados', 'par'], ['Polonia', 'Aliados', 'pl'], ['Ejercito Popular de Polonia', 'Aliados', 'pl'],
  ['Rumania', 'Eje', 'ro'], ['URSS', 'Aliados', 'su'], ['USA', 'Aliados', 'us'], ['Canada', 'Aliados', 'ca'],
  ['Nueva Zelanda', 'Aliados', 'nz'], ['India', 'Aliados', 'in'], ['Sudafrica', 'Aliados', 'za'], ['Africa Oriental', 'Aliados', 'gb'],
  ['Chindits', 'Aliados', 'gb'], ['Division Azul', 'Eje', 'es'], ['Brasil', 'Aliados', 'br'], ['GCE Nacionales', 'Eje', 'es'],
  ['GCE Republica', 'Aliados', 'esr'], ['GCE Italia', 'Eje', 'it'],
];

export const NATION_ALIASES: Readonly<Record<string, string>> = {
  'estados unidos': 'USA', 'eeuu': 'USA', 'ee.uu.': 'USA', 'reino unido': 'Gran Bretaña', 'gran bretana': 'Gran Bretaña',
  'inglaterra': 'Gran Bretaña', 'rusia': 'URSS', 'union sovietica': 'URSS', 'sovietica': 'URSS', 'alemania nazi': 'Alemania',
  'japon imperial': 'Japon', 'italia': 'Italia Regio Ejercito', 'francia vichy': 'Francia de Vichi', 'vichy': 'Francia de Vichi',
  'holanda': 'Holanda', 'paises bajos': 'Holanda',
};

/** Minúsculas, sin tildes, espacios colapsados y recortados. `null`/`undefined`/vacío → ''. */
export const _norm = (s: unknown): string =>
  String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Nombre canónico de la nación (exacto normalizado o alias), o '' si no se reconoce. */
export const matchNation = (n: unknown): string => {
  const k = _norm(n);
  if (!k) return '';
  const x = NATIONS.find(y => _norm(y[0]) === k);
  if (x) return x[0];
  // Divergencia H17 (decidida: corregir): solo propiedades propias; el prototipo
  // devolvía miembros heredados de Object para "constructor", "__proto__", etc.
  return Object.hasOwn(NATION_ALIASES, k) ? (NATION_ALIASES[k] ?? '') : '';
};

/** Bando de un ejército; el bando nunca se introduce a mano, sale del ejército. */
export const bandoOf = (n: unknown): Bando | '' => {
  const c = matchNation(n);
  const x = NATIONS.find(y => y[0] === c);
  return x ? x[1] : '';
};

/** Código de bandera del ejército, o ''. */
export const flagOf = (n: unknown): string => {
  const c = matchNation(n);
  const x = NATIONS.find(y => y[0] === c);
  return x ? x[2] : '';
};
