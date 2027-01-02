import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { HistoricoApi } from '../../../core/api/historico-api';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremioFinal, PuestoPodio, ResultadoFinal } from '../../../core/models/final';
import { Premios } from '../../../core/models/premios';
import { ConfigPremiosForm, JugadorPremio } from './config-premios';
import { Votaciones } from './votaciones';
import { SorteoPremios } from './sorteo-premios';
import { Sorteo } from '../../../core/models/sorteo';
import { Preferencias } from '../../../core/models/preferencias';

interface Datos { final: ResultadoFinal; prefs: Preferencias; config: Premios; sorteo: Sorteo }

/** `2027-03-06` → `06/03/2027` (sin pasar por `Date`: evita desfases de zona horaria). */
const fechaEs = (iso: string): string => iso.split('-').reverse().join('/');

/** Número con coma decimal y como mucho un decimal («8,5»). */
const numeroEs = (n: number): string => String(Math.round(n * 10) / 10).replace('.', ',');

/**
 * Hoja de resultados finales (A4 vertical): podio, premios activos, duelo de bandos y clasificación. Compone la hoja final
 * del servidor con las preferencias (nombre, fecha, organizador); las reglas de los premios viven en el servidor. Lo que no
 * se imprime (botones, avisos) lleva la clase `noprint`. Sin banderas ni diplomas (licencias sin aclarar).
 */
@Component({
  selector: 'app-final',
  imports: [MatButton, RouterLink, ConfigPremiosForm, Votaciones, SorteoPremios],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './final.scss',
  template: `
    <h1 class="noprint">Final</h1>

    <div class="barra noprint">
      <button mat-flat-button type="button" [disabled]="!datos()" (click)="imprimir()">Imprimir (A4 vertical)</button>
      <button mat-stroked-button type="button" [disabled]="!puedeGuardar()" (click)="guardar()">Guardar en el histórico</button>
      <span class="mut">Resultados del torneo activo. «Guardar en el histórico» crea el registro o actualiza el que ya tenga este torneo.</span>
    </div>

    @if (errorCarga()) {
      <p class="error noprint" role="alert">No se pudo cargar la hoja final. Recarga la página e inténtalo de nuevo.</p>
    }
    @if (errorGuardar()) {
      <p class="error noprint" role="alert">{{ errorGuardar() }}</p>
    }
    @if (guardado()) {
      <p class="aviso info noprint guardado">{{ guardado() }} <a routerLink="/org/historico">Ver el histórico</a></p>
    }

    @if (datos(); as d) {
      @if (!d.final.podio.length) {
        <p class="aviso info noprint">Todavía no hay resultados: anota los de las mesas en Rondas y el podio y los premios saldrán aquí.</p>
      }

      <article class="hoja" aria-label="Hoja de resultados finales">
        <header>
          <img src="logo-ludus.png" alt="" width="64" height="64" />
          <div class="titulo">
            <p class="kicker">RESULTADOS FINALES</p>
            <h2>{{ d.prefs.nombre || 'Torneo' }}</h2>
          </div>
          <div class="datos">
            @if (d.prefs.hoja.organizador) { <b>{{ d.prefs.hoja.organizador }}</b> }
            @if (d.prefs.fecha) { <span>{{ fecha() }}</span> }
          </div>
        </header>

        <section class="podio-seccion">
          <h3>Podio</h3>
          @if (d.final.podio.length) {
            <ol class="podio">
              @for (p of d.final.podio; track p.jugadorId) {
                <li [class]="'puesto-' + p.posicion">
                  <span class="pos">{{ p.posicion }}</span>
                  <b>{{ p.nombre }}</b>
                  <span class="det">{{ detallePuesto(p) }}</span>
                  <span class="pts">{{ p.puntos }} pts</span>
                </li>
              }
            </ol>
          } @else {
            <p class="nada">Sin resultados todavía.</p>
          }
        </section>

        @if (d.final.premios.length) {
          <section class="premios-seccion">
            <h3>Premios</h3>
            <ul class="premios">
              @for (p of d.final.premios; track p.clave) {
                <li>
                  <span class="nombre-premio">{{ p.titulo }}</span>
                  <span class="ganadores">{{ ganadores(p) }}</span>
                  @if (dato(p); as x) { <span class="dato">{{ x }}</span> }
                </li>
              }
            </ul>
          </section>
        }

        @if (d.sorteo.orden.length) {
          <section class="sorteo-seccion">
            <h3>Orden de elección de premios</h3>
            <ol class="orden-premios">
              @for (s of d.sorteo.orden; track s.id) {
                <li [class.baja]="s.baja"><span class="pos">{{ s.posicion }}º</span>&ngsp;<b>{{ s.nombre }}</b>@if (s.baja) { <em> (baja)</em> }</li>
              }
            </ol>
          </section>
        }

        @if (d.final.duelo.total > 0) {
          <section class="duelo">
            <h3>Duelo de bandos</h3>
            <div class="chips">
              <span class="chip aliados">Aliados {{ d.final.duelo.aliados }}</span>
              <span class="chip eje">Eje {{ d.final.duelo.eje }}</span>
              <span class="chip g">Empates {{ d.final.duelo.empates }}</span>
              @if (d.final.duelo.espejo > 0) { <span class="chip g">Mismo bando {{ d.final.duelo.espejo }}</span> }
              <span class="mut">{{ d.final.duelo.total }} {{ d.final.duelo.total === 1 ? 'partida' : 'partidas' }} entre bandos distintos</span>
            </div>
          </section>
        }

        @if (d.final.clasificacion.length) {
          <section class="clasificacion-seccion">
            <h3>Clasificación final</h3>
            <ol class="clasif-final">
              @for (f of d.final.clasificacion; track f.jugador.id) {
                <li [class.baja]="f.baja">
                  <span class="pos">{{ f.posicion }}</span>
                  <span class="quien"><b>{{ f.jugador.nombre }}</b>@if (f.baja) { <em> (baja)</em> }<span class="det">{{ [f.jugador.club, f.jugador.ejercito].filter(x => x).join(' · ') }}</span></span>
                  <span class="pts">{{ f.puntos }} pts</span>
                  <span class="ved">{{ f.victorias }}-{{ f.empates }}-{{ f.derrotas }}</span>
                  <span class="dif">{{ f.dados.diferencia > 0 ? '+' : '' }}{{ f.dados.diferencia }}</span>
                </li>
              }
            </ol>
          </section>
        }
      </article>

      <app-config-premios class="noprint" [premios]="d.config" [jugadores]="jugadores()" (guardado)="recargar()" />
      <app-sorteo-premios class="noprint" [sorteo]="d.sorteo" (sorteado)="alSortear($event)" />
      <app-votaciones class="noprint" [premios]="d.config" [jugadores]="jugadores()" (guardado)="recargar()" />
    }
  `,
})
export class FinalPagina implements OnInit {
  readonly #premios = inject(PremiosApi);
  readonly #prefs = inject(PreferenciasApi);
  readonly #historico = inject(HistoricoApi);

  protected readonly datos = signal<Datos | null>(null);
  protected readonly errorCarga = signal(false);
  protected readonly errorGuardar = signal('');
  protected readonly guardado = signal('');
  protected readonly enviando = signal(false);

  protected readonly fecha = computed(() => fechaEs(this.datos()?.prefs.fecha ?? ''));
  /** Todos los jugadores del torneo (la clasificación incluye las bajas), para elegir ganadores y excluidos. */
  protected readonly jugadores = computed<JugadorPremio[]>(() =>
    (this.datos()?.final.clasificacion ?? []).map(f => ({ id: f.jugador.id, nombre: f.jugador.nombre, club: f.jugador.club, baja: f.baja })));
  /** Sin rondas no hay nada que archivar (el servidor también lo rechaza). */
  protected readonly puedeGuardar = computed(() => (this.datos()?.final.rondas ?? 0) > 0 && !this.enviando());

  ngOnInit(): void {
    forkJoin({ final: this.#premios.final(), prefs: this.#prefs.cargar(), config: this.#premios.obtener(), sorteo: this.#premios.sorteo() }).subscribe({
      next: d => this.datos.set(d),
      // Con datos a medias la hoja saldría equivocada: mejor ninguna.
      error: () => this.errorCarga.set(true),
    });
  }

  /** Tras guardar los premios: vuelve a pedir la hoja para que refleje los cambios. */
  protected recargar(): void {
    forkJoin({ final: this.#premios.final(), config: this.#premios.obtener() }).subscribe({
      next: r => this.datos.update(d => (d ? { ...d, ...r } : d)),
      error: () => this.errorCarga.set(true),
    });
  }

  /** Tras un sorteo: la hoja muestra el orden nuevo sin volver a pedirla (no depende de los premios). */
  protected alSortear(sorteo: Sorteo): void {
    this.datos.update(d => (d ? { ...d, sorteo } : d));
  }

  protected detallePuesto(p: PuestoPodio): string {
    return [p.ejercito, p.bando].filter(Boolean).join(' · ');
  }

  protected ganadores(p: PremioFinal): string {
    return p.ganadores.length ? p.ganadores.map(g => g.nombre).join(', ') : 'Sin ganador';
  }

  /** Cifra o media junto al premio; «elegido por el organizador» si no sale de los datos. Vacío si no hay ganador. */
  protected dato(p: PremioFinal): string {
    if (!p.ganadores.length) return '';
    if (p.manual) return 'elegido por el organizador';
    if (p.tipo === 'cifra' && p.valor !== undefined) return String(p.valor);
    if (p.tipo === 'votacion' && p.valor !== undefined) return `${numeroEs(p.valor)} de media · ${p.votos ?? 0} ${p.votos === 1 ? 'voto' : 'votos'}`;
    return '';
  }

  protected guardar(): void {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.errorGuardar.set('');
    this.guardado.set('');
    this.#historico.archivar().subscribe(r => {
      this.enviando.set(false);
      if (r.ok) this.guardado.set(r.valor.creado ? 'Guardado en el histórico.' : 'Registro del histórico actualizado.');
      else this.errorGuardar.set(r.error);
    });
  }

  protected imprimir(): void {
    window.print();
  }
}
