import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Sesion } from '../../../core/auth/sesion';

@Component({
  selector: 'app-org-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Zona de organizador</h1>
    @if (sesion.usuario(); as usuario) {
      <p>Sesión iniciada como {{ usuario }}.</p>
    }
  `,
})
export class OrgInicio {
  protected readonly sesion = inject(Sesion);
}
