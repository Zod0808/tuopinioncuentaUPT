export const FACULTADES: Record<string, { nombre: string; carreras: string[] }> = {
  FADE: {
    nombre: 'Facultad de Derecho y Ciencias Políticas',
    carreras: ['Escuela Profesional de Derecho'],
  },
  FAEDCOH: {
    nombre: 'Facultad de Educación, Ciencias de la Comunicación y Humanidades',
    carreras: [
      'Carrera de Educación Inicial',
      'Carrera de Educación Primaria',
      'Carrera de Educación Física y Deportes',
      'Escuela Profesional de Ciencias de la Comunicación',
      'Carrera de Psicología',
    ],
  },
  FAING: {
    nombre: 'Facultad de Ingeniería',
    carreras: [
      'Escuela Profesional de Ingeniería Civil',
      'Escuela Profesional de Ingeniería de Sistemas',
      'Escuela Profesional de Ingeniería Electrónica',
      'Escuela Profesional de Ingeniería Agroindustrial',
      'Escuela Profesional de Ingeniería Ambiental',
      'Escuela Profesional de Ingeniería Industrial',
    ],
  },
  FACEM: {
    nombre: 'Facultad de Ciencias Empresariales',
    carreras: [
      'Escuela Profesional de Ingeniería Comercial',
      'Escuela Profesional de Ciencias Contables y Financieras',
      'Escuela Profesional de Economía',
      'Administración de Negocios Internacionales',
      'Administración Turístico-Hotelera',
      'Administración de Empresas',
    ],
  },
  FAU: {
    nombre: 'Facultad de Arquitectura y Urbanismo',
    carreras: ['Escuela Profesional de Arquitectura'],
  },
  FACSA: {
    nombre: 'Facultad de Ciencias de la Salud',
    carreras: [
      'Escuela Profesional de Medicina Humana',
      'Escuela Profesional de Odontología',
      'Laboratorio Clínico y Anatomía Patológica',
      'Terapia Física y Rehabilitación',
    ],
  },
};

/** Núcleo comparable de un nombre de carrera: sin tildes, mayúsculas, prefijos
 *  institucionales ("Escuela Profesional de", "Carrera de", "T.M.") ni guiones. */
function nucleoCarrera(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/-/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(escuela profesional de |carrera profesional de |carrera de |t\.? ?m\.? )/, '')
    .trim();
}

/**
 * Nombre oficial de la carrera según FACULTADES. Las fuentes (Excel, Google
 * Forms) usan variantes como "Medicina Humana" o "T.M. Terapia Física y
 * Rehabilitación" que, sin esto, aparecen como carreras distintas y sin
 * matriculados. Si no hay coincidencia se devuelve el nombre tal cual.
 */
export function normalizarCarrera(facultad: string, carrera: string): string {
  const fac = FACULTADES[facultad]
    ?? Object.values(FACULTADES).find(f => nucleoCarrera(f.nombre) === nucleoCarrera(facultad));
  const candidatas = fac ? fac.carreras : Object.values(FACULTADES).flatMap(f => f.carreras);
  const n = nucleoCarrera(carrera);
  return candidatas.find(c => nucleoCarrera(c) === n) ?? carrera;
}

/** Aplica normalizarCarrera a una lista de registros. */
export function normalizarCarreras<T extends { facultad: string; carreraProfesional: string }>(datos: T[]): T[] {
  return datos.map(d => {
    const c = normalizarCarrera(d.facultad, d.carreraProfesional);
    return c === d.carreraProfesional ? d : { ...d, carreraProfesional: c };
  });
}

export const ORDEN_FACULTADES = ['FADE', 'FAEDCOH', 'FAING', 'FACEM', 'FAU', 'FACSA'];

// ─────────────────────────────────────────────────────────────────────────────
// Escalas de calificación — dos reglamentos coexisten:
//   · Legacy (Res. 200-2019): ciclos ≤ 2026-I. 4 niveles.
//   · 2026   (Res. 245-2026-UPT-CU, Anexo 05): ciclos ≥ 2026-II. 5 niveles.
// La clasificación depende del ciclo del registro, no es una tabla global.
// ─────────────────────────────────────────────────────────────────────────────

export type Calificacion2026 =
  | 'EXCELENTE'
  | 'MUY_SATISFACTORIO'
  | 'SATISFACTORIO'
  | 'INSATISFACTORIO'
  | 'MUY_INSATISFACTORIO';

export type CalificacionLegacy =
  | 'DESTACADO'
  | 'BUENO'
  | 'ACEPTABLE'
  | 'INSATISFACTORIO';

export type Calificacion = Calificacion2026 | CalificacionLegacy;

interface EscalaEntry {
  min: number;
  max: number;
  color: string;
  etiqueta: string;
  interpretacion: string;
}

export const ESCALA_CALIFICACION: Record<Calificacion2026, EscalaEntry> = {
  EXCELENTE: {
    min: 18.0, max: 20.0, color: '#276749', etiqueta: 'Excelente (sobresaliente)',
    interpretacion: 'Desempeño docente altamente valorado. Destaca por su puntualidad, didáctica, uso de TICs y empatía.',
  },
  MUY_SATISFACTORIO: {
    min: 15.0, max: 17.99, color: '#2f855a', etiqueta: 'Muy satisfactorio (esperado)',
    interpretacion: 'Desempeño constante y efectivo. Cumple adecuadamente con la docencia en aula y el trato respetuoso.',
  },
  SATISFACTORIO: {
    min: 12.0, max: 14.99, color: '#2b6cb0', etiqueta: 'Satisfactorio (regular)',
    interpretacion: 'Muestra aspectos por mejorar en dinamismo, entrega oportuna de notas o dinamización de clases.',
  },
  INSATISFACTORIO: {
    min: 8.0, max: 11.99, color: '#c05621', etiqueta: 'Insatisfactorio (deficiente)',
    interpretacion: 'Insatisfacción recurrente de los estudiantes en el cumplimiento de horarios, didáctica o trato.',
  },
  MUY_INSATISFACTORIO: {
    min: 0, max: 7.99, color: '#c53030', etiqueta: 'Muy insatisfactorio (crítico)',
    interpretacion: 'Desempeño severamente cuestionado. Requiere intervención pedagógica o acompañamiento inmediato.',
  },
};

export const ESCALA_CALIFICACION_LEGACY: Record<CalificacionLegacy, EscalaEntry> = {
  DESTACADO: {
    min: 17.1, max: 20.0, color: '#276749', etiqueta: 'Destacado',
    interpretacion: 'Desempeño docente altamente valorado por los estudiantes.',
  },
  BUENO: {
    min: 15.1, max: 17.0, color: '#2b6cb0', etiqueta: 'Bueno',
    interpretacion: 'Desempeño docente adecuado y consistente.',
  },
  ACEPTABLE: {
    min: 11.0, max: 15.0, color: '#c05621', etiqueta: 'Aceptable',
    interpretacion: 'Desempeño docente con aspectos por mejorar.',
  },
  INSATISFACTORIO: {
    min: 0, max: 10.9, color: '#c53030', etiqueta: 'Insatisfactorio',
    interpretacion: 'Desempeño docente que requiere intervención pedagógica.',
  },
};

/**
 * Primer ciclo bajo la Res. 245-2026-UPT-CU (aprobada 18-ago-2026). Los ciclos
 * lexicográficamente ≥ a este valor usan la escala nueva; los anteriores
 * conservan la clasificación del reglamento vigente en su momento (Res. 200-2019).
 */
export const CICLO_INICIO_REGLAMENTO_2026 = '2026-II';

export function esNuevoReglamento(ciclo: string): boolean {
  return ciclo >= CICLO_INICIO_REGLAMENTO_2026;
}

export const CALIFICACIONES_2026: Calificacion2026[] = [
  'EXCELENTE', 'MUY_SATISFACTORIO', 'SATISFACTORIO', 'INSATISFACTORIO', 'MUY_INSATISFACTORIO',
];

export const CALIFICACIONES_LEGACY: CalificacionLegacy[] = [
  'DESTACADO', 'BUENO', 'ACEPTABLE', 'INSATISFACTORIO',
];

/** Lista ordenada de calificaciones aplicables al ciclo (mejor → peor). */
export function calificacionesPorCiclo(ciclo: string): Calificacion[] {
  return esNuevoReglamento(ciclo) ? CALIFICACIONES_2026 : CALIFICACIONES_LEGACY;
}

/**
 * Escala a usar según las etiquetas presentes en los datos, para vistas que no
 * reciben el ciclo. Si aparece alguna etiqueta exclusiva de Res. 200-2019 se usa
 * la escala legacy; si no, la de Res. 245-2026.
 */
export function calificacionesDeDatos(datos: { calificacion: Calificacion }[]): Calificacion[] {
  const esLegacy = datos.some(d =>
    d.calificacion === 'DESTACADO' || d.calificacion === 'BUENO' || d.calificacion === 'ACEPTABLE');
  return esLegacy ? CALIFICACIONES_LEGACY : CALIFICACIONES_2026;
}

/**
 * Metadata (color, etiqueta, interpretación) de una calificación, resolviendo
 * la tabla correcta según ciclo. Útil cuando `c` puede ser legacy o 2026.
 */
export function escalaMetadata(c: Calificacion, ciclo?: string): EscalaEntry {
  const usarLegacy = ciclo
    ? !esNuevoReglamento(ciclo)
    : (c === 'DESTACADO' || c === 'BUENO' || c === 'ACEPTABLE');
  if (usarLegacy && c in ESCALA_CALIFICACION_LEGACY) {
    return ESCALA_CALIFICACION_LEGACY[c as CalificacionLegacy];
  }
  if (c in ESCALA_CALIFICACION) {
    return ESCALA_CALIFICACION[c as Calificacion2026];
  }
  return ESCALA_CALIFICACION_LEGACY[c as CalificacionLegacy];
}

/**
 * Contador de docentes/registros por calificación. Union completo de 8 keys:
 * cada reporte itera solo las que aplican a su ciclo. Los buckets que no
 * aplican quedan en 0 (son keys muertas pero no estorban al render).
 */
export type CalificacionStats = Record<Calificacion, number>;

/**
 * Calcula el ciclo académico UPT a partir de una fecha (sin argumento = hoy).
 *   - Mar–Jul (meses 3-7) → semestre I del año en curso
 *   - Ago–Dic (meses 8-12) → semestre II del año en curso
 *   - Ene–Feb (meses 1-2)  → semestre II del año anterior (período de cierre)
 */
export function getCicloFromDate(date: Date = new Date()): string {
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  if (month >= 3 && month <= 7) return `${year}-I`;
  if (month <= 2) return `${year - 1}-II`;
  return `${year}-II`;
}

export function crearStatsVacios(): CalificacionStats {
  return {
    EXCELENTE: 0, MUY_SATISFACTORIO: 0, SATISFACTORIO: 0, INSATISFACTORIO: 0, MUY_INSATISFACTORIO: 0,
    DESTACADO: 0, BUENO: 0, ACEPTABLE: 0,
  };
}

/**
 * Anexo 05: los 10 ítems de la encuesta se agrupan en 4 indicadores/dimensiones.
 * Los campos ae01..ae04 del modelo de datos legado corresponden a estos
 * indicadores actualizados (ver mapeo debajo).
 */
export const ASPECTOS_EVALUADOS: Record<string, string> = {
  'AE-01': 'Responsabilidad y planificación',
  'AE-02': 'Estrategias didácticas y uso de tecnología',
  'AE-03': 'Evaluación y retroalimentación',
  'AE-04': 'Clima del aula, participación y relaciones humanas',
};

export const PERIODO_ACADEMICO = '2025-II';

/**
 * Umbral mínimo de participación por sección (Art. 23 Res. 245-2026).
 * Devuelve la fracción mínima 0..1 en función del número total de estudiantes
 * matriculados en la sección.
 *
 *  - Secciones de 1 a 10 estudiantes: ≥ 70%
 *  - Secciones de 11 a 30 estudiantes: ≥ 50%
 *  - Secciones de 31 a más estudiantes: ≥ 40%
 */
export function umbralParticipacionPorSeccion(totalMatriculadosSeccion: number): number {
  if (totalMatriculadosSeccion <= 0) return 0.7;
  if (totalMatriculadosSeccion <= 10) return 0.7;
  if (totalMatriculadosSeccion <= 30) return 0.5;
  return 0.4;
}

/**
 * Mínimo de estudiantes encuestados para que una sección sea "Válido"
 * (salvaguarda propia, más estricta que el % del Art. 23): con 5 o menos
 * respuestas una sola opinión mueve la nota de forma desproporcionada y la
 * sección no es representativa. Toda sección con menos de este número de
 * encuestados se considera "No válido", sin importar lo que diga la fuente.
 */
export const QUORUM_MINIMO_ENCUESTADOS = 6;

/** Promedio simple de los 4 aspectos evaluados, redondeado a 2 decimales. */
export function promedioAE(d: { ae01: number; ae02: number; ae03: number; ae04: number }): number {
  return Math.round(((d.ae01 + d.ae02 + d.ae03 + d.ae04) / 4) * 100) / 100;
}

/** Tolerancia de redondeo al comparar la nota con el promedio de AE. */
const TOLERANCIA_NOTA_AE = 0.05;

/**
 * Corrige inconsistencias de los registros cargados o importados:
 *
 *  - Nota: debe ser el promedio de AE-01..AE-04. La intranet entrega para
 *    FACSA (Medicina, Odontología, Laboratorio, Terapia) una nota ≈ 85% del
 *    promedio de sus propios AE; se recalcula desde los AE.
 *  - Validez: secciones con menos de `QUORUM_MINIMO_ENCUESTADOS` encuestados
 *    pasan a "No válido" (antes Google Forms las validaba desde 3).
 *  - Ciclo: se usa el del conjunto (si se indica) para que la calificación use
 *    la escala correcta (evita etiquetas legacy como "Bueno" en 2026-II).
 *  - Calificación: se recalcula con la nota y el ciclo resultantes.
 */
export function normalizarEvaluacion<T extends {
  ciclo?: string; nota: number; ae01: number; ae02: number; ae03: number; ae04: number;
  encuestados: number; validez: 'Válido' | 'No válido'; calificacion: Calificacion;
}>(d: T, cicloPorDefecto?: string): T {
  // Los datos se guardan por ciclo: el ciclo del conjunto manda sobre el del
  // registro (hay filas de intranet 2026-II importadas con un ciclo anterior,
  // que salían con la escala legacy "Destacado/Bueno").
  const ciclo = cicloPorDefecto || d.ciclo;
  let nota = d.nota;
  const tieneAE = d.ae01 > 0 && d.ae02 > 0 && d.ae03 > 0 && d.ae04 > 0;
  if (tieneAE) {
    const prom = promedioAE(d);
    if (Math.abs(nota - prom) > TOLERANCIA_NOTA_AE) nota = prom;
  }
  const validez = d.validez === 'Válido' && d.encuestados >= QUORUM_MINIMO_ENCUESTADOS
    ? 'Válido' as const : 'No válido' as const;
  const calificacion = nota > 0 ? calcularCalificacion(nota, ciclo) : d.calificacion;
  if (nota === d.nota && validez === d.validez && ciclo === d.ciclo && calificacion === d.calificacion) return d;
  return { ...d, ciclo, nota, validez, calificacion };
}

/**
 * Clave de comparación de nombres de docente: sin tildes, sin comas, apóstrofos
 * unificados y espacios colapsados. Google Forms trae "APELLIDOS NOMBRES" y la
 * intranet "APELLIDOS, NOMBRES" (a veces con tildes distintas): sin esta clave el
 * mismo docente se contaba dos veces y su promedio se partía en dos.
 */
export function claveDocente(nombre: string): string {
  return nombre
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[´`’‘]/g, "'")
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

/** Elige la forma a mostrar: con coma (formato intranet), luego con más tildes, luego la más frecuente. */
function nombreCanonico(variantes: Map<string, number>): string {
  const puntaje = (s: string) => (s.includes(',') ? 1000 : 0) + (s.normalize('NFD').length - s.length) * 10;
  return [...variantes.entries()]
    .sort((a, b) => puntaje(b[0]) - puntaje(a[0]) || b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

export function normalizarEvaluaciones<T extends Parameters<typeof normalizarEvaluacion>[0] & { docente: string }>(
  datos: T[], cicloPorDefecto?: string,
): T[] {
  const filas = datos.map(d => normalizarEvaluacion(d, cicloPorDefecto));
  // Unificar variantes de nombre del mismo docente entre fuentes
  const variantes = new Map<string, Map<string, number>>();
  for (const d of filas) {
    const k = claveDocente(d.docente);
    if (!k) continue;
    if (!variantes.has(k)) variantes.set(k, new Map());
    const m = variantes.get(k)!;
    m.set(d.docente, (m.get(d.docente) ?? 0) + 1);
  }
  const canonico = new Map<string, string>();
  variantes.forEach((m, k) => canonico.set(k, nombreCanonico(m)));
  return filas.map(d => {
    const nombre = canonico.get(claveDocente(d.docente));
    return nombre && nombre !== d.docente ? { ...d, docente: nombre } : d;
  });
}

/**
 * Sección insatisfactoria según el reglamento del ciclo:
 *  - Res. 245-2026 (≥ 2026-II): nota < 12.00 (Insatisfactorio + Muy insatisfactorio).
 *  - Res. 200-2019 (≤ 2026-I): nota ≤ 10.9.
 */
export function esNotaInsatisfactoria(nota: number, ciclo: string = PERIODO_ACADEMICO): boolean {
  if (nota <= 0) return false;
  return esNuevoReglamento(ciclo) ? nota < 12.0 : nota <= 10.9;
}

/** Texto del umbral de insatisfactorio para mostrar en reportes. */
export function textoUmbralInsatisfactorio(ciclo: string = PERIODO_ACADEMICO): string {
  return esNuevoReglamento(ciclo) ? 'nota < 12.00' : 'nota ≤ 10.9';
}

export function clasificar2026(nota: number): Calificacion2026 {
  if (nota >= 18.0) return 'EXCELENTE';
  if (nota >= 15.0) return 'MUY_SATISFACTORIO';
  if (nota >= 12.0) return 'SATISFACTORIO';
  if (nota >= 8.0) return 'INSATISFACTORIO';
  return 'MUY_INSATISFACTORIO';
}

export function clasificarLegacy(nota: number): CalificacionLegacy {
  if (nota >= 17.1) return 'DESTACADO';
  if (nota >= 15.1) return 'BUENO';
  if (nota >= 11.0) return 'ACEPTABLE';
  return 'INSATISFACTORIO';
}

/**
 * Clasifica una nota vigesimal según el reglamento vigente en el ciclo del
 * registro. No remapea históricos: ciclos previos a 2026-II conservan la
 * escala de 4 niveles (Res. 200-2019); desde 2026-II se aplica la escala de
 * 5 niveles (Res. 245-2026). Si no se pasa `ciclo`, usa `PERIODO_ACADEMICO`
 * como contexto global de la sesión.
 */
export function calcularCalificacion(nota: number, ciclo: string = PERIODO_ACADEMICO): Calificacion {
  return esNuevoReglamento(ciclo) ? clasificar2026(nota) : clasificarLegacy(nota);
}

/**
 * Etiqueta legible de una calificación. El ciclo desambigua el label
 * INSATISFACTORIO, que existe en ambas escalas con metadatos distintos
 * ("Insatisfactorio" en legacy vs "Insatisfactorio (deficiente)" en 2026).
 */
export function etiquetaCalificacion(c: Calificacion, ciclo?: string): string {
  const usarLegacy = ciclo ? !esNuevoReglamento(ciclo) : c === 'DESTACADO' || c === 'BUENO' || c === 'ACEPTABLE';
  if (usarLegacy && c in ESCALA_CALIFICACION_LEGACY) {
    return ESCALA_CALIFICACION_LEGACY[c as CalificacionLegacy].etiqueta;
  }
  if (c in ESCALA_CALIFICACION) {
    return ESCALA_CALIFICACION[c as Calificacion2026].etiqueta;
  }
  return ESCALA_CALIFICACION_LEGACY[c as CalificacionLegacy].etiqueta;
}

/** Clase CSS derivada de la calificación (para colorear badges/celdas). */
export function claseCssCalificacion(c: Calificacion): string {
  return c.toLowerCase().replace(/_/g, '-');
}
