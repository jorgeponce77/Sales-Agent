import { describe, expect, it } from 'vitest';
import { CATALOGO_REGLAS } from 'motor-sales-agent';
import { INSTRUCCIONES_BASE, ANTES_DE_ENVIAR } from '../src/instrucciones/base.js';
import { construirInstrucciones } from '../src/instrucciones/construir.js';
import { GUION_POR_ETAPA, guionDeEtapa, primerPasoPendienteCierre } from '../src/instrucciones/etapas.js';
import { calcularDiagnostico } from 'motor-sales-agent';
import { estadoBase } from './fabrica.js';

describe('guion por etapa (ritmo, 2026-12-06)', () => {
  it('cubre las etapas 0 a 5 y las cerradas no tienen guion', () => {
    expect(GUION_POR_ETAPA.map((g) => g.etapa)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const e of [6, 7, 8]) expect(guionDeEtapa(e)).toBeNull();
  });

  it('solo usa ids de bandera que existen en el motor', () => {
    const ids = new Set(CATALOGO_REGLAS.map((r) => r.id));
    for (const g of GUION_POR_ETAPA) for (const h of g.huecos) expect(ids.has(h), `${g.etapa}: ${h}`).toBe(true);
  });

  it('Finalizing solo permite huecos de la cadena de cierre', () => {
    expect(guionDeEtapa(4)?.huecos).toEqual(['no_elegidos_cierre_periodo', 'sow_requerido_solo_oc']);
  });

  it('primer paso pendiente del checklist de cierre, en orden', () => {
    const exp = estadoBase().oportunidad.expediente;
    const p = exp.cadena.pasos;
    expect(primerPasoPendienteCierre(exp)).toMatch(/^1\./);
    p.aElegido = true;
    expect(primerPasoPendienteCierre(exp)).toMatch(/^2\./);
    p.bContratoEnviado = true;
    expect(primerPasoPendienteCierre(exp)).toMatch(/^3\./);
    p.dEnFirma = true;
    exp.cadena.ruta = 'desconocida';
    expect(primerPasoPendienteCierre(exp)).toMatch(/^4\./);
    exp.cadena.ruta = 'oc';
    expect(primerPasoPendienteCierre(exp)).toMatch(/^5 y 6\./);
    p.fAltaProveedor = true;
    expect(primerPasoPendienteCierre(exp)).toMatch(/^7\./);
    p.hOC = true;
    expect(primerPasoPendienteCierre(exp)).toBeNull();
    exp.cadena.ruta = 'contrato';
    p.hOC = false;
    expect(primerPasoPendienteCierre(exp)).toBeNull();
  });

  it('las instrucciones traen el ritmo, la verificación de lo que no cuadra y el tipo desde la ficha', () => {
    expect(INSTRUCCIONES_BASE).toContain('### 2.1 Ritmo de la conversación');
    expect(INSTRUCCIONES_BASE).toContain('**Profundizar**');
    expect(INSTRUCCIONES_BASE).toContain('**Armar el plan**');
    expect(INSTRUCCIONES_BASE).toContain('**Lo que no cuadra con la etapa se verifica.**');
    expect(INSTRUCCIONES_BASE).toMatch(/ausencia real o un error/);
    expect(INSTRUCCIONES_BASE).toContain('fueraDeEtapa');
    for (const g of GUION_POR_ETAPA) expect(INSTRUCCIONES_BASE).toContain(`- Etapa ${g.etapa} (${g.nombre}). Momento: ${g.momento}`);
    const tipo = INSTRUCCIONES_BASE.slice(INSTRUCCIONES_BASE.indexOf('### 4.13'), INSTRUCCIONES_BASE.indexOf('### 4.14'));
    expect(tipo).toContain('Nunca lo preguntes');
    expect(tipo).not.toMatch(/change order/);
    expect(INSTRUCCIONES_BASE).not.toMatch(/árbol de la sección 4\.13/);
    expect(INSTRUCCIONES_BASE).toMatch(/Higiene de CRM: una sola pregunta por sesión/);
    expect(ANTES_DE_ENVIAR).toMatch(/Ritmo:/);
    expect(ANTES_DE_ENVIAR.trim().split('\n').at(-1)).toMatch(/^- Una sola pregunta/);
  });

  it('el contexto del turno trae el momento de la etapa y, en Finalizing, el primer paso pendiente', () => {
    const e = estadoBase();
    e.oportunidad.expediente.etapaCRM = 4;
    e.oportunidad.ficha.etapaCRM = 4;
    e.oportunidad.expediente.cadena.pasos.aElegido = true;
    const diag = calcularDiagnostico(e.oportunidad.expediente, e.hoy);
    const { variable } = construirInstrucciones(e.oportunidad, 'calificar', e.hoy, diag);
    expect(variable).toContain('Momento de la etapa: 4 Finalizing');
    expect(variable).toContain('primer paso sin registrar 2. ¿Ya enviaste el contrato?');
  });
});
