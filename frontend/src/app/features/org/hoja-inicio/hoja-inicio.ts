import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { RondasApi } from '../../../core/api/rondas-api';
import { JugadorOrg } from '../../../core/models/jugador-org';
import { Preferencias } from '../../../core/models/preferencias';
import { Ronda } from '../../../core/models/ronda';

interface Datos { prefs: Preferencias; jugadores: JugadorOrg[]; rondas: Ronda[] }

/** `2027-03-06` → `06/03/2027` (sin pasar por `Date`: evita desfases de zona horaria). */
const fechaEs = (iso: string): string => iso.split('-').reverse().join('/');

/**
 * Hoja informativa A4 vertical para repartir a los jugadores: participantes, emparejamientos de la ronda 1, puntuación y
 * condiciones. Compone tres servicios ya existentes (preferencias, jugadores y rondas): no tiene API propia. Lo que no se
 * imprime (botón, avisos) lleva la clase `noprint`. Sin misiones (sin datos ni licencia aclarada) ni texto de desempate
 * (regla sin cerrar, `docs/arquitectura.md` §9 #14).
 */
@Component({
  selector: 'app-hoja-inicio',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './hoja-inicio.scss',
  template: `
    <h1 class="noprint">Hoja de inicio</h1>

    <div class="barra noprint">
      <button mat-flat-button type="button" [disabled]="!datos()" (click)="imprimir()">Imprimir (A4 vertical)</button>
      <span class="mut">Hoja informativa para los jugadores en una sola página: participantes, emparejamientos de la 1.ª ronda y puntuación.</span>
    </div>

    @if (errorCarga()) {
      <p class="error noprint" role="alert">No se pudo cargar la hoja. Recarga la página e inténtalo de nuevo.</p>
    }

    @if (datos(); as d) {
      @if (!d.prefs.nombre) {
        <p class="aviso info noprint">Falta el nombre del torneo: la hoja saldrá con «Torneo». Escríbelo en Preferencias.</p>
      }
      @if (!ronda1()) {
        <p class="aviso info noprint">Todavía no has sorteado la ronda 1: la hoja saldrá sin emparejamientos.</p>
      }
      <p class="aviso info noprint">Las misiones aún no están disponibles: la hoja se imprime sin ellas.</p>

      <article class="hoja" aria-label="Hoja de inicio del torneo">
        <header>
          <img src="logo-ludus.png" alt="" width="64" height="64" />
          <div class="titulo">
            <p class="kicker">HOJA DE INICIO</p>
            <h2>{{ d.prefs.nombre || 'Torneo' }}</h2>
            @if (d.prefs.hoja.lema) { <p class="lema">{{ d.prefs.hoja.lema }}</p> }
          </div>
          <div class="datos">
            @if (d.prefs.hoja.organizador) { <b>{{ d.prefs.hoja.organizador }}</b> }
            @if (fechaLugar(); as f) { <span>{{ f }}</span> }
          </div>
        </header>

        <div class="resumen">
          <span class="chip">{{ participantes().length }} {{ participantes().length === 1 ? 'jugador' : 'jugadores' }}</span>
          <span class="chip aliados">{{ cuantos('Aliados') }} Aliados</span>
          <span class="chip eje">{{ cuantos('Eje') }} Eje</span>
        </div>

        <section class="participantes">
          <h3>Participantes</h3>
          @if (participantes().length) {
            <ul>
              @for (p of participantes(); track p.id) {
                <li>
                  <i class="marca" [class.aliados]="p.bando === 'Aliados'" [class.eje]="p.bando === 'Eje'" aria-hidden="true"></i>
                  <b>{{ p.nombre }}</b>
                  <span>{{ detalle(p) }}</span>
                </li>
              }
            </ul>
          } @else {
            <p class="nada">Sin jugadores.</p>
          }
        </section>

        <section class="emparejamientos">
          <h3>Emparejamientos · Ronda 1</h3>
          @if (ronda1(); as r) {
            <ul>
              @for (m of r.mesas; track m.mesa) {
                <li>
                  <em>{{ m.mesa }}</em>
                  <span class="lado">
                    <i class="marca" [class.aliados]="bandoDe(m.a.id) === 'Aliados'" [class.eje]="bandoDe(m.a.id) === 'Eje'" aria-hidden="true"></i>
                    <b>{{ m.a.nombre }}</b>@if (bandoDe(m.a.id); as b) { <span class="visually-hidden"> ({{ b }})</span> }
                  </span>
                  <span class="vs">vs</span>
                  <span class="lado">
                    @if (m.b; as rival) {
                      <i class="marca" [class.aliados]="bandoDe(rival.id) === 'Aliados'" [class.eje]="bandoDe(rival.id) === 'Eje'" aria-hidden="true"></i>
                      <b>{{ rival.nombre }}</b>@if (bandoDe(rival.id); as b) { <span class="visually-hidden"> ({{ b }})</span> }
                    } @else {
                      <b>Descansa</b>
                    }
                  </span>
                </li>
              }
            </ul>
          } @else {
            <p class="nada">Pendiente de sorteo.</p>
          }
        </section>

        <footer>
          <div class="puntos">
            <h3>Clasificación</h3>
            <div class="chips">
              <span class="chip">Victoria {{ d.prefs.puntos.victoria }}</span>
              <span class="chip">Empate {{ d.prefs.puntos.empate }}</span>
              <span class="chip">Derrota {{ d.prefs.puntos.derrota }}</span>
              <span class="chip">Secundario +{{ d.prefs.puntos.secundario }}</span>
              <span class="chip">Descanso {{ d.prefs.puntos.descanso }}</span>
            </div>
          </div>
          <div class="condiciones">
            <h3>Condiciones del torneo</h3>
            <div class="chips">
              @for (c of d.prefs.hoja.condiciones; track $index) { <span class="chip g">{{ c }}</span> } @empty { <span class="nada">Sin condiciones definidas.</span> }
            </div>
          </div>
        </footer>
      </article>
    }
  `,
})
export class HojaInicioPagina implements OnInit {
  readonly #prefs = inject(PreferenciasApi);
  readonly #jugadores = inject(JugadoresApi);
  readonly #rondas = inject(RondasApi);

  protected readonly datos = signal<Datos | null>(null);
  protected readonly errorCarga = signal(false);

  protected readonly ronda1 = computed(() => this.datos()?.rondas[0] ?? null);

  /** Con ronda 1, quienes aparecen en ella (coherente con las mesas); sin ella, los jugadores activos. */
  protected readonly participantes = computed((): JugadorOrg[] => {
    const d = this.datos();
    if (!d) return [];
    const r1 = d.rondas[0];
    if (!r1) return d.jugadores.filter(j => !j.baja);
    const ids = new Set(r1.mesas.flatMap(m => (m.b ? [m.a.id, m.b.id] : [m.a.id])));
    return d.jugadores.filter(j => ids.has(j.id));
  });

  /** «Fecha y lugar» de la hoja; si está vacía, la fecha del torneo. */
  protected readonly fechaLugar = computed(() => {
    const p = this.datos()?.prefs;
    return p ? p.hoja.fechaLugar || (p.fecha ? fechaEs(p.fecha) : '') : '';
  });

  ngOnInit(): void {
    forkJoin({ prefs: this.#prefs.cargar(), jugadores: this.#jugadores.listar(), rondas: this.#rondas.listar() }).subscribe({
      next: d => this.datos.set(d),
      // Con datos a medias la hoja saldría equivocada: mejor ninguna.
      error: () => this.errorCarga.set(true),
    });
  }

  protected cuantos(bando: 'Aliados' | 'Eje'): number {
    return this.participantes().filter(p => p.bando === bando).length;
  }

  protected bandoDe(id: string): string {
    return this.datos()?.jugadores.find(j => j.id === id)?.bando ?? '';
  }

  /** «Club · Ejército (Bando)», omitiendo lo que falte. */
  protected detalle(p: JugadorOrg): string {
    const ejercito = p.ejercito ? (p.bando ? `${p.ejercito} (${p.bando})` : p.ejercito) : '';
    return [p.club, ejercito].filter(Boolean).join(' · ');
  }

  protected imprimir(): void {
    window.print();
  }
}
