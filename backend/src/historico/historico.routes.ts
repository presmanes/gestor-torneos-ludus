import type { RegistroHistorico } from '@gestor-torneos/engine';
import express, { Router } from 'express';
import { validar } from '../validacion';
import { consultaAnioEsquema, editarRegistroEsquema, validarArchivoHistorico } from './historico.esquemas';
import type { crearServicioHistorico } from './historico.service';

export const LIMITE_IMPORTAR = '5mb';

export function crearRutasHistorico(servicio: ReturnType<typeof crearServicioHistorico>): Router {
  const router = Router();
  router.get('/', async (req, res) => {
    res.json(await servicio.listar(validar(consultaAnioEsquema, req.query).anio));
  });
  // Antes que `/:id`: «estadisticas», «exportar» e «importar» no son ids.
  router.get('/exportar', async (_req, res) => {
    const archivo = await servicio.exportar();
    res.setHeader('Content-Disposition', `attachment; filename="historico_torneos_${archivo.exportado.slice(0, 10)}.json"`);
    res.json(archivo);
  });
  // Los carteles van en base64: esta ruta admite hasta 5 MB (el resto, 100 kB). El analizador va después de la sesión y del guard.
  router.post('/importar', express.json({ limit: LIMITE_IMPORTAR }), async (req, res) => {
    res.json(await servicio.importar(validarArchivoHistorico(req.body) as RegistroHistorico[]));
  });
  router.get('/estadisticas', async (req, res) => {
    res.json(await servicio.estadisticas(validar(consultaAnioEsquema, req.query).anio));
  });
  router.get('/:id', async (req, res) => {
    res.json(await servicio.obtener(req.params['id']!));
  });
  router.put('/:id', async (req, res) => {
    res.json(await servicio.editar(req.params['id']!, validar(editarRegistroEsquema, req.body)));
  });
  router.delete('/:id', async (req, res) => {
    await servicio.borrar(req.params['id']!);
    res.status(204).end();
  });
  return router;
}
