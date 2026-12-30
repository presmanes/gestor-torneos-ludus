---
description: Reglas al tocar o portar el motor de torneos (clasificación, emparejamiento, premios)
---

# Motor de torneos

- La referencia de comportamiento es `docs/analisis-funcional.md` §4 y el prototipo (`gestor_torneos_prototipo_9.html`, bloque «MOTOR» L2437–L2867). Si el código y el documento discrepan, para y repórtalo.
- Antes de portar una función: escribir el test de caracterización con datos sintéticos y `rng` determinista; verlo pasar contra el comportamiento actual.
- Valores del prototipo a conservar salvo decisión contraria: puntos 3/1/0, secundario +1, BYE 3; coste de repetir rival `1e6`, mismo club `5000`, tope de `400000` nodos en `solveMatching`.
- Cambios decididos respecto al prototipo: desempate del Excel (`1 + pts + dif/100 + T/1000`), rechazo de jugador existente en importación, máximo 16 jugadores.
- No cambiar ninguna regla de negocio sin confirmación del usuario: marca el cambio como decisión de diseño pendiente.
