// Barajado. Port de shuffled y drawRaffle (L2639 y L2328 del prototipo 9).

/** Fisher-Yates sobre una copia: no muta la entrada. */
export function shuffled<T>(a: readonly T[], rng: () => number = Math.random): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j] as T, r[i] as T];
  }
  return r;
}

/** Orden aleatorio de elección de premios. */
export function drawRaffle(ids: readonly string[], rng: () => number = Math.random): string[] {
  return shuffled(ids, rng);
}
