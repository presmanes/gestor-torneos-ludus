import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { routes } from './app.routes';
import { PaginadorEs } from './core/i18n/paginador-es';
import { TorneoApi } from './core/api/torneo-api';
import { TorneoApiMemoria } from './core/api/torneo-api.memoria';
import { JugadoresApi } from './core/api/jugadores-api';
import { JugadoresApiMemoria } from './core/api/jugadores-api.memoria';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Provisional: datos de ejemplo hasta que exista la API (sustituir por una implementación con HttpClient).
    { provide: TorneoApi, useClass: TorneoApiMemoria },
    { provide: JugadoresApi, useClass: JugadoresApiMemoria },
    { provide: MatPaginatorIntl, useClass: PaginadorEs },
  ]
};
