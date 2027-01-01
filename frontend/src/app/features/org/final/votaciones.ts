import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { PremiosApi } from '../../../core/api/premios-api';
import { Premios, TipoVotacion } from '../../../core/models/premios';
import { JugadorPremio } from './config-premios';

const TIPOS: ReadonlyArray<{ tipo: TipoVotacion; titulo: string }> = [
  { tipo: 'deportividad', titulo: 'Deportividad' },
  { tipo: 'pintura', titulo: 'Pintura' },
];

/**
 * Votaciones (0–10) de deportividad y pintura: el organizador teclea las notas de cada votante a los demás. Cada guardado
 * reemplaza la fila de ese votante. Las reglas (media, desempates, excluidos) viven en el servidor. No se imprime.
 */
@Component({
  selector: 'app-votaciones',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './votaciones.scss',
  template: `
    <section class="caja" aria-labelledby="t-votaciones">
      <h2 id="t-votaciones">Votaciones</h2>
      <p class="mut">Teclea las notas (0–10) que cada jugador pone a los demás. Al cambiar de votante o de pestaña se descartan las notas sin guardar.</p>

      <div class="pestanas" role="group" aria-label="Tipo de votación">
        @for (t of tipos; track t.tipo) {
          <button type="button" [attr.aria-pressed]="tipo() === t.tipo" (click)="elegirTipo(t.tipo)">{{ t.titulo }}</button>
        }
      </div>

      <label class="votante">Votante
        <select (change)="elegirVotante($any($event.target).value)">
          <option value="" [selected]="!votante()">(elige quién vota)</option>
          @for (j of jugadores(); track j.id) {
            <option [value]="j.id" [selected]="j.id === votante()">{{ nombre(j) }}{{ yaVoto(j.id) ? ' ✓' : '' }}</option>
          }
        </select>
      </label>

      @if (votante()) {
        <ul class="notas">
          @for (c of candidatos(); track c.id) {
            <li>
              <label>Nota a {{ nombre(c) }}
                <input type="number" min="0" max="10" step="0.5" [value]="notas()[c.id] ?? ''" (input)="poner(c.id, $any($event.target).value)" />
              </label>
            </li>
          }
        </ul>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
        @if (guardadoOk()) { <p class="ok" role="status">{{ guardadoOk() }}</p> }
        <div class="acciones">
          <button mat-flat-button type="button" [disabled]="enviando()" (click)="guardar()">Guardar votos de {{ nombreVotante() }}</button>
        </div>
      }
    </section>
  `,
})
export class Votaciones {
  readonly #api = inject(PremiosApi);

  readonly premios = input.required<Premios>();
  readonly jugadores = input.required<JugadorPremio[]>();
  /** Se emite tras guardar bien, para que el padre recargue la hoja. */
  readonly guardado = output<void>();

  protected readonly tipos = TIPOS;
  protected readonly tipo = signal<TipoVotacion>('deportividad');
  protected readonly votante = signal('');
  /** Texto de cada campo de nota (candidato → lo escrito). */
  protected readonly notas = signal<Record<string, string>>({});
  protected readonly enviando = signal(false);
  protected readonly error = signal('');
  protected readonly guardadoOk = signal('');

  /** Todos menos el votante; en pintura, tampoco los excluidos del concurso. */
  protected readonly candidatos = computed(() => {
    const excluidos = new Set(this.tipo() === 'pintura' ? this.premios().pintura.excluidos : []);
    return this.jugadores().filter(j => j.id !== this.votante() && !excluidos.has(j.id));
  });
  protected readonly nombreVotante = computed(() => this.jugadores().find(j => j.id === this.votante())?.nombre ?? '');

  protected nombre(j: JugadorPremio): string {
    return j.baja ? `${j.nombre} (baja)` : j.nombre;
  }

  protected yaVoto(id: string): boolean {
    return id in this.premios().votos[this.tipo()];
  }

  protected elegirTipo(t: TipoVotacion): void {
    this.tipo.set(t);
    this.cargar();
  }

  protected elegirVotante(id: string): void {
    this.votante.set(id);
    this.cargar();
  }

  protected poner(candidato: string, texto: string): void {
    this.notas.update(n => ({ ...n, [candidato]: texto }));
  }

  /** Vuelve a mostrar las notas guardadas de ese votante en esa pestaña. */
  #cargar(): Record<string, number> {
    return this.premios().votos[this.tipo()][this.votante()] ?? {};
  }

  private cargar(): void {
    this.error.set('');
    this.guardadoOk.set('');
    this.notas.set(Object.fromEntries(Object.entries(this.#cargar()).map(([id, n]) => [id, String(n)])));
  }

  protected guardar(): void {
    if (this.enviando() || !this.votante()) return;
    this.error.set('');
    this.guardadoOk.set('');
    const enviar: Record<string, number | null> = {};
    for (const c of this.candidatos()) {
      const texto = (this.notas()[c.id] ?? '').trim();
      if (texto === '') { enviar[c.id] = null; continue; }
      const n = Number(texto);
      if (!Number.isFinite(n) || n < 0 || n > 10) { this.error.set('Las notas deben estar entre 0 y 10.'); return; }
      enviar[c.id] = n;
    }
    // Las notas a quien ya no es candidato (p. ej. excluido después de votarle) se conservan tal cual.
    for (const [id, n] of Object.entries(this.#cargar())) if (!(id in enviar)) enviar[id] = n;

    this.enviando.set(true);
    this.#api.guardarVotos(this.tipo(), this.votante(), enviar).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) {
        this.guardadoOk.set(`Votos de ${this.nombreVotante()} guardados.`);
        this.guardado.emit();
      } else {
        this.error.set(r.error);
      }
    });
  }
}
