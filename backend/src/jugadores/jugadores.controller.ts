import type { Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ErrorApi } from '../errores';
import { altaJugadorEsquema, bajaEsquema, importarCsvEsquema } from './jugadores.esquemas';
import type { ServicioJugadores } from './jugadores.service';

function validar<T>(esquema: ZodType<T>, entrada: unknown): T {
  const r = esquema.safeParse(entrada);
  if (!r.success) {
    throw new ErrorApi(400, 'VALIDACION', 'Datos no válidos.', r.error.issues.map(i => ({ campo: i.path.join('.'), mensaje: i.message })));
  }
  return r.data;
}

const idDe = (req: Request): string => String(req.params['id']);

export function crearControladorJugadores(servicio: ServicioJugadores) {
  return {
    listar: async (_req: Request, res: Response): Promise<void> => {
      res.json(await servicio.listar());
    },
    alta: async (req: Request, res: Response): Promise<void> => {
      res.status(201).json(await servicio.alta(validar(altaJugadorEsquema, req.body)));
    },
    editar: async (req: Request, res: Response): Promise<void> => {
      res.json(await servicio.editar(idDe(req), validar(altaJugadorEsquema, req.body)));
    },
    borrar: async (req: Request, res: Response): Promise<void> => {
      await servicio.borrar(idDe(req));
      res.status(204).end();
    },
    baja: async (req: Request, res: Response): Promise<void> => {
      await servicio.marcarBaja(idDe(req), validar(bajaEsquema, req.body).baja);
      res.status(204).end();
    },
    importarCsv: async (req: Request, res: Response): Promise<void> => {
      res.json(await servicio.importarCsv(validar(importarCsvEsquema, req.body).texto));
    },
  };
}
