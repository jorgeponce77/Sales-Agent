import { calcularDiagnostico } from 'motor-sales-agent';
import type { Severidad } from 'motor-sales-agent';
import { guionDeEtapa } from '../instrucciones/etapas.js';
import { deQuien } from './deQuien.js';
import { segura } from './escritura.js';

export interface HuecoConDeQuien {
  reglaId: string;
  severidad: Severidad;
  motivo: string;
  deQuien: string | null;
}

/** Ficha, expediente y acciones abiertas (con su índice en `accionesPrevias`). */
export const leerExpediente = segura('leer_expediente', (estado) => {
  const { ficha, expediente } = structuredClone({
    ficha: estado.oportunidad.ficha,
    expediente: estado.oportunidad.expediente,
  });
  const accionesAbiertas = expediente.accionesPrevias
    .map((a, indice) => ({ indice, que: a.que, quien: a.quien, cuando: a.cuando, atiende: a.atiende, estado: a.estado }))
    .filter((a) => a.estado === 'abierta')
    .map(({ indice, que, quien, cuando, atiende }) => ({ indice, que, quien, cuando, atiende }));
  return { ok: true, datos: { ficha, expediente, accionesAbiertas } };
});

export interface HuecosDeLaEtapa {
  /** Etapa del CRM y su momento, para ubicar la conversación. */
  etapa: string;
  momento: string | null;
  /** Huecos que se pueden preguntar en esta etapa, en el orden del motor, cada uno con a quién preguntarle. */
  huecos: HuecoConDeQuien[];
  /** Huecos de otras etapas: no se preguntan; quedan como información pendiente en el diagnóstico del cierre. */
  fueraDeEtapa: string[];
}

/**
 * Huecos priorizados del motor filtrados por el guion de la etapa del CRM (ajuste de ritmo del 6-dic-2026):
 * solo los de la etapa se preguntan; los demás se devuelven aparte para el diagnóstico.
 */
export const obtenerHuecos = segura('obtener_huecos_priorizados', (estado) => {
  const exp = estado.oportunidad.expediente;
  const guion = guionDeEtapa(exp.etapaCRM);
  const pertinentes = new Set(guion?.huecos ?? []);
  const todos: HuecoConDeQuien[] = calcularDiagnostico(exp, estado.hoy).huecos.map((h) => ({
    reglaId: h.reglaId,
    severidad: h.severidad,
    motivo: h.motivo,
    deQuien: deQuien(h.reglaId, exp),
  }));
  const datos: HuecosDeLaEtapa = {
    etapa: guion ? `${guion.etapa} ${guion.nombre}` : String(exp.etapaCRM),
    momento: guion?.momento ?? null,
    huecos: todos.filter((h) => pertinentes.has(h.reglaId)),
    fueraDeEtapa: todos.filter((h) => !pertinentes.has(h.reglaId)).map((h) => h.reglaId),
  };
  return { ok: true, datos };
});

/** Diagnóstico completo del motor sobre el expediente vigente. */
export const calcularDiagnosticoHerramienta = segura('calcular_diagnostico', (estado) => ({
  ok: true,
  datos: calcularDiagnostico(estado.oportunidad.expediente, estado.hoy),
}));
