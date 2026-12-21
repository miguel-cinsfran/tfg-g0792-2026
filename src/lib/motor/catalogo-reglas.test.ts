// @vitest-environment jsdom
// El catálogo de reglas es la lista que el motor explica. Se contrasta
// con las claves reales de los JSON de parámetros, no con una lista
// escrita a mano.

import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { REGLAS } from '$lib/motor/schema';
import { catalogoReglas } from './catalogo-reglas';
import rulesRaw from '$lib/../../static/data/rules.json' with { type: 'json' };
import objetivosRaw from '$lib/../../static/data/objetivos.json' with { type: 'json' };

function codicesDe(json: unknown): string[] {
	return Object.values(json as Record<string, unknown>).flatMap((grupo) => {
		if (typeof grupo !== 'object' || grupo === null) return [];
		return Object.keys(grupo).filter((c) => c.startsWith('RULE-') || c.startsWith('OBJ-'));
	});
}

function codicesDelGrupo(grupo: unknown): string[] {
	if (typeof grupo !== 'object' || grupo === null) return [];
	return Object.keys(grupo).filter((c) => c.startsWith('RULE-'));
}

const codigosExistentes = new Set([...codicesDe(rulesRaw), ...codicesDe(objetivosRaw)]);

// Grupos que no son decisiones que haya que explicar. El motivo va
// escrito para que nadie los añada a la lista por descuido.
const excluidos: Record<string, string> = {
	haptica: 'La vibración es una salida, no una decisión del motor.',
	sesion: 'La preparación es un temporizador de pantalla, no una regla.',
	rendimiento_ui: 'Es un requisito no funcional, no una regla del motor.',
};

const leidos = [
	...Object.entries(rulesRaw)
		.filter(([grupo]) => !(grupo in excluidos))
		.flatMap(([, grupo]) => codicesDelGrupo(grupo)),
	...codicesDe(objetivosRaw),
];
const excluidosCodigos = Object.entries(rulesRaw)
	.filter(([grupo]) => grupo in excluidos)
	.flatMap(([, grupo]) => codicesDelGrupo(grupo));

// Solo lo que no decide nada del entrenamiento. El descanso y el
// esfuerzo los fija R-CAN-01, así que no faltan de la lista.
const sinRegla: Record<string, string> = {
	'RULE-PRESUPUESTO-CALENTAMIENTO-SEG': 'Vale cero: el recorte no lo suma.',
	'RULE-DESB-PORCENTAJE': 'Solo informa el desbalance en el resumen del alta.',
	'RULE-DESB-DURACION-SEMANAS': 'Solo informa el desbalance en el resumen del alta.',
	'RULE-AVISO-MEDICO-EDAD': 'Solo decide cuándo se muestra el aviso en el alta.',
};

describe('catálogo de reglas', () => {
	it('la lista REGLAS y los id del JSON son iguales, salvo las retiradas', () => {
		// R-SEL-03 y R-SEL-04 siguen en el tipo para leer sesiones y copias
		// antiguas, pero el motor ya no las produce ni están en el JSON.
		const vigentes = [...REGLAS].filter((id) => id !== 'R-SEL-03' && id !== 'R-SEL-04');
		expect(catalogoReglas.map((r) => r.id)).toEqual(vigentes);
	});

	it('cada regla trae grupo, si, entonces y parametros', () => {
		for (const regla of catalogoReglas) {
			expect(regla.grupo, regla.id).toBeTruthy();
			expect(regla.si, regla.id).toBeTruthy();
			expect(regla.entonces, regla.id).toBeTruthy();
			expect(Array.isArray(regla.parametros), regla.id).toBe(true);
		}
	});

	it('cada código de parametros existe en rules.json u objetivos.json', () => {
		for (const regla of catalogoReglas) {
			for (const codigo of regla.parametros) {
				expect(codigosExistentes.has(codigo), `${regla.id}: ${codigo}`).toBe(true);
			}
		}
	});

	it('cada código entre llaves está en los parametros de su regla', () => {
		for (const regla of catalogoReglas) {
			const citados = `${regla.si} ${regla.entonces}`.match(/\{RULE-[A-Z-]+\}/g) ?? [];
			for (const cita of citados) {
				expect(regla.parametros, `${regla.id}: ${cita}`).toContain(cita.slice(1, -1));
			}
		}
	});

	it('cada código RULE de parametros se cita entre llaves en el texto', () => {
		for (const regla of catalogoReglas) {
			const texto = `${regla.si} ${regla.entonces}`;
			for (const codigo of regla.parametros.filter((c) => c.startsWith('RULE-'))) {
				expect(texto, `${regla.id}: ${codigo}`).toContain(`{${codigo}}`);
			}
		}
	});

	it('el aviso médico del alta toma la edad de rules.json', () => {
		const pagina = readFileSync('src/routes/onboarding/datos/+page.svelte', 'utf-8');
		expect(rulesRaw.registro['RULE-AVISO-MEDICO-EDAD']).toBe(40);
		expect(pagina).toContain("rules.registro['RULE-AVISO-MEDICO-EDAD']");
		expect(pagina).not.toContain('>= 40');
	});

	it('todo código que el motor lee aparece en una regla o está explicado', () => {
		const enReglas = new Set(catalogoReglas.flatMap((r) => r.parametros));
		for (const codigo of leidos) {
			if (enReglas.has(codigo)) continue;
			expect(sinRegla, `${codigo} sin regla ni motivo`).toHaveProperty(codigo);
		}
		for (const codigo of Object.keys(sinRegla)) {
			expect(leidos, `${codigo} no lo lee el motor`).toContain(codigo);
			expect(enReglas.has(codigo), `${codigo} tiene regla y motivo a la vez`).toBe(false);
		}
		for (const codigo of excluidosCodigos) {
			expect(leidos, `${codigo} quedó dentro de la lista`).not.toContain(codigo);
		}
		for (const [grupo, motivo] of Object.entries(excluidos)) {
			expect(motivo, grupo).toBeTruthy();
		}
	});
});
