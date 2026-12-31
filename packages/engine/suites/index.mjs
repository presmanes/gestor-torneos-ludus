// Suites de caracterización compartidas entre el prototipo y el port a TypeScript.
// Cada una exporta `suite(M, test, assert)`, donde M es el motor bajo prueba.
import { suite as load } from './load.suite.mjs';
import { suite as synthetic } from './synthetic.suite.mjs';
import { suite as nations } from './nations.suite.mjs';
import { suite as standings } from './standings.suite.mjs';
import { suite as matching } from './matching.suite.mjs';
import { suite as missions } from './missions.suite.mjs';
import { suite as awards } from './awards.suite.mjs';
import { suite as importPlayers } from './import.suite.mjs';
import { suite as history } from './history.suite.mjs';
import { suite as golden } from './golden.suite.mjs';

export const SUITES = { load, synthetic, nations, standings, matching, missions, awards, import: importPlayers, history, golden };
