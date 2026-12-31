// Tipos del estado del torneo que usa el motor (subconjunto de AF §3). Se amplía al portar cada módulo.

/** Valor numérico tecleado: el prototipo guarda números, '' o undefined indistintamente. */
export type Num = number | string | null | undefined;

export type Resultado = '' | 'A' | 'B' | 'E';

export interface Jugador {
  id: string;
  name: string;
  club: string;
  nacion: string;
  baja: boolean;
  lista?: Record<string, Num>;
}

export interface Mesa {
  a: string;
  /** `'__BYE__'` = descanso. */
  b: string;
  res: Resultado;
  da?: Num; db?: Num;
  sa?: boolean; sb?: boolean;
  oa?: Num; ob?: Num;
  ba?: Num; bb?: Num;
  fa?: Num; fb?: Num;
  forced?: boolean;
}

export interface Ronda {
  matches: Mesa[];
  locks?: Array<[string, string]>;
}

export interface Ajustes {
  ptsWin: number;
  ptsDraw: number;
  ptsLoss: number;
  ptsSec: number;
  byePts: number;
  avoidClubLater: boolean;
}

/** Subconjunto del torneo que necesitan clasificación y emparejamiento. */
export interface TorneoMotor {
  players: Jugador[];
  rounds: Ronda[];
  settings: Ajustes;
  clubExceptions?: string[];
}
