import type { Request, Response } from 'express';
import { ErrorApi } from '../errores';
import { altaJugadorEsquema } from './jugadores.esquemas';
import type { ServicioJugadores } from './jugadores.service';

export function crearControladorJugadores(servicio: ServicioJugadores) {
  return {
    listar: (_req: Request, res: Response): void => {
      res.json(servicio.listar());
    },

    alta: (req: Request, res: Response): void => {
      const entrada = altaJugadorEsquema.safeParse(req.body);
      if (!entrada.success) {
        throw new ErrorApi(400, 'VALIDACION', 'Datos de jugador no válidos.', entrada.error.issues.map(i => ({ campo: i.path.join('.'), mensaje: i.message })));
      }
      res.status(201).json(servicio.alta(entrada.data));
    },
  };
}
