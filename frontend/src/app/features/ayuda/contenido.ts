/** Contenido de la página de ayuda. Texto estático: no depende de ningún dato del torneo. */

export interface PasoGuia {
  titulo: string;
  detalle: string;
  /** Pantalla donde se hace el paso. */
  ruta: string;
}

export interface Pregunta {
  pregunta: string;
  respuesta: string;
}

export const GUIA: readonly PasoGuia[] = [
  { titulo: 'Ajusta las preferencias', ruta: '/org/preferencias', detalle: 'Nombre y fecha del torneo, puntos, número de rondas, clubes exentos y condiciones de la hoja.' },
  { titulo: 'Inscribe a los jugadores', ruta: '/org/jugadores', detalle: 'Dalos de alta a mano o importa un CSV. El máximo es de 16 jugadores.' },
  { titulo: 'Sortea la ronda 1', ruta: '/org/rondas', detalle: 'Es aleatoria y evita enfrentar a jugadores del mismo club, salvo los clubes exentos.' },
  { titulo: 'Imprime la hoja de inicio', ruta: '/org/hoja-inicio', detalle: 'Participantes por bando y emparejamientos de la ronda 1, para repartir antes de empezar.' },
  { titulo: 'Anota los resultados de la ronda', ruta: '/org/rondas', detalle: 'Resultado, dados y objetivo secundario de cada mesa y, si quieres, las estadísticas opcionales.' },
  { titulo: 'Sortea las rondas siguientes', ruta: '/org/rondas', detalle: 'Sistema suizo sin repetir rival. Antes de sortear puedes dar bajas y fijar emparejamientos.' },
  { titulo: 'Revisa la hoja final y los premios', ruta: '/org/final', detalle: 'Podio, premios, duelo de bandos y clasificación. Activa los premios y teclea las votaciones de deportividad y de pintura.' },
  { titulo: 'Sortea el orden de elección de premios (opcional)', ruta: '/org/final', detalle: 'Decide en qué orden eligen premio los jugadores. El resultado sale en la hoja final.' },
  { titulo: 'Imprime los diplomas', ruta: '/org/diplomas', detalle: 'Un diploma por cada premio con ganador.' },
  { titulo: 'Guarda el torneo en el histórico', ruta: '/org/final', detalle: 'Con «Guardar en el histórico». Así puedes empezar un torneo nuevo sin perder nada.' },
];

export const PREGUNTAS_JUGADORES: readonly Pregunta[] = [
  {
    pregunta: '¿Cómo se emparejan las rondas?',
    respuesta: 'La ronda 1 es aleatoria y evita enfrentar a jugadores del mismo club, salvo los clubes exentos que fija el organizador. Las siguientes siguen el sistema suizo: se empareja por clasificación sin repetir rival. El organizador puede pedir que también se evite el mismo club en las demás rondas.',
  },
  {
    pregunta: '¿Qué pasa si hay un número impar de jugadores?',
    respuesta: 'Uno descansa (BYE) y recibe los puntos de descanso del torneo (3 por defecto), sin dados a favor ni en contra. El descanso va al peor clasificado que aún no haya descansado.',
  },
  {
    pregunta: '¿Qué pasa si un jugador abandona?',
    respuesta: 'El organizador lo marca como baja. Conserva sus puntos en la clasificación y no se le empareja en las rondas que se sorteen a partir de ese momento.',
  },
  {
    pregunta: '¿Qué significan los colores de la clasificación?',
    respuesta: 'En la clasificación del torneo, los tres primeros puestos se destacan con los colores del podio: oro, plata y bronce.',
  },
  {
    pregunta: '¿Cómo se eligen los premios?',
    respuesta: 'Oficiales muertos y blindados destruidos: gana quien más suma y, en empate, quien tenga menos dados a favor. FUBAR (premio humorístico a las peores tiradas): gana quien más suma y, en empate, el mejor clasificado. Mejor jugador de cada bando: el mejor clasificado de los Aliados y del Eje. Cuchara de madera: el último clasificado, sin contar a los de baja; en empate, más oficiales propios perdidos, luego más blindados propios perdidos y luego más FUBAR. Si sigue el empate, se muestran todos los empatados.',
  },
  {
    pregunta: '¿Cómo funcionan las votaciones de deportividad y de pintura?',
    respuesta: 'Cada jugador puntúa de 0 a 10 a los demás, nunca a sí mismo, y las notas las teclea el organizador. Gana la media más alta y, en empate, quien tenga más votos. En pintura, el organizador puede dejar jugadores fuera del concurso o elegir directamente a quien gana.',
  },
];

export const PREGUNTAS_ORGANIZADOR: readonly Pregunta[] = [
  {
    pregunta: '¿Cómo importo jugadores desde un CSV?',
    respuesta: 'En Jugadores, con «Importar CSV». Cabeceras reconocidas: Nombre, Club y Ejército (o Nacionalidad). Los jugadores que ya existen se rechazan y no se modifican. El máximo es de 16 jugadores por torneo.',
  },
  {
    pregunta: '¿Cómo doy de baja a un jugador? ¿Y cómo lo borro?',
    respuesta: 'En Jugadores, con «Dar de baja». Borrar un jugador se bloquea si ya hay rondas: en ese caso, márcalo como baja.',
  },
  {
    pregunta: '¿Cómo fuerzo un emparejamiento?',
    respuesta: 'En Rondas, antes de sortear la siguiente ronda, elige a los dos jugadores en «Emparejamientos fijados (opcional)» y pulsa «Fijar». El resto se empareja alrededor. Con la × quitas uno que ya hayas fijado.',
  },
  {
    pregunta: '¿Puedo corregir un resultado ya anotado?',
    respuesta: 'Sí, en cualquier ronda: cambia los datos de la mesa y pulsa «Guardar» en esa fila; la clasificación se recalcula. Las rondas siguientes ya sorteadas no se recalculan. «Volver a sortear» y «Borrar ronda» solo afectan a la última ronda y se desactivan si tiene algún resultado.',
  },
  {
    pregunta: '¿Para qué sirven las estadísticas opcionales de cada mesa?',
    respuesta: 'El bloque «Estadísticas opcionales» de cada mesa recoge los oficiales muertos, los blindados destruidos y los FUBAR de cada jugador (de 0 a 99). Alimentan los premios de oficiales, blindados y FUBAR: si no las anotas, esos premios quedan sin ganador.',
  },
  {
    pregunta: '¿Cómo activo los premios y elijo a los ganadores?',
    respuesta: 'En Final, en el bloque «Configurar premios», activas los premios, eliges a mano el ganador de pintura o del mejor de un club si lo prefieres, y marcas quién queda fuera del concurso de pintura. «Guardar premios» actualiza la hoja. Las votaciones se teclean en el bloque «Votaciones», de un votante en un votante.',
  },
  {
    pregunta: '¿Cómo sorteo el orden de elección de premios?',
    respuesta: 'En Final, en el bloque «Sorteo de premios», con «Sortear orden» (o «Volver a sortear», que pide confirmación). La casilla «Incluir a los jugadores de baja» se aplica al siguiente sorteo. El orden sale en la hoja final y, si después cambia la lista de jugadores, aparece un aviso para repetirlo.',
  },
  {
    pregunta: '¿Cómo imprimo las hojas?',
    respuesta: 'La hoja de inicio y la hoja final (A4 vertical) tienen su botón de imprimir. Para obtener un PDF, elige «Guardar como PDF» en la ventana de impresión. Si salen encabezados o pies de página, desmarca esa opción en el diálogo.',
  },
  {
    pregunta: '¿Cómo guardo el torneo en el histórico y empiezo otro?',
    respuesta: 'En Final, «Guardar en el histórico» crea el registro y, si vuelves a pulsarlo, lo actualiza. En el panel del organizador, «Nuevo torneo» ofrece guardar el torneo actual en el histórico, descartarlo o cancelar. Nuevo torneo conserva los puntos, los clubes exentos, el organizador, el lema y las condiciones.',
  },
  {
    pregunta: '¿Cómo exporto e importo el histórico?',
    respuesta: 'En Histórico, «Exportar» descarga un fichero con todos los torneos e «Importar histórico» lo lee y lo fusiona: los torneos que ya existen se actualizan y no se borra ninguno. Si el fichero no es válido, no se importa nada.',
  },
];
