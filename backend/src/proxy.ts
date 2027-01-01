/**
 * Número de proxies de confianza delante de la API (variable `TRUST_PROXY`).
 * 0 (por defecto) = ninguno: se ignora `X-Forwarded-*`. Con 1 (p. ej. un balanceador que termina HTTPS) Express usa
 * `X-Forwarded-For` para la IP y `X-Forwarded-Proto` para saber que la conexión es HTTPS (cookie `Secure`).
 */
export function leerProxiesDeConfianza(valor: string | undefined): number {
  const texto = (valor ?? '').trim();
  if (texto === '') return 0;
  if (!/^\d+$/.test(texto)) throw new Error(`TRUST_PROXY debe ser un número entero de 0 o más (recibido «${texto}»).`);
  return Number(texto);
}
