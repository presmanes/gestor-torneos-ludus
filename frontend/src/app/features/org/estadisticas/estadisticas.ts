import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { forkJoin } from 'rxjs';
import { EstadisticasApi } from '../../../core/api/estadisticas-api';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { Estadisticas, MetricaLista } from '../../../core/models/estadisticas';
import { Preferencias } from '../../../core/models/preferencias';

interface Datos { est: Estadisticas; prefs: Preferencias }

/** `2027-03-06` → `06/03/2027` (sin pasar por `Date`: evita desfases de zona horaria). */
const fechaEs = (iso: string): string => iso.split('-').reverse().join('/');
const coma = (n: number): string => n.toFixed(1).replace('.', ',');

const MAX_EJERCITOS = 8;
const RADIO = 36;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;
/** Hueco de 2 unidades entre los dos arcos del donut, como pide la guía de marcas (separación con el fondo). */
const HUECO = 2;

/** Geometría de un mini histograma (viewBox 150 × 56), calculada una vez. */
const HIST = { ancho: 150, alto: 56, margen: 6, pie: 13, cabeza: 11 } as const;

interface Barra { x: number; y: number; ancho: number; alto: number; valor: number; n: number; xTexto: number }
interface Histo { clave: string; etiqueta: string; media: string; vacio: boolean; descripcion: string; barras: Barra[] }
interface Fuerza { etiqueta: string; alia: string; eje: string; pAlia: number; pEje: number }
interface Arco { clase: string; trazo: string; desplazamiento: number }

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

const histo = (m: MetricaLista): Histo => {
  const { ancho, alto, margen, pie, cabeza } = HIST;
  const n = m.histograma.length;
  const maximo = Math.max(1, ...m.histograma.map(([, c]) => c));
  const paso = n ? (ancho - margen * 2) / n : 0;
  const bw = Math.min(22, paso - 4);
  return {
    clave: m.clave, etiqueta: m.etiqueta, media: coma(m.media), vacio: !n,
    descripcion: `${m.etiqueta}: ${m.histograma.map(([v, c]) => `${v} (${plural(c, 'jugador', 'jugadores')})`).join(', ')}`,
    barras: m.histograma.map(([valor, c], i): Barra => {
      const h = ((alto - pie - cabeza) * c) / maximo;
      const x = margen + i * paso + (paso - bw) / 2;
      return { x, y: alto - pie - h, ancho: bw, alto: h, valor, n: c, xTexto: x + bw / 2 };
    }),
  };
};

const arcos = (aliados: number, eje: number): Arco[] => {
  const total = aliados + eje;
  if (!total) return [];
  if (!aliados || !eje) return [{ clase: aliados ? 'alia' : 'eje', trazo: `${CIRCUNFERENCIA} 0`, desplazamiento: 0 }];
  const la = (CIRCUNFERENCIA * aliados) / total;
  const le = CIRCUNFERENCIA - la;
  return [
    { clase: 'alia', trazo: `${la - HUECO} ${CIRCUNFERENCIA - la + HUECO}`, desplazamiento: 0 },
    { clase: 'eje', trazo: `${le - HUECO} ${CIRCUNFERENCIA - le + HUECO}`, desplazamiento: -la },
  ];
};

/**
 * Estadísticas de inicio («informe de inteligencia»): hoja A4 horizontal con los datos de las listas de ejército. El cálculo
 * lo hace el servidor (`listStats` del motor); aquí solo se maqueta, con gráficos SVG propios y el encabezado y las condiciones
 * de Preferencias. Lo que no se imprime (botón, avisos) lleva la clase `noprint`. Sin banderas (licencias sin aclarar).
 * Cada fila de «Fuerzas por bando» tiene su propia escala (las métricas no comparten unidad) y así se dice en la hoja.
 */
@Component({
  selector: 'app-estadisticas',
  imports: [MatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './estadisticas.scss',
  template: `
    <h1 class="noprint">Estadísticas de inicio</h1>

    <div class="barra noprint">
      <button mat-flat-button type="button" [disabled]="!datos()" (click)="imprimir()">Imprimir (A4 horizontal)</button>
      <span class="mut">Informe de las listas de ejército para el inicio del torneo. Se calcula con los datos importados de cada jugador; el encabezado y las condiciones se escriben en Preferencias.</span>
    </div>

    @if (errorCarga()) {
      <p class="error noprint" role="alert">No se pudo cargar el informe. Recarga la página e inténtalo de nuevo.</p>
    }

    @if (datos(); as d) {
      @if (!d.prefs.nombre) {
        <p class="aviso info noprint">Falta el nombre del torneo: el informe saldrá con «Torneo». Escríbelo en Preferencias.</p>
      }
      @if (!d.est.jugadores) {
        <p class="aviso info noprint">Todavía no hay jugadores inscritos: el informe saldrá vacío.</p>
      } @else if (!hayListas()) {
        <p class="aviso info noprint">Ningún jugador tiene datos de lista: impórtalos con el CSV de inscripción (columnas de dados, pelotones, blindados…) para completar el informe.</p>
      }
      @if (!d.prefs.hoja.condiciones.length) {
        <p class="aviso info noprint">Añade las condiciones del torneo en Preferencias: saldrán al pie del informe.</p>
      }

      <article class="hoja" aria-label="Informe de inteligencia del torneo">
        <header>
          <img src="logo-ludus.png" alt="" width="64" height="64" />
          <div class="titulo">
            <p class="kicker">INFORME DE INTELIGENCIA</p>
            <h2>{{ d.prefs.nombre || 'Torneo' }}</h2>
            @if (d.prefs.hoja.lema) { <p class="lema">{{ d.prefs.hoja.lema }}</p> }
          </div>
          <div class="datos">
            @if (d.prefs.hoja.organizador) { <b>{{ d.prefs.hoja.organizador }}</b> }
            @if (d.prefs.hoja.organizador && d.prefs.fecha) {&ngsp;}
            @if (d.prefs.fecha) { <span>{{ fecha() }}</span> }
          </div>
        </header>

        <ul class="kpis">
          @for (k of kpis(); track k.etiqueta) {
            <li [class]="k.clase"><b>{{ k.valor }}</b><span>{{ k.etiqueta }}</span></li>
          }
        </ul>

        <div class="cuerpo">
          <div class="col">
            <section>
              <h3>Bandos</h3>
              <div class="bandos">
                <svg class="donut" viewBox="0 0 100 100" role="img" [attr.aria-label]="'Bandos: ' + d.est.bandos.Aliados + ' Aliados y ' + d.est.bandos.Eje + ' Eje'">
                  <circle cx="50" cy="50" [attr.r]="radio" class="fondo" />
                  @for (a of arcos(); track a.clase) {
                    <circle cx="50" cy="50" [attr.r]="radio" [class]="'arco ' + a.clase" [attr.stroke-dasharray]="a.trazo" [attr.stroke-dashoffset]="a.desplazamiento" transform="rotate(-90 50 50)" />
                  }
                  <text x="50" y="55" text-anchor="middle" class="centro">{{ d.est.bandos.Aliados + d.est.bandos.Eje }}</text>
                </svg>
                <ul class="leyenda">
                  <li><i class="muestra alia" aria-hidden="true"></i>Aliados <b>{{ d.est.bandos.Aliados }}</b></li>
                  <li><i class="muestra eje" aria-hidden="true"></i>Eje <b>{{ d.est.bandos.Eje }}</b></li>
                </ul>
              </div>
              @if (d.est.bandos['Sin ejército']) {
                <p class="sin-ejercito">{{ d.est.bandos['Sin ejército'] }} sin ejército elegido</p>
              }
            </section>
            <section>
              <h3>Ejércitos</h3>
              @if (ejercitos().length) {
                <ol class="ejercitos">
                  @for (e of ejercitos(); track e.nombre) {
                    <li>
                      <span class="nombre">{{ e.nombre }}</span>
                      <span class="barra-e"><i [class]="e.bando === 'Eje' ? 'b-eje' : 'b-alia'" [style.width.%]="e.ancho"></i></span>
                      <b>{{ e.n }}</b>
                    </li>
                  }
                </ol>
                @if (masEjercitos()) { <p class="mas-ejercitos">{{ masEjercitos() }}</p> }
              } @else {
                <p class="ejercitos-vacio nada">Sin ejércitos elegidos.</p>
              }
            </section>
          </div>

          <section class="col">
            <h3>Fuerzas por bando</h3>
            <p class="leyenda-tug"><span><i class="muestra alia" aria-hidden="true"></i>◀ Aliados</span><span>Eje ▶<i class="muestra eje" aria-hidden="true"></i></span></p>
            <ul class="fuerzas">
              @for (f of fuerzas(); track f.etiqueta) {
                <li>
                  <span class="etq">{{ f.etiqueta }}</span>
                  <b class="alia">{{ f.alia }}</b>
                  <span class="tug"><i class="mitad izq"><i class="b-alia" [style.width.%]="f.pAlia"></i></i><i class="mitad der"><i class="b-eje" [style.width.%]="f.pEje"></i></i></span>
                  <b class="eje">{{ f.eje }}</b>
                </li>
              }
            </ul>
            <p class="nota-escala">Cada métrica tiene su propia escala: compara los dos bandos dentro de la misma fila.</p>
          </section>

          <section class="col">
            <h3>Distribución de las listas</h3>
            <div class="histos">
              @for (h of histos(); track h.clave) {
                <div class="histo">
                  <h4>{{ h.etiqueta }}</h4>
                  @if (h.vacio) {
                    <p class="sin-datos">sin datos</p>
                  } @else {
                    <em>media {{ h.media }}</em>
                    <svg viewBox="0 0 150 56" role="img" [attr.aria-label]="h.descripcion">
                      <line x1="6" y1="43" x2="144" y2="43" class="eje-x" />
                      @for (b of h.barras; track b.valor) {
                        <rect class="barra" [attr.x]="b.x" [attr.y]="b.y" [attr.width]="b.ancho" [attr.height]="b.alto" rx="1.5" />
                        <text [attr.x]="b.xTexto" [attr.y]="b.y - 2" text-anchor="middle" class="num">{{ b.n }}</text>
                        <text [attr.x]="b.xTexto" y="53" text-anchor="middle" class="val">{{ b.valor }}</text>
                      }
                    </svg>
                  }
                </div>
              }
            </div>
          </section>
        </div>

        @if (d.prefs.hoja.condiciones.length) {
          <footer>
            <ul class="chips">
              @for (c of d.prefs.hoja.condiciones; track $index) { <li class="chip">{{ c }}</li> }
            </ul>
          </footer>
        }
      </article>
    }
  `,
})
export class EstadisticasPagina implements OnInit {
  readonly #api = inject(EstadisticasApi);
  readonly #prefs = inject(PreferenciasApi);

  protected readonly radio = RADIO;
  protected readonly datos = signal<Datos | null>(null);
  protected readonly errorCarga = signal(false);

  protected readonly fecha = computed(() => fechaEs(this.datos()?.prefs.fecha ?? ''));
  protected readonly hayListas = computed(() => (this.datos()?.est.metricas ?? []).some(m => m.n > 0));

  /** Cifras clave; los totales de las listas salen como «—» (no 0) cuando nadie ha dado el dato. */
  protected readonly kpis = computed(() => {
    const e = this.datos()?.est;
    if (!e) return [];
    const total = (clave: string): string => {
      const m = e.metricas.find(x => x.clave === clave);
      return m && m.n ? String(m.total) : '—';
    };
    return [
      { valor: String(e.jugadores), etiqueta: 'Jugadores', clase: '' },
      { valor: String(e.bandos.Aliados), etiqueta: 'Aliados', clase: 'alia' },
      { valor: String(e.bandos.Eje), etiqueta: 'Eje', clase: 'eje' },
      { valor: total('dados'), etiqueta: 'Dados de órdenes', clase: '' },
      { valor: total('pel'), etiqueta: 'Pelotones', clase: '' },
      { valor: total('bln'), etiqueta: 'Blindados', clase: '' },
    ];
  });

  protected readonly arcos = computed(() => {
    const b = this.datos()?.est.bandos;
    return b ? arcos(b.Aliados, b.Eje) : [];
  });

  protected readonly ejercitos = computed(() => {
    const todos = this.datos()?.est.ejercitos ?? [];
    const maximo = Math.max(1, ...todos.map(e => e.n));
    return todos.slice(0, MAX_EJERCITOS).map(e => ({ ...e, ancho: (100 * e.n) / maximo }));
  });
  protected readonly masEjercitos = computed(() => {
    const resto = (this.datos()?.est.ejercitos.length ?? 0) - MAX_EJERCITOS;
    return resto > 0 ? `+${resto} ${resto === 1 ? 'ejército más' : 'ejércitos más'}` : '';
  });

  protected readonly fuerzas = computed((): Fuerza[] =>
    (this.datos()?.est.metricas ?? []).map(m => {
      const maximo = Math.max(1, m.aliados, m.eje);
      const sin = !m.n;
      return {
        etiqueta: m.etiqueta, alia: sin ? '—' : String(m.aliados), eje: sin ? '—' : String(m.eje),
        pAlia: (100 * m.aliados) / maximo, pEje: (100 * m.eje) / maximo,
      };
    }));

  protected readonly histos = computed((): Histo[] => (this.datos()?.est.metricas ?? []).map(histo));

  ngOnInit(): void {
    // Con datos a medias saldría un informe sin encabezado o sin cifras: mejor ninguno.
    forkJoin({ est: this.#api.cargar(), prefs: this.#prefs.cargar() }).subscribe({
      next: d => this.datos.set(d),
      error: () => this.errorCarga.set(true),
    });
  }

  protected imprimir(): void {
    window.print();
  }
}
