import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { ResultadoSorteo, RondasApi } from '../../../core/api/rondas-api';
import { JugadorOrg } from '../../../core/models/jugador-org';
import { Fijado, MAX_FIJADOS, MAX_RONDAS, MesaRonda, Ronda } from '../../../core/models/ronda';
import { ConfirmarDialogo, DatosConfirmacion } from './confirmar-dialogo';
import { MesaFila } from './mesa-fila';

const DESCANSA = 'descansa';

@Component({
  selector: 'app-rondas',
  imports: [ReactiveFormsModule, MatButton, MesaFila],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './rondas.scss',
  template: `
    <h1>Rondas</h1>

    @if (errorCarga()) {
      <p class="error" role="alert">No se pudieron cargar las rondas. Recarga la página e inténtalo de nuevo.</p>
    }
    @if (error(); as e) {
      <p class="error" role="alert">{{ e }}</p>
    }
    @if (avisos().length) {
      <div class="avisos info" role="status">
        <h2>Avisos del último sorteo</h2>
        <ul>
          @for (a of avisos(); track $index) {
            <li>{{ a }}</li>
          }
        </ul>
      </div>
    }

    @if (cargada() && !rondas().length) {
      <p class="mut">Todavía no hay rondas.</p>
    }

    @for (r of rondas(); track r.numero; let ultima = $last) {
      <section class="ronda" [attr.aria-labelledby]="'ronda-' + r.numero">
        <details class="bloque" [open]="ultima">
          <summary>
            <h2 [id]="'ronda-' + r.numero">Ronda {{ r.numero }}</h2>
            <span class="resumen">{{ resumen(r) }}</span>
          </summary>
          @if (ultima) {
            <div class="cabecera-ronda">
              <div class="acciones">
                <button mat-stroked-button type="button" [disabled]="enviando() || tieneResultados(r)" (click)="resortear()">Volver a sortear</button>
                <button mat-stroked-button type="button" aria-haspopup="dialog" [disabled]="enviando() || tieneResultados(r)" (click)="pedirBorrado(r)">Borrar ronda</button>
              </div>
            </div>
          }
          @if (ultima && tieneResultados(r)) {
            <p class="mut nota-ronda info">Esta ronda ya tiene resultados: no se puede volver a sortear ni borrar.</p>
          }
          <ol class="mesas" [attr.aria-label]="'Emparejamientos de la ronda ' + r.numero">
            @for (m of r.mesas; track m.mesa) {
              <li app-mesa-fila [ronda]="r.numero" [mesa]="m" (mesaGuardada)="reemplazarMesa(r.numero, $event)"></li>
            }
          </ol>
        </details>
      </section>
    }

    <section class="sorteo-panel">
      <h2 class="sorteo">{{ titulo() }}</h2>
      <p class="mut">
        {{ rondas().length ? 'Sistema suizo: por clasificación, sin repetir rival.' : 'Aleatorio, sin enfrentar jugadores del mismo club (salvo clubes exentos).' }}
        Se puede cambiar en Preferencias.
      </p>

      <h3>Emparejamientos fijados (opcional)</h3>
      <div class="fila-fijar">
        <label>Jugador
          <select name="fijarA" [formControl]="fijarA">
            <option value="">Elige…</option>
            @for (j of activos(); track j.id) {
              <option [value]="j.id">{{ j.nombre }}</option>
            }
          </select>
        </label>
        <label>contra
          <select name="fijarB" [formControl]="fijarB">
            <option value="">Elige…</option>
            @for (j of activos(); track j.id) {
              <option [value]="j.id">{{ j.nombre }}</option>
            }
            <option value="descansa">Descansa (BYE)</option>
          </select>
        </label>
        <button mat-stroked-button type="button" (click)="fijar()">Fijar</button>
      </div>
      @if (fijados().length) {
        <ul class="fijados">
          @for (f of fijados(); track f[0]) {
            <li>
              {{ nombreDe(f[0]) }} vs {{ f[1] ? nombreDe(f[1]) : 'Descansa (BYE)' }}
              <button type="button" [attr.aria-label]="'Quitar el emparejamiento fijado de ' + nombreDe(f[0])" (click)="quitarFijado(f)">×</button>
            </li>
          }
        </ul>
      }

      <div class="acciones">
        <button mat-flat-button type="button" [disabled]="!puedeSortear()" (click)="sortear()">{{ titulo() }}</button>
        <span class="mut">{{ activos().length }} {{ activos().length === 1 ? 'jugador activo' : 'jugadores activos' }}</span>
      </div>
      @if (motivoBloqueo(); as m) {
        <p class="mut">{{ m }}</p>
      }
    </section>
  `,
})
export class RondasPagina implements OnInit {
  readonly #api = inject(RondasApi);
  readonly #jugadoresApi = inject(JugadoresApi);
  readonly #dialogo = inject(MatDialog);

  protected readonly rondas = signal<Ronda[]>([]);
  protected readonly jugadores = signal<JugadorOrg[]>([]);
  protected readonly fijados = signal<Fijado[]>([]);
  protected readonly avisos = signal<string[]>([]);
  protected readonly error = signal('');
  protected readonly cargada = signal(false);
  protected readonly errorCarga = signal(false);
  protected readonly enviando = signal(false);

  protected readonly fijarA = new FormControl('', { nonNullable: true });
  protected readonly fijarB = new FormControl('', { nonNullable: true });

  protected readonly activos = computed(() => this.jugadores().filter(j => !j.baja));
  protected readonly titulo = computed(() => (this.rondas().length ? `Generar ronda ${this.rondas().length + 1}` : 'Sortear ronda 1'));
  protected readonly motivoBloqueo = computed(() => {
    if (!this.cargada()) return '';
    if (this.activos().length < 2) return 'Hacen falta al menos 2 jugadores activos.';
    if (this.rondas().length >= MAX_RONDAS) return `Se ha alcanzado el máximo de ${MAX_RONDAS} rondas.`;
    return '';
  });
  // Sin cargar no se deja sortear: se mostraría un estado incompleto.
  protected readonly puedeSortear = computed(() => this.cargada() && !this.enviando() && !this.motivoBloqueo());

  ngOnInit(): void {
    forkJoin({ rondas: this.#api.listar(), jugadores: this.#jugadoresApi.listar() }).subscribe({
      next: ({ rondas, jugadores }) => { this.rondas.set(rondas); this.jugadores.set(jugadores); this.cargada.set(true); },
      error: () => this.errorCarga.set(true),
    });
  }

  protected nombreDe(id: string): string {
    return this.jugadores().find(j => j.id === id)?.nombre ?? id;
  }

  protected fijar(): void {
    const a = this.fijarA.value, b = this.fijarB.value;
    this.error.set('');
    if (!a || !b) return void this.error.set('Elige dos jugadores.');
    if (a === b) return void this.error.set('Elige dos jugadores distintos.');
    if (this.fijados().some(([x, y]) => x === a || y === a || x === b || y === b)) return void this.error.set('Alguno de ellos ya está en un emparejamiento fijado.');
    if (this.fijados().length >= MAX_FIJADOS) return void this.error.set(`Máximo ${MAX_FIJADOS} emparejamientos fijados.`);
    this.fijados.update(f => [...f, [a, b === DESCANSA ? null : b]]);
    this.fijarA.setValue('');
    this.fijarB.setValue('');
  }

  protected quitarFijado(f: Fijado): void {
    this.fijados.update(lista => lista.filter(x => x !== f));
  }

  protected sortear(confirmarSinResultados = false): void {
    this.iniciar();
    this.#api.sortear({ fijados: this.fijados(), confirmarSinResultados }).subscribe(r => {
      this.enviando.set(false);
      if (r.ok) { this.rondas.update(l => [...l, r.ronda]); this.avisos.set(r.avisos); this.fijados.set([]); }
      else if (r.requiereConfirmacion) this.confirmar({ titulo: 'Ronda anterior sin resultados', mensaje: `La ronda ${this.rondas().length} tiene mesas sin resultado. ¿Sortear la siguiente igualmente?`, confirmar: 'Sortear igualmente' }, () => this.sortear(true));
      else this.error.set(r.error);
    });
  }

  protected resortear(): void {
    this.iniciar();
    this.#api.resortearUltima().subscribe((r: ResultadoSorteo) => {
      this.enviando.set(false);
      if (r.ok) { this.rondas.update(l => [...l.slice(0, -1), r.ronda]); this.avisos.set(r.avisos); }
      else this.error.set(r.error);
    });
  }

  /** «3 mesas · 1 de 2 con resultado»: las mesas con rival que ya tienen resultado. */
  protected resumen(r: Ronda): string {
    const conRival = r.mesas.filter(m => m.b).length;
    const hechas = r.mesas.filter(m => m.b && m.resultado !== '').length;
    return `${r.mesas.length} ${r.mesas.length === 1 ? 'mesa' : 'mesas'} · ${hechas} de ${conRival} con resultado`;
  }

  /** Una mesa con rival y resultado. Dados y secundario sin resultado no cuentan (igual que en el servidor). */
  protected tieneResultados(r: Ronda): boolean {
    return r.mesas.some(m => m.b && m.resultado !== '');
  }

  protected reemplazarMesa(numero: number, mesa: MesaRonda): void {
    this.rondas.update(l => l.map(r => (r.numero === numero ? { ...r, mesas: r.mesas.map(m => (m.mesa === mesa.mesa ? mesa : m)) } : r)));
  }

  protected pedirBorrado(r: Ronda): void {
    this.confirmar({ titulo: 'Borrar ronda', mensaje: `¿Borrar la ronda ${r.numero}? Se perderá su sorteo.`, confirmar: 'Borrar' }, () => {
      this.iniciar();
      this.#api.borrarUltima().subscribe(res => {
        this.enviando.set(false);
        if (res.ok) this.rondas.update(l => l.slice(0, -1));
        else this.error.set(res.error);
      });
    });
  }

  private iniciar(): void {
    this.enviando.set(true);
    this.error.set('');
    this.avisos.set([]);
  }

  private confirmar(datos: DatosConfirmacion, alConfirmar: () => void): void {
    this.#dialogo.open<ConfirmarDialogo, DatosConfirmacion, boolean | undefined>(ConfirmarDialogo, {
      data: datos, role: 'alertdialog', ariaDescribedBy: 'confirmar-mensaje',
    }).beforeClosed().subscribe(ok => { if (ok) alConfirmar(); });
  }
}
