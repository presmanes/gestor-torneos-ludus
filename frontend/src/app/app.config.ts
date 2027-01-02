import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { TorneoApi } from './core/api/torneo-api';
import { TorneoApiHttp } from './core/api/torneo-api.http';
import { JugadoresApi } from './core/api/jugadores-api';
import { AuthApi } from './core/api/auth-api';
import { AuthApiHttp } from './core/api/auth-api.http';
import { JugadoresApiHttp } from './core/api/jugadores-api.http';
import { PremiosApi } from './core/api/premios-api';
import { PremiosApiHttp } from './core/api/premios-api.http';
import { ClasificacionApi } from './core/api/clasificacion-api';
import { EstadisticasApi } from './core/api/estadisticas-api';
import { EstadisticasApiHttp } from './core/api/estadisticas-api.http';
import { ClasificacionApiHttp } from './core/api/clasificacion-api.http';
import { HistoricoApi } from './core/api/historico-api';
import { HistoricoApiHttp } from './core/api/historico-api.http';
import { RondasApi } from './core/api/rondas-api';
import { RondasApiHttp } from './core/api/rondas-api.http';
import { PreferenciasApi } from './core/api/preferencias-api';
import { PreferenciasApiHttp } from './core/api/preferencias-api.http';
import { interceptorErrores } from './core/avisos/interceptor-errores';
import { interceptorSesion } from './core/auth/interceptor-sesion';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([interceptorSesion, interceptorErrores])),
    // Provisional: la vista pública usa datos de ejemplo hasta que exista su endpoint (requiere confirmar qué datos se publican).
    { provide: TorneoApi, useClass: TorneoApiHttp },
    // La zona de organizador habla con la API real (`/api/v1`; en desarrollo, vía proxy.conf.json).
    { provide: JugadoresApi, useClass: JugadoresApiHttp },
    { provide: PreferenciasApi, useClass: PreferenciasApiHttp },
    { provide: RondasApi, useClass: RondasApiHttp },
    { provide: ClasificacionApi, useClass: ClasificacionApiHttp },
    { provide: EstadisticasApi, useClass: EstadisticasApiHttp },
    { provide: PremiosApi, useClass: PremiosApiHttp },
    { provide: HistoricoApi, useClass: HistoricoApiHttp },
    { provide: AuthApi, useClass: AuthApiHttp },
  ]
};
