import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { merge } from 'rxjs';
import { RondasApi } from '../../../core/api/rondas-api';
import { MAX_DADOS, MesaRonda, Resultado } from '../../../core/models/ronda';

const dadoValido = (v: number | null): boolean => v === null || (Number.isInteger(v) && v >= 0 && v <= MAX_DADOS);

/**
 * Fila de una mesa: emparejamiento y, si hay rival, resultado, dados y objetivo secundario editables con su propio
 * «Guardar». Se usa dentro de `<ol class="mesas">` como `<li app-mesa-fila>`. Guarda con reemplazo completo de la mesa.
 * Cada campo lleva una etiqueta visible cuyo texto está contenido en su nombre accesible.
 */
@Component({
  selector: 'li[app-mesa-fila]',
  imports: [ReactiveFormsModule, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './mesa-fila.scss',
  host: { '[class.bye]': '!mesa().b' },
  template: `
    <span class="mesa">{{ mesa().mesa }}@if (mesa().forzada) {&ngsp;<span class="fijado">fijado</span>}</span>
    <span class="jugador">{{ mesa().a.nombre }}</span>
    <span class="jugador contra">{{ mesa().b ? mesa().b!.nombre : 'Descansa (BYE)' }}</span>
    @if (mesa().b; as rival) {
      <label class="campo">Resultado
        <select [formControl]="resultado" [attr.aria-label]="'Resultado de la mesa ' + mesa().mesa">
          <option value="">Sin resultado</option>
          <option value="A">Gana {{ mesa().a.nombre }}</option>
          <option value="E">Empate</option>
          <option value="B">Gana {{ rival.nombre }}</option>
        </select>
      </label>
      <label class="campo dados-campo">Dados de {{ mesa().a.nombre }}
        <input type="number" inputmode="numeric" min="0" max="99" step="1" class="dados" [formControl]="dadosA" [attr.aria-label]="'Dados de ' + mesa().a.nombre" />
      </label>
      <label class="campo dados-campo">Dados de {{ rival.nombre }}
        <input type="number" inputmode="numeric" min="0" max="99" step="1" class="dados" [formControl]="dadosB" [attr.aria-label]="'Dados de ' + rival.nombre" />
      </label>
      <label class="campo casilla">Secundario
        <input type="checkbox" [formControl]="secundarioA" [attr.aria-label]="'Objetivo secundario de ' + mesa().a.nombre" />
      </label>
      <label class="campo casilla">Secundario
        <input type="checkbox" [formControl]="secundarioB" [attr.aria-label]="'Objetivo secundario de ' + rival.nombre" />
      </label>
      <div class="accion">
        <button mat-stroked-button type="button" [disabled]="guardando()" [attr.aria-label]="'Guardar la mesa ' + mesa().mesa + ' de la ronda ' + ronda()" (click)="guardar()">Guardar</button>
        @if (error(); as e) { <p class="error" role="alert">{{ e }}</p> }
        @if (guardada()) { <p class="guardada" role="status">Mesa guardada.</p> }
      </div>
    } @else {
      <span class="sin-rival">Sin rival: no hay resultado que anotar.</span>
    }
  `,
})
export class MesaFila {
  readonly ronda = input.required<number>();
  readonly mesa = input.required<MesaRonda>();
  /** La mesa tal como la ha guardado el servidor. */
  readonly mesaGuardada = output<MesaRonda>();

  readonly #api = inject(RondasApi);

  protected readonly resultado = new FormControl<Resultado>('', { nonNullable: true });
  protected readonly dadosA = new FormControl<number | null>(null);
  protected readonly dadosB = new FormControl<number | null>(null);
  protected readonly secundarioA = new FormControl(false, { nonNullable: true });
  protected readonly secundarioB = new FormControl(false, { nonNullable: true });

  protected readonly guardando = signal(false);
  protected readonly error = signal('');
  protected readonly guardada = signal(false);

  constructor() {
    // Cada vez que llega la mesa (carga o guardado), los campos reflejan lo que hay en el servidor.
    effect(() => {
      const m = this.mesa();
      this.resultado.setValue(m.resultado, { emitEvent: false });
      this.dadosA.setValue(m.dados.a, { emitEvent: false });
      this.dadosB.setValue(m.dados.b, { emitEvent: false });
      this.secundarioA.setValue(m.secundario.a, { emitEvent: false });
      this.secundarioB.setValue(m.secundario.b, { emitEvent: false });
    });
    // Cualquier edición retira el aviso de «guardada» y el error anterior.
    merge(this.resultado.valueChanges, this.dadosA.valueChanges, this.dadosB.valueChanges, this.secundarioA.valueChanges, this.secundarioB.valueChanges)
      .subscribe(() => { this.guardada.set(false); this.error.set(''); });
  }

  protected guardar(): void {
    this.error.set('');
    this.guardada.set(false);
    const a = this.dadosA.value, b = this.dadosB.value;
    if (!dadoValido(a) || !dadoValido(b)) {
      this.error.set(`Los dados deben ser números enteros entre 0 y ${MAX_DADOS}.`);
      return;
    }
    this.guardando.set(true);
    this.#api.guardarMesa(this.ronda(), this.mesa().mesa, {
      resultado: this.resultado.value, dados: { a, b }, secundario: { a: this.secundarioA.value, b: this.secundarioB.value },
    }).subscribe(r => {
      this.guardando.set(false);
      if (r.ok) { this.guardada.set(true); this.mesaGuardada.emit(r.mesa); }
      else this.error.set(r.error);
    });
  }
}
