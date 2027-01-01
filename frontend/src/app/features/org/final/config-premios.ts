import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { PremiosApi } from '../../../core/api/premios-api';
import { ConfiguracionPremios, MAX_CLUB, Premios } from '../../../core/models/premios';

export interface JugadorPremio { id: string; nombre: string; club: string; baja: boolean }

const normal = (s: string): string => s.trim().toLowerCase();

/**
 * Configuración de los premios del torneo activo (reemplazo completo; las votaciones se conservan). Las reglas de cada
 * premio viven en el servidor: aquí solo se activan y se eligen a mano. No se imprime (el padre le pone `noprint`).
 */
@Component({
  selector: 'app-config-premios',
  imports: [ReactiveFormsModule, MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './config-premios.scss',
  template: `
    <section class="caja" aria-labelledby="t-config-premios">
      <h2 id="t-config-premios">Configurar premios</h2>
      <p class="mut">Activa los premios que se entregan. Las votaciones que ya hayas anotado se conservan al guardar.</p>

      <form [formGroup]="form" (submit)="$event.preventDefault()">
        <fieldset>
          <legend>Según las partidas</legend>
          <label><input type="checkbox" formControlName="oficiales" /> Oficiales enemigos muertos</label>
          <label><input type="checkbox" formControlName="blindados" /> Blindados destruidos</label>
          <label><input type="checkbox" formControlName="fubar" /> Malas tiradas (FUBAR)</label>
          <label><input type="checkbox" formControlName="bandos" /> Premios por bando (Aliados y Eje)</label>
          <label><input type="checkbox" formControlName="cuchara" /> Cuchara de madera (último clasificado)</label>
        </fieldset>

        <fieldset>
          <legend>Por votación</legend>
          <label><input type="checkbox" formControlName="deportividad" /> Deportividad (notas de los jugadores)</label>
          <label><input type="checkbox" formControlName="pinturaActivo" /> Premio de pintura</label>
          @if (form.controls.pinturaActivo.value) {
            <label class="sub"><input type="checkbox" formControlName="pinturaOrg" /> La elige el organizador</label>
            @if (form.controls.pinturaOrg.value) {
              <label class="sub">Ganador de pintura
                <select formControlName="pinturaGanador">
                  <option value="">(sin elegir)</option>
                  @for (j of jugadores(); track j.id) { <option [value]="j.id">{{ nombre(j) }}</option> }
                </select>
              </label>
            }
          }
        </fieldset>

        <fieldset>
          <legend>Excluidos del concurso de pintura</legend>
          <p class="mut">Los jugadores marcados no reciben votos de pintura.</p>
          <div class="lista">
            @for (j of jugadores(); track j.id) {
              <label><input type="checkbox" [formControl]="excluido(j.id)" /> {{ nombre(j) }}</label>
            }
          </div>
        </fieldset>

        <fieldset>
          <legend>Mejor jugador de un club</legend>
          <label><input type="checkbox" formControlName="clubActivo" /> Mejor jugador de un club</label>
          @if (form.controls.clubActivo.value) {
            <label class="sub">Club del premio <input type="text" formControlName="club" maxlength="200" autocomplete="off" /></label>
            @if (intentado() && form.controls.club.invalid) { <p class="campo-error" role="alert">El club admite hasta ${MAX_CLUB} caracteres.</p> }
            <label class="sub">Jugador elegido del club
              <select formControlName="clubElegido">
                <option value="">(el mejor clasificado del club)</option>
                @for (j of jugadoresDelClub(); track j.id) { <option [value]="j.id">{{ nombre(j) }}</option> }
              </select>
            </label>
            <p class="mut">Sin club escrito no hay premio de club.</p>
          }
        </fieldset>

        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (guardadoOk()) { <p class="ok" role="status">Premios guardados.</p> }

        <div class="acciones">
          <button mat-flat-button type="button" [disabled]="enviando()" (click)="guardar()">Guardar premios</button>
        </div>
      </form>
    </section>
  `,
})
export class ConfigPremiosForm implements OnInit {
  readonly #api = inject(PremiosApi);
  readonly #fb = inject(NonNullableFormBuilder);

  readonly premios = input.required<Premios>();
  readonly jugadores = input.required<JugadorPremio[]>();
  /** Se emite tras guardar bien, para que el padre recargue la hoja. */
  readonly guardado = output<void>();

  protected readonly form = this.#fb.group({
    oficiales: true, blindados: true, fubar: true, bandos: true, cuchara: true, deportividad: false,
    pinturaActivo: false, pinturaOrg: false, pinturaGanador: '',
    excluidos: this.#fb.record<boolean>({}),
    clubActivo: false, club: ['', [Validators.maxLength(MAX_CLUB)]], clubElegido: '',
  });

  protected readonly enviando = signal(false);
  protected readonly error = signal('');
  protected readonly guardadoOk = signal(false);
  protected readonly intentado = signal(false);

  readonly #club = toSignal(this.form.controls.club.valueChanges, { initialValue: '' });
  protected readonly jugadoresDelClub = computed(() => {
    const c = normal(this.#club());
    return c ? this.jugadores().filter(j => normal(j.club) === c) : [];
  });

  ngOnInit(): void {
    const p = this.premios();
    for (const j of this.jugadores()) this.form.controls.excluidos.addControl(j.id, new FormControl(p.pintura.excluidos.includes(j.id), { nonNullable: true }));
    this.form.patchValue({
      oficiales: p.oficiales, blindados: p.blindados, fubar: p.fubar, bandos: p.bandos, cuchara: p.cuchara, deportividad: p.deportividad,
      pinturaActivo: p.pintura.activo, pinturaOrg: p.pintura.elegidaPorOrganizador, pinturaGanador: p.pintura.ganador,
      clubActivo: p.mejorDelClub.activo, club: p.mejorDelClub.club, clubElegido: p.mejorDelClub.elegido,
    });
  }

  protected excluido(id: string): FormControl<boolean> {
    return this.form.controls.excluidos.controls[id]!;
  }

  protected nombre(j: JugadorPremio): string {
    return j.baja ? `${j.nombre} (baja)` : j.nombre;
  }

  protected guardar(): void {
    if (this.enviando()) return;
    this.intentado.set(true);
    this.guardadoOk.set(false);
    this.error.set('');
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const club = v.club.trim();
    const config: ConfiguracionPremios = {
      oficiales: v.oficiales, blindados: v.blindados, fubar: v.fubar, bandos: v.bandos, cuchara: v.cuchara, deportividad: v.deportividad,
      pintura: {
        activo: v.pinturaActivo, elegidaPorOrganizador: v.pinturaOrg,
        ganador: v.pinturaOrg ? v.pinturaGanador : '',
        excluidos: this.jugadores().filter(j => v.excluidos[j.id]).map(j => j.id),
      },
      mejorDelClub: {
        activo: v.clubActivo, club,
        // Solo vale un elegido que sea del club escrito.
        elegido: this.jugadoresDelClub().some(j => j.id === v.clubElegido) ? v.clubElegido : '',
      },
    };
    this.enviando.set(true);
    this.#api.guardar(config).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) {
        this.guardadoOk.set(true);
        this.guardado.emit();
      } else {
        this.error.set(r.error);
      }
    });
  }
}
