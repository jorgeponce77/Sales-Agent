import type { Expediente } from 'motor-sales-agent';

/**
 * Guion por etapa (ajuste de ritmo del 6-dic-2026, George): el agente ubica el momento del ciclo de venta y
 * solo conversa lo que esa etapa necesita para que el cliente dé su siguiente paso. Lo de otras etapas no se
 * pregunta: queda como información pendiente en el diagnóstico del cierre.
 */
export interface GuionEtapa {
  etapa: number;
  nombre: string;
  /** La pregunta de fondo de la etapa: qué tiene que pasar para avanzar. */
  momento: string;
  /** Temas que el agente puede conversar en esta etapa, en orden de importancia. */
  temas: readonly string[];
  /** Cuándo ya hay suficiente para dejar de preguntar y armar el plan. */
  suficiencia: string;
  /** Huecos del motor (reglaId) que se pueden preguntar en esta etapa; los demás no se preguntan. */
  huecos: readonly string[];
}

export const GUION_POR_ETAPA: readonly GuionEtapa[] = Object.freeze([
  {
    etapa: 0,
    nombre: 'Identifying',
    momento: '¿Es real y vale la pena perseguirla?',
    temas: [
      'el dolor o la prioridad de negocio del prospecto',
      'quién mostró interés y de qué área',
      'si hay una siguiente cita acordada con el cliente',
    ],
    suficiencia: 'sabes qué le duele, quién lo trae y si el cliente aceptó una siguiente cita',
    huecos: ['bant_ausente', 'budget_ausente'],
  },
  {
    etapa: 1,
    nombre: 'Shaping & Discovery',
    momento: '¿Entendemos el problema lo suficiente para que el cliente acepte el Assessment o pida propuesta?',
    temas: [
      'la necesidad y el resultado que busca el cliente',
      'el presupuesto y los tiempos aproximados',
      'quién decide y quién más influye',
      'contra quién o contra qué competimos',
      'si el cliente ya aceptó el Assessment o pidió propuesta',
    ],
    suficiencia: 'conoces el dolor, el presupuesto y el tiempo aproximados, quién decide y la siguiente acción del cliente hacia el Assessment o la propuesta',
    huecos: [
      'bant_ausente', 'bant_supuesto', 'budget_ausente', 'sin_economico', 'informacion_incierta',
      'alternativas_no_identificadas', 'rfp_sin_contacto_previo', 'tr_no_redactado', 'ce_incompleto', 'urgente_sin_ce',
    ],
  },
  {
    etapa: 2,
    nombre: 'Developing Proposal',
    momento: '¿El caso de negocio está validado por quien decide, para presentarle una propuesta ganadora?',
    temas: [
      'el avance del Assessment y quién del cliente validó el impacto o el ROI',
      'si el Económico ya está identificado y contactado',
      'si el Coach confirmó nuestro entendimiento de la cuenta',
      'qué nos diferencia frente a la competencia o la alternativa',
      'la fecha de la presentación ejecutiva al Económico',
    ],
    suficiencia: 'sabes quién validó el caso, si el Económico está cubierto, qué dice el Coach y cuándo es la presentación ejecutiva',
    huecos: [
      'sin_economico', 'economico_sin_cubrir', 'informacion_incierta', 'budget_ausente', 'bant_supuesto',
      'sin_coach_valido', 'tr_no_redactado', 'sin_contribucion_diferenciadora', 'alternativas_no_identificadas',
      'influencia_alta_no_contactada', 'banco_una_pata', 'ce_incompleto', 'rfp_sin_contacto_previo',
    ],
  },
  {
    etapa: 3,
    nombre: 'Negotiating',
    momento: '¿Qué falta para que el cliente nos comunique que somos el proveedor elegido?',
    temas: [
      'cómo le fue con la propuesta frente al Económico',
      'el proceso y los criterios finales de decisión',
      'si el Coach prevalidó la propuesta económica',
      'nuestra posición frente a la competencia en la ronda final',
      'cuándo comunicará el cliente su decisión',
    ],
    suficiencia: 'sabes cómo recibió el Económico la propuesta, cómo y cuándo decide el cliente y qué falta para que nos elija',
    huecos: [
      'economico_sin_cubrir', 'sin_economico', 'informacion_incierta', 'sin_coach_valido',
      'alternativas_no_identificadas', 'sin_contribucion_diferenciadora', 'nula_sin_criterios',
      'ce_incompleto', 'sow_requerido_solo_oc',
    ],
  },
  {
    etapa: 4,
    nombre: 'Finalizing',
    momento: '¿Qué falta para cerrar el negocio como ganado?',
    temas: ['el checklist de cierre, en orden, hasta el primer paso pendiente', 'el plan para destrabar ese paso: qué, quién y cuándo'],
    suficiencia: 'encontraste el primer paso pendiente del checklist y sabes quién lo puede mover; o el checklist está completo',
    huecos: ['no_elegidos_cierre_periodo', 'sow_requerido_solo_oc'],
  },
  {
    etapa: 5,
    nombre: 'Won',
    momento: '¿Está el entregable de cierre para marcarla ganada?',
    temas: ['si ya hay OC o contrato firmado (y SOW firmado, si se requiere)', 'la fecha del kick off'],
    suficiencia: 'sabes si el entregable de cierre está completo y cuándo arranca el proyecto',
    huecos: ['sow_requerido_solo_oc'],
  },
]);

/** Guion de una etapa del CRM; las cerradas (6 a 8) no tienen guion. */
export function guionDeEtapa(etapa: number): GuionEtapa | null {
  return GUION_POR_ETAPA.find((g) => g.etapa === etapa) ?? null;
}

/**
 * Primer paso pendiente del checklist de cierre de Finalizing, según la cadena registrada, o null si ya se
 * cumplieron todos los que tienen campo. "¿Ya facturaste?" no tiene campo: el agente lo pregunta al final.
 */
export function primerPasoPendienteCierre(exp: Expediente): string | null {
  const { pasos, ruta } = exp.cadena;
  if (!pasos.aElegido) return '1. ¿Ya te dijeron que eres el elegido?';
  if (!pasos.bContratoEnviado) return '2. ¿Ya enviaste el contrato?';
  if (!pasos.cComentariosRecibidos && !pasos.dEnFirma && !pasos.eFirmado) return '3. ¿Ya revisaron el contrato?';
  if (ruta === 'desconocida') return '4. ¿Conoces el mecanismo para la Orden de Compra?';
  if (!pasos.fAltaProveedor) return '5 y 6. Las altas: el cliente en nuestro sistema y nosotros como proveedor';
  if (ruta !== 'contrato' && !pasos.hOC) return '7. ¿El cliente ya te entregó la OC?';
  return null;
}

/** Texto del guion por etapa para la parte fija de las instrucciones. */
export const TEXTO_GUION_POR_ETAPA = GUION_POR_ETAPA.map(
  (g) =>
    `- Etapa ${g.etapa} (${g.nombre}). Momento: ${g.momento} Temas: ${g.temas.join(' · ')}. Ya es suficiente cuando ${g.suficiencia}.`,
).join('\n');
