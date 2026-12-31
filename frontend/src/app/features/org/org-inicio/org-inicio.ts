import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-org-inicio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Zona de organizador</h1><p>El acceso aún no está definido.</p>`,
})
export class OrgInicio {}
