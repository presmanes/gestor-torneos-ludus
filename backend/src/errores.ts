import type { ErrorRequestHandler, RequestHandler } from 'express';

export type CodigoError = 'VALIDACION' | 'REGLA_NEGOCIO' | 'NO_ENCONTRADO' | 'INTERNO' | 'CREDENCIALES' | 'NO_AUTENTICADO' | 'DEMASIADOS_INTENTOS' | 'RONDA_ANTERIOR_SIN_RESULTADOS';

/** Error esperado: se traduce a una respuesta HTTP con la forma `{error:{codigo, mensaje, detalles?}}`. */
export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: CodigoError,
    mensaje: string,
    readonly detalles?: unknown,
  ) {
    super(mensaje);
  }
}

export const noEncontrado: RequestHandler = (_req, _res, next) => {
  next(new ErrorApi(404, 'NO_ENCONTRADO', 'Recurso no encontrado.'));
};

/** Último middleware: nunca devuelve trazas al cliente. */
export const manejarErrores: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ErrorApi) {
    res.status(err.estado).json({ error: { codigo: err.codigo, mensaje: err.message, ...(err.detalles !== undefined && { detalles: err.detalles }) } });
    return;
  }
  // El analizador JSON de Express marca estos errores con `type` (cuerpo mal formado, demasiado grande…).
  if (typeof err === 'object' && err !== null && (err as { type?: string }).type?.startsWith('entity.')) {
    res.status(400).json({ error: { codigo: 'VALIDACION', mensaje: 'El cuerpo de la petición no es JSON válido.' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { codigo: 'INTERNO', mensaje: 'Error interno del servidor.' } });
};
