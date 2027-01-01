import { Injectable, signal } from '@angular/core';

/** Lo que tarda un aviso en desaparecer solo (se pausa mientras se lee). */
export const DURACION_MS = 8000;
/** El mismo texto no se repite dentro de esta ventana (varias peticiones que fallan a la vez). */
export const ANTIRREBOTE_MS = 3000;

export interface Aviso {
  readonly id: number;
  readonly texto: string;
}

/** Avisos de error globales: se pintan en `AvisosLista`. Solo texto; nunca detalles técnicos. */
@Injectable({ providedIn: 'root' })
export class Avisos {
  readonly #lista = signal<readonly Aviso[]>([]);
  readonly lista = this.#lista.asReadonly();

  #siguiente = 1;
  readonly #temporizadores = new Map<number, ReturnType<typeof setTimeout>>();
  readonly #ultimoPorTexto = new Map<string, number>();

  error(texto: string): void {
    const ahora = Date.now();
    const previo = this.#ultimoPorTexto.get(texto);
    if (previo !== undefined && ahora - previo < ANTIRREBOTE_MS) return;
    this.#ultimoPorTexto.set(texto, ahora);
    const id = this.#siguiente++;
    this.#lista.update(l => [...l, { id, texto }]);
    this.#programar(id);
  }

  cerrar(id: number): void {
    this.#parar(id);
    this.#lista.update(l => l.filter(a => a.id !== id));
  }

  /** Detiene la cuenta atrás (foco o ratón encima). */
  pausar(id: number): void {
    this.#parar(id);
  }

  /** Reinicia la cuenta atrás con la duración completa. */
  reanudar(id: number): void {
    if (!this.#lista().some(a => a.id === id)) return;
    this.#parar(id);
    this.#programar(id);
  }

  #programar(id: number): void {
    this.#temporizadores.set(id, setTimeout(() => this.cerrar(id), DURACION_MS));
  }

  #parar(id: number): void {
    const t = this.#temporizadores.get(id);
    if (t !== undefined) clearTimeout(t);
    this.#temporizadores.delete(id);
  }
}
