/** Iconos propios del menú (dibujados para este proyecto, sin licencias de terceros). Rejilla de 24×24. */
export const ICONOS = {
  clasificacion: 'M3 12h5v9H3zM9.5 3h5v18h-5zM16 8h5v13h-5z',
  cartel: 'M5 3h14v18H5zM8 6h8v7H8zM8 15h8v2H8z',
  escenarios: 'M6 3h2v18H6zM9 4h10l-2.5 4L19 12H9z',
  ayuda: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM11 16.5h2v2h-2zM12 5.5a3.5 3.5 0 0 0-3.5 3.5h2a1.5 1.5 0 1 1 2.2 1.3c-1.2.7-1.7 1.4-1.7 2.7v.5h2v-.4c0-.7.3-1 1.1-1.5A3.5 3.5 0 0 0 12 5.5z',
  ronda: 'M3 5h3v3H3zM8 5h13v3H8zM3 10.5h3v3H3zM8 10.5h13v3H8zM3 16h3v3H3zM8 16h13v3H8z',
  organizador: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3h-2.5V8a1.5 1.5 0 0 0-3 0v3z',
  jugadores: 'M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 20c0-3.9 3.1-7 7-7s7 3.1 7 7z',
  estadisticas: 'M3 3h2v16h16v2H3zM7 14l4-4 3 3 5-6 1.4 1.4-6.4 7.6-3-3-2.6 2.6z',
  hoja: 'M6 2h9l5 5v15H6zM8 12h8v1.5H8zM8 15.5h8V17H8z',
  final: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM10.5 16.5l-4-4 1.4-1.4 2.6 2.6 5.6-5.6 1.4 1.4z',
  diplomas: 'M3 4h18v12H3zM6 7h12v2H6zM6 11h8v2H6zM15 16h4l-1 5-1-1-1 1z',
  premios: 'M7 3h10v2h3v3c0 2.2-1.8 4-4 4h-.3A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.3 12H8C5.800 12 4 10.200 4 8V5h3zM6 7v1c0 1.100.9 2 2 2V7zM18 7h-2v3c1.100 0 2-.9 2-2z',
  historico: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM11 6h2v5.6l3.5 2-1 1.7-4.5-2.6z',
  preferencias: 'M4 6h9v2H4zM17 6h3v2h-3zM13 4h2v6h-2zM4 11h3v2H4zM11 11h9v2h-9zM7 9h2v6H7zM4 16h11v2H4zM19 16h1v2h-1zM15 14h2v6h-2z',
} as const;

export type NombreIcono = keyof typeof ICONOS;
