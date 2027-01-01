import { z } from 'zod';
import { validar } from '../validacion';

const MAX_NOMBRE = 100;

/** Cuerpo opcional: sin él equivale a `{ archivar: false }`. */
export const nuevoTorneoEsquema = z.strictObject({
  archivar: z.boolean().default(false),
  confirmarDescarte: z.boolean().default(false),
});
export type NuevoTorneoEntrada = z.output<typeof nuevoTorneoEsquema>;

/** Reemplazo de los dos campos editables de un registro. */
export const editarRegistroEsquema = z.object({
  nombre: z.string().trim().min(1).max(MAX_NOMBRE),
  fecha: z.union([z.literal(''), z.iso.date()]),
});
export type EditarRegistroEntrada = z.output<typeof editarRegistroEsquema>;

/** `?anio=AAAA` opcional. Presente pero vacío o con otro formato es un error. */
export const consultaAnioEsquema = z.object({ anio: z.string().regex(/^\d{4}$/).optional() });

// --- Archivo de exportación/importación del histórico (formato del prototipo: `{app, version, exportado, torneos}` o una lista suelta). ---
// Los límites de tamaño son de esta web (el prototipo no tenía ninguno). Los campos que el esquema no conoce se conservan.
const MAX_REGISTROS = 1000;
const texto = z.string().max(500);
const num = z.union([z.number(), z.string().max(50)]).nullable().optional();
const bando = z.enum(['Aliados', 'Eje', '']);

const jugadorH = z.looseObject({ name: z.string().max(200), club: texto, nacion: texto, bando, baja: z.boolean(), lista: z.record(z.string().max(100), num) });
const clasifH = z.looseObject({
  rank: z.number(), name: z.string().max(200), club: texto, nacion: texto, bando, baja: z.boolean(),
  pts: z.number(), w: z.number(), d: z.number(), l: z.number(), favor: z.number(), contra: z.number(), diff: z.number(),
  sec: z.number(), ofi: z.number(), bli: z.number(), fub: z.number(), byes: z.number(), coef: z.number(),
});
const mesaH = z.looseObject({
  a: z.string().max(200), b: z.string().max(200), res: z.enum(['', 'A', 'B', 'E']), sa: z.boolean(), sb: z.boolean(),
  da: num, db: num, oa: num, ob: num, ba: num, bb: num, fa: num, fb: num,
});
const planH = z.looseObject({ ronda: z.number(), mision: texto, sistema: texto, zona: texto, tipo: texto, obj: z.string().max(2000) });
const premioH = z.looseObject({ key: texto, label: texto, max: z.number().optional(), names: z.array(z.string().max(200)).max(200) });
const premios = z.array(premioH).max(100);

const registroEsquema = z.looseObject({
  id: z.string().min(1).max(100),
  name: z.string().max(200),
  date: z.union([z.literal(''), z.iso.date()]),
  year: z.string().regex(/^\d{4}$/),
  organizer: texto,
  system: texto,
  savedAt: z.string().max(40).refine(s => !Number.isNaN(Date.parse(s)), 'Fecha y hora no válidas.'),
  poster: z.string(),
  players: z.array(jugadorH).max(200),
  standings: z.array(clasifH).max(200),
  rounds: z.array(z.array(mesaH).max(200)).max(50),
  plan: z.array(planH).max(50),
  awards: z.looseObject({ cats: premios, extras: premios, votes: premios }),
});

const listaRegistros = z.array(registroEsquema).max(MAX_REGISTROS);
const envoltorio = z.object({ app: z.literal('gestor-torneos').optional(), version: z.literal(1).optional(), torneos: listaRegistros });

/** Lo que devuelve la exportación; se acepta tal cual o solo la lista de registros. Se elige la rama a mano para que los errores lleven su ruta. */
export type RegistroImportado = z.output<typeof registroEsquema>;
export const validarArchivoHistorico = (cuerpo: unknown): RegistroImportado[] =>
  Array.isArray(cuerpo) ? validar(listaRegistros, cuerpo) : validar(envoltorio, cuerpo).torneos;
