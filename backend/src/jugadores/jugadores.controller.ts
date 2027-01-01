import type { Request, Response } from 'express';
import { validar } from '../validacion';
import { altaJugadorEsquema, bajaEsquema, importarCsvEsquema } from './jugadores.esquemas';
import type { ServicioJugadores } from './jugadores.service';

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
