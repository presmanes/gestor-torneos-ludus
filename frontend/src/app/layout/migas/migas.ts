import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { migasDe } from '../../core/navegacion/migas';

@Component({
  selector: 'app-migas',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './migas.scss',
  template: `
    <nav aria-label="Migas de pan">
      <ol>
        @for (m of migas(); track $index) {
          @if (m.ruta) {
            <li><a [routerLink]="m.ruta">{{ m.texto }}</a></li>
          } @else {
            <li aria-current="page">{{ m.texto }}</li>
          }
        }
      </ol>
    </nav>
  `,
})
export class Migas {
  readonly #router = inject(Router);

  protected readonly migas = toSignal(
    this.#router.events.pipe(
      filter(e => e instanceof NavigationEnd),
      startWith(null),
      map(() => migasDe(this.#router.url)),
    ),
    { initialValue: migasDe(this.#router.url) },
  );
}
