import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { merge } from 'rxjs';
import { RondasApi } from '../../../core/api/rondas-api';
import { EstadisticasMesa, MAX_DADOS, MesaRonda, Resultado } from '../../../core/models/ronda';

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
      <details class="estadisticas">
        <summary>Estadísticas opcionales</summary>
        <div class="cifras">
          @for (g of grupos; track g.clave) {
            @for (lado of lados; track lado) {
              <label class="campo">{{ g.etiqueta }} {{ lado === 'a' ? mesa().a.nombre : rival.nombre }}
                <input type="number" inputmode="numeric" min="0" max="99" step="1" class="dados" [formControl]="estadistica(g.clave, lado)"
                       [attr.aria-label]="g.accesible(lado === 'a' ? mesa().a.nombre : rival.nombre)" />
              </label>
            }
          }
        </div>
      </details>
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

  /** Oficiales, blindados y FUBAR de cada jugador (`a` = jugador 1, `b` = jugador 2). */
  protected readonly grupos = [
    { clave: 'oficiales', etiqueta: 'Oficiales muertos por', accesible: (n: string) => `Oficiales enemigos muertos por ${n}` },
    { clave: 'blindados', etiqueta: 'Blindados destruidos por', accesible: (n: string) => `Blindados destruidos por ${n}` },
    { clave: 'fubar', etiqueta: 'Malas tiradas (FUBAR) de', accesible: (n: string) => `Malas tiradas (FUBAR) de ${n}` },
  ] as const;
  protected readonly lados = ['a', 'b'] as const;
  readonly #estadisticas = {
    oficiales: { a: new FormControl<number | null>(null), b: new FormControl<number | null>(null) },
    blindados: { a: new FormControl<number | null>(null), b: new FormControl<number | null>(null) },
    fubar: { a: new FormControl<number | null>(null), b: new FormControl<number | null>(null) },
  };
  protected estadistica(clave: keyof EstadisticasMesa, lado: 'a' | 'b'): FormControl<number | null> { return this.#estadisticas[clave][lado]; }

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
      for (const g of this.grupos) for (const l of this.lados) this.#estadisticas[g.clave][l].setValue(m.estadisticas[g.clave][l], { emitEvent: false });
    });
    // Cualquier edición retira el aviso de «guardada» y el error anterior.
    merge(this.resultado.valueChanges, this.dadosA.valueChanges, this.dadosB.valueChanges, this.secundarioA.valueChanges, this.secundarioB.valueChanges,
      ...this.grupos.flatMap(g => this.lados.map(l => this.#estadisticas[g.clave][l].valueChanges)))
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
    const valor = (g: keyof EstadisticasMesa, l: 'a' | 'b'): number | null => this.#estadisticas[g][l].value;
    const estadisticas: EstadisticasMesa = {
      oficiales: { a: valor('oficiales', 'a'), b: valor('oficiales', 'b') },
      blindados: { a: valor('blindados', 'a'), b: valor('blindados', 'b') },
      fubar: { a: valor('fubar', 'a'), b: valor('fubar', 'b') },
    };
    if (![...Object.values(estadisticas)].every(p => dadoValido(p.a) && dadoValido(p.b))) {
      this.error.set(`Las estadísticas deben ser números enteros entre 0 y ${MAX_DADOS}.`);
      return;
    }
    this.guardando.set(true);
    this.#api.guardarMesa(this.ronda(), this.mesa().mesa, {
      resultado: this.resultado.value, dados: { a, b }, secundario: { a: this.secundarioA.value, b: this.secundarioB.value }, estadisticas,
    }).subscribe(r => {
      this.guardando.set(false);
      if (r.ok) { this.guardada.set(true); this.mesaGuardada.emit(r.mesa); }
      else this.error.set(r.error);
    });
  }
}
