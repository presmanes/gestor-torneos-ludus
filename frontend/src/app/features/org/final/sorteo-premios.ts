import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { PremiosApi } from '../../../core/api/premios-api';
import { Sorteo } from '../../../core/models/sorteo';
import { ConfirmarDialogo, DatosConfirmacion } from '../rondas/confirmar-dialogo';

/**
 * Sorteo del orden en que los jugadores eligen premio (el nº 1 elige primero). El orden lo calcula el servidor con el
 * motor; aquí solo se pide y se muestra el aviso de lista desactualizada. El orden sorteado sale en la hoja. No se imprime.
 */
@Component({
  selector: 'app-sorteo-premios',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './sorteo-premios.scss',
  template: `
    <section class="caja" aria-labelledby="t-sorteo">
      <h2 id="t-sorteo">Sorteo de premios</h2>
      <p class="mut">Sortea el orden en que los jugadores eligen premio: el nº 1 elige primero. El resultado aparece en la hoja de arriba.</p>

      <label class="bajas">
        <input type="checkbox" [checked]="incluirBajas()" (change)="elegida.set($any($event.target).checked)" />
        Incluir a los jugadores de baja
      </label>
      <p class="mut">Se aplica al próximo sorteo: cambiarlo no borra el actual.</p>

      @if (sorteo().desactualizado) {
        <p class="info aviso">La lista de jugadores ha cambiado desde el sorteo: vuelve a sortear.</p>
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      <div class="acciones">
        <button mat-flat-button type="button" [disabled]="enviando()" (click)="pulsar()">{{ hayOrden() ? 'Volver a sortear' : 'Sortear orden' }}</button>
      </div>
    </section>
  `,
})
export class SorteoPremios {
  readonly #api = inject(PremiosApi);
  readonly #dialogo = inject(MatDialog);

  readonly sorteo = input.required<Sorteo>();
  /** Emite el sorteo nuevo tras un sorteo correcto. */
  readonly sorteado = output<Sorteo>();

  /** Casilla: hasta que se toca, parte del valor del último sorteo. */
  protected readonly elegida = signal<boolean | null>(null);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  protected incluirBajas(): boolean { return this.elegida() ?? this.sorteo().incluirBajas; }
  protected hayOrden(): boolean { return this.sorteo().orden.length > 0; }

  protected pulsar(): void {
    if (this.enviando()) return;
    if (!this.hayOrden()) { this.sortear(); return; }
    this.#dialogo.open<ConfirmarDialogo, DatosConfirmacion, boolean | undefined>(ConfirmarDialogo, {
      data: { titulo: 'Volver a sortear', mensaje: 'El nuevo orden reemplaza al anterior y no se puede recuperar.', confirmar: 'Sortear de nuevo' },
      role: 'alertdialog', ariaDescribedBy: 'confirmar-mensaje',
    }).beforeClosed().subscribe(ok => { if (ok) this.sortear(); });
  }

  private sortear(): void {
    this.enviando.set(true);
    this.error.set('');
    this.#api.sortear(this.incluirBajas()).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) this.sorteado.emit(r.sorteo); else this.error.set(r.error);
    });
  }
}
