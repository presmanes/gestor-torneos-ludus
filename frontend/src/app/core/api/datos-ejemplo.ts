// Torneo de ejemplo con datos INVENTADOS (nombres, clubes y resultados sintéticos). No usar datos reales.
// Reglas aplicadas: victoria 3, empate 1, derrota 0, descanso 3; coef = Σ N / posición de cada rival vencido (N = 9).
// Hay un jugador por ronda en descanso (9 jugadores). La ronda 3 está en curso: 2 mesas sin resultado.
import { TorneoPublico } from '../models/torneo-publico';

export const TORNEO_EJEMPLO: TorneoPublico = {
  torneo: { id: 'ejemplo-1', nombre: 'Torneo de ejemplo', fecha: '2026-01-17', totalRondas: 5, rondaActual: 3 },
  jugadores: [
    { id: 'j1', nombre: 'Aldo Pruebas', club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje' },
    { id: 'j2', nombre: 'Berta Ficticio', club: 'Club Beta', ejercito: 'USA', bando: 'Aliados' },
    { id: 'j3', nombre: 'Cosme Muestra', club: 'Club Alfa', ejercito: 'Gran Bretaña', bando: 'Aliados' },
    { id: 'j4', nombre: 'Dora Ejemplar', club: 'Club Gamma', ejercito: 'Japon', bando: 'Eje' },
    { id: 'j5', nombre: 'Elio Simulado', club: 'Club Beta', ejercito: 'URSS', bando: 'Aliados' },
    { id: 'j6', nombre: 'Fina Inventado', club: 'Club Gamma', ejercito: 'Italia Regio Ejercito', bando: 'Eje' },
    { id: 'j7', nombre: 'Gael Falso', club: 'Club Alfa', ejercito: 'Australia', bando: 'Aliados' },
    { id: 'j8', nombre: 'Hilda Dummy', club: 'Club Beta', ejercito: 'Finlandia', bando: 'Eje' },
    { id: 'j9', nombre: 'Ivo Pruebas', club: 'Club Gamma', ejercito: 'Francia', bando: 'Aliados' },
  ],
  rondas: [
    {
      numero: 1,
      mesas: [
        { jugadorA: 'j1', jugadorB: 'j2', resultado: 'A', dadosA: 5, dadosB: 2 },
        { jugadorA: 'j3', jugadorB: 'j4', resultado: 'E', dadosA: 3, dadosB: 3 },
        { jugadorA: 'j5', jugadorB: 'j6', resultado: 'B', dadosA: 1, dadosB: 4 },
        { jugadorA: 'j7', jugadorB: 'j8', resultado: 'A', dadosA: 4, dadosB: 1 },
        { jugadorA: 'j9', jugadorB: null, resultado: '' },
      ],
    },
    {
      numero: 2,
      mesas: [
        { jugadorA: 'j1', jugadorB: 'j7', resultado: 'A', dadosA: 6, dadosB: 1 },
        { jugadorA: 'j6', jugadorB: 'j3', resultado: 'A', dadosA: 5, dadosB: 2 },
        { jugadorA: 'j4', jugadorB: 'j9', resultado: 'B', dadosA: 2, dadosB: 3 },
        { jugadorA: 'j2', jugadorB: 'j5', resultado: 'E', dadosA: 2, dadosB: 2 },
        { jugadorA: 'j8', jugadorB: null, resultado: '' },
      ],
    },
    {
      numero: 3,
      mesas: [
        { jugadorA: 'j1', jugadorB: 'j6', resultado: '' },
        { jugadorA: 'j9', jugadorB: 'j7', resultado: 'A', dadosA: 4, dadosB: 1 },
        { jugadorA: 'j3', jugadorB: 'j2', resultado: 'B', dadosA: 0, dadosB: 5 },
        { jugadorA: 'j4', jugadorB: 'j8', resultado: '' },
        { jugadorA: 'j5', jugadorB: null, resultado: '' },
      ],
    },
  ],
  clasificacion: [
    { posicion: 1, jugadorId: 'j9', nombre: 'Ivo Pruebas', club: 'Club Gamma', ejercito: 'Francia', bando: 'Aliados', puntos: 9, victorias: 2, empates: 0, derrotas: 0, difDados: 4, coef: 2.411 },
    { posicion: 2, jugadorId: 'j1', nombre: 'Aldo Pruebas', club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje', puntos: 6, victorias: 2, empates: 0, derrotas: 0, difDados: 8, coef: 3.536 },
    { posicion: 3, jugadorId: 'j6', nombre: 'Fina Inventado', club: 'Club Gamma', ejercito: 'Italia Regio Ejercito', bando: 'Eje', puntos: 6, victorias: 2, empates: 0, derrotas: 0, difDados: 6, coef: 2.8 },
    { posicion: 4, jugadorId: 'j2', nombre: 'Berta Ficticio', club: 'Club Beta', ejercito: 'USA', bando: 'Aliados', puntos: 4, victorias: 1, empates: 1, derrotas: 1, difDados: 2, coef: 1 },
    { posicion: 5, jugadorId: 'j5', nombre: 'Elio Simulado', club: 'Club Beta', ejercito: 'URSS', bando: 'Aliados', puntos: 4, victorias: 0, empates: 1, derrotas: 1, difDados: -3, coef: 0 },
    { posicion: 6, jugadorId: 'j8', nombre: 'Hilda Dummy', club: 'Club Beta', ejercito: 'Finlandia', bando: 'Eje', puntos: 3, victorias: 0, empates: 0, derrotas: 1, difDados: -3, coef: 0 },
    { posicion: 7, jugadorId: 'j7', nombre: 'Gael Falso', club: 'Club Alfa', ejercito: 'Australia', bando: 'Aliados', puntos: 3, victorias: 1, empates: 0, derrotas: 2, difDados: -5, coef: 1.5 },
    { posicion: 8, jugadorId: 'j4', nombre: 'Dora Ejemplar', club: 'Club Gamma', ejercito: 'Japon', bando: 'Eje', puntos: 1, victorias: 0, empates: 1, derrotas: 1, difDados: -1, coef: 0 },
    { posicion: 9, jugadorId: 'j3', nombre: 'Cosme Muestra', club: 'Club Alfa', ejercito: 'Gran Bretaña', bando: 'Aliados', puntos: 1, victorias: 0, empates: 1, derrotas: 2, difDados: -8, coef: 0 },
  ],
};
