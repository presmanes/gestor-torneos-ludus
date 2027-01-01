# Copias de seguridad de la base de datos

Scripts de `backend/scripts/` (Node, sin dependencias nuevas). Ejecutan `pg_dump`, `pg_restore` y `psql` **dentro del contenedor `postgres`** de `docker-compose.yml` (PostgreSQL 18.7, la misma versión que el servidor): no hay que instalar nada, y sirven para la base de datos local y para una remota, como la de Render. Necesitan `docker compose up -d` en la raíz del repositorio (y el `.env` de ese `docker-compose.yml`).

## Hacer una copia
```
cd backend
DATABASE_URL='<url de la base de datos>' npm run copia            # crea copias/gestor-AAAAMMDD-HHMMSS.dump
DATABASE_URL='<url>' npm run copia -- /ruta/de/otra/carpeta       # otra carpeta
```
- Formato personalizado de `pg_dump` (comprimido). Por defecto se guarda en `copias/` de la raíz del repositorio, **ignorada por git** (contiene nombres de jugadores): guárdala tú donde corresponda.
- **No borra ninguna copia anterior.** Limpiar las viejas es cosa tuya.
- La URL solo se lee de la variable de entorno; el script no la imprime y quita la contraseña de los mensajes de error.
- Para la base de datos de Render usa la URL de conexión **externa** del panel (con `?sslmode=require` si hace falta **[S]**). No la pegues en ficheros del repositorio ni en chats.

## Restaurar una copia
```
DATABASE_URL='<url de la base de datos de DESTINO>' npm run restaurar -- ../copias/gestor-20270101-120000.dump
```
- Solo sobre una base de datos **vacía** (sin tablas): si tiene tablas, se niega y no toca nada. Para reemplazar los datos de una base existente, créala nueva o vacíala antes a mano.
- Si la restauración falla a mitad, vacía el destino y repite.
- Después de restaurar en una base nueva, arranca el servidor: comprobará que no faltan migraciones.

## Cuándo
A mano: tras cada torneo, antes de un despliegue o de tocar el esquema. No hay copia programada (un cron job de Render es de pago y no se ha preparado).

## Qué está probado y qué no
- Probado contra el PostgreSQL local: copia, rechazo de destino no vacío, rechazo de fichero inexistente, restauración con los datos de vuelta, y que no se imprime la URL (`backend/test-integracion/copias.test.ts`).
- **Sin probar contra Render** (ni con la base de datos gratuita, que caduca a los 30 días: ver `docs/despliegue-render.md`). Si el plan de pago de Render ofrece copias propias, no las he verificado **[S]**.
- Con Node de Windows lanzado desde WSL, si `docker` no está en el PATH de Windows, el script usa `wsl.exe docker`; `DOCKER_CMD` fuerza otro ejecutable.
