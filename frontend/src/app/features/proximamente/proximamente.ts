import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Página provisional de las secciones aún sin construir. El título llega por `data` de la ruta. */
@Component({
  selector: 'app-proximamente',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>{{ titulo() }}</h1>
    <p>Próximamente.</p>
  `,
})
export class Proximamente {
  readonly titulo = input.required<string>();
}
