import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GUIA, PREGUNTAS_JUGADORES, PREGUNTAS_ORGANIZADOR } from './contenido';

/**
 * Ayuda pública: guía del organizador y preguntas frecuentes. Contenido estático (`contenido.ts`): no pide nada al servidor
 * y no muestra datos de ningún torneo, así que es seguro publicarla sin sesión.
 */
@Component({
  selector: 'app-ayuda',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './ayuda.scss',
  template: `
    <h1>Ayuda</h1>

    <section class="caja" aria-labelledby="t-jugadores">
      <h2 id="t-jugadores">Para los jugadores</h2>
      @for (p of jugadores; track p.pregunta) {
        <details class="pregunta"><summary>{{ p.pregunta }}</summary><p>{{ p.respuesta }}</p></details>
      }
    </section>

    <section class="caja" aria-labelledby="t-organizador">
      <h2 id="t-organizador">Para el organizador</h2>
      <h3>Guía paso a paso</h3>
      <ol class="guia">
        @for (paso of guia; track paso.titulo) {
          <li>
            <b>{{ paso.titulo }}</b>
            <span class="detalle">{{ paso.detalle }}</span>
            <a [routerLink]="paso.ruta">Ir a la pantalla</a>
          </li>
        }
      </ol>
      <h3>Preguntas frecuentes</h3>
      @for (p of organizador; track p.pregunta) {
        <details class="pregunta"><summary>{{ p.pregunta }}</summary><p>{{ p.respuesta }}</p></details>
      }
    </section>
  `,
})
export class Ayuda {
  protected readonly guia = GUIA;
  protected readonly jugadores = PREGUNTAS_JUGADORES;
  protected readonly organizador = PREGUNTAS_ORGANIZADOR;
}
