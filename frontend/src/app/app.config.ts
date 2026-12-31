import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { TorneoApi } from './core/api/torneo-api';
import { TorneoApiMemoria } from './core/api/torneo-api.memoria';
import { JugadoresApi } from './core/api/jugadores-api';
import { JugadoresApiHttp } from './core/api/jugadores-api.http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(),
    // Provisional: la vista pública usa datos de ejemplo hasta que exista su endpoint (requiere confirmar qué datos se publican).
    { provide: TorneoApi, useClass: TorneoApiMemoria },
    // La zona de organizador habla con la API real (`/api/v1`; en desarrollo, vía proxy.conf.json).
    { provide: JugadoresApi, useClass: JugadoresApiHttp },
  ]
};
