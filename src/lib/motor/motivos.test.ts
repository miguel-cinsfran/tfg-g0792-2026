// @vitest-environment jsdom
// Con las mismas entradas el plan no cambia, campo por campo, sin contar
// `motivos`.

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buscarSustituto } from './dolor';
import type { PerfilParaSustituto } from './dolor';
import {
	decisionesDelGenerador,
	desgloseDeCantidad,
	motivosDeCantidad,
	motivosDeTiempo,
	motivosDelSustituto,
} from './motivos';
import { construirPerfil } from '$lib/onboarding/finalizar';
import { generarSesion } from '$lib/motor/generador';
import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import type { EjercicioPlanificado, EstadoEjercicio, Objetivo, Perfil, SesionCompletada, TipoSesion } from '$lib/motor/schema';
import { estadoOnboardingCompleto } from '../../../tests/fixtures/onboarding-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;

function hash(texto: string): string {
	let h = 2166136261;
	for (let i = 0; i < texto.length; i++) {
		h ^= texto.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return (h >>> 0).toString(16);
}

function sinMotivos(p: EjercicioPlanificado) {
	return {
		ejercicio_id: p.ejercicio_id,
		series: p.series,
		reps_objetivo: p.reps_objetivo,
		rir_objetivo: p.rir_objetivo,
		descanso_segundos: p.descanso_segundos,
	};
}

interface Caso {
	perfil: Perfil;
	estados: EstadoEjercicio[];
	historial: SesionCompletada[];
	tipo: TipoSesion;
}

function matrix(): Caso[] {
	const casos: Caso[] = [];
	const objetivos: Objetivo[] = ['fuerza', 'hipertrofia', 'resistencia'];
	const minutos = [20, 30, 45];
	for (let i = 0; i < objetivos.length; i++) {
		const objetivo = objetivos[i];
		const perfil: Perfil = {
			...construirPerfil(
				estadoOnboardingCompleto({
					objetivo,
					dias_semana: i === 0 ? 2 : i === 1 ? 4 : 5,
					duracion_sesion_min: minutos[i],
					tiene_anclaje: i !== 0,
					zonas_dolor_preexistente: i === 2 ? ['muñecas'] : [],
					reps_push: 10 + i,
					reps_pull: 6 + i,
					reps_legs: 20 + i,
					segundos_core: 30 + i,
				}),
				AHORA,
			).perfil,
			id: 1,
		};
		const estados: EstadoEjercicio[] = [
			estadoBase({
				ejercicio_id: 'ej-001-push-h-flexion-pared',
				fecha_ultimo_uso: AHORA - DIA_MS,
				reps_objetivo: 10,
			}),
			estadoBase({
				ejercicio_id: 'ej-020-pull-h-remo',
				fecha_ultimo_uso: AHORA - 2 * DIA_MS,
				reintroduccion_sesiones_restantes: 2,
				reps_objetivo: 8,
			}),
		];
		const historial: SesionCompletada[] = [
			sesionBase({
				id: `historial-${i}-1`,
				fecha: AHORA - DIA_MS,
				ejercicios: [
					{
						ejercicio_id: 'ej-001-push-h-flexion-pared',
						series_planificadas: 3,
						series_completadas: 3,
						reps_planificadas: 10,
						reps_reales: [10, 10, 10],
						rir_declarado: [3, 3, 3],
						zonas_dolor_reportadas: [],
					},
				],
			}),
			sesionBase({ id: `historial-${i}-2`, fecha: AHORA - 2 * DIA_MS }),
		];
		for (const tipo of ['FULL_BODY', 'UPPER', 'LOWER'] as const) {
			casos.push({ perfil, estados, historial, tipo });
		}
	}
	return casos;
}

describe('P6: el plan no cambia con la trazabilidad', () => {
	beforeAll(() => establecerCatalogo(catalogo));
	afterAll(() => establecerCatalogo([]));

	it('el resumen de una matriz fija sigue siendo el mismo', () => {
		const resumen = matrix().map((caso) => {
			const resultado = generarSesion(
				caso.tipo,
				caso.perfil,
				catalogo,
				caso.estados,
			);
			return {
				plan: resultado.plan.map(sinMotivos),
				patrones_sin_pool: resultado.patrones_sin_pool,
				patrones_fuera_del_plan: resultado.patrones_fuera_del_plan,
			};
		});
		expect(hash(JSON.stringify(resumen))).toBe('503fc37d');
	});
});

describe('R-SEL-01 solo cuando la variedad descartó a alguien', () => {
	function vista() {
		return obtenerVistaPrevia(perfilBase(), [], null, catalogo);
	}

	it('sin historial ningún ejercicio lleva R-SEL-01 y todos tienen selección', () => {
		const resultado = vista();
		expect(resultado.plan.length).toBeGreaterThan(0);
		for (const item of resultado.plan) {
			expect(item.motivos).not.toContain('R-SEL-01');
			expect(item.motivos?.some((m) => m.startsWith('R-SEL-'))).toBe(true);
		}
	});

	it('con una sesión previa que usó un candidato, el lugar sigue usando su variante actual', () => {
		const usado = vista().plan[0].ejercicio_id;
		const resultado = obtenerVistaPrevia(perfilBase(), [], null, catalogo);
		const patron = catalogo.find((e) => e.id === usado)!.patron;
		const delLugar = resultado.plan.filter(
			(p) => catalogo.find((e) => e.id === p.ejercicio_id)?.patron === patron,
		);
		expect(delLugar.length).toBeGreaterThan(0);
		expect(delLugar[0].ejercicio_id).toBe(usado);
		expect(delLugar[0].motivos).toContain('R-SEL-08');
		for (const item of resultado.plan) {
			if (catalogo.find((e) => e.id === item.ejercicio_id)?.patron === patron) continue;
			expect(item.motivos).not.toContain('R-SEL-01');
		}
	});
});

describe('motivos de cantidad', () => {
	const ejercicio = ejercicioBase({ id: 'ej-a', reps_iniciales: 10 });

	it('sin uso previo sale R-CAN-02, con estado sale R-CAN-03', () => {
		expect(motivosDeCantidad(undefined, ejercicio, 'hipertrofia')).toEqual(['R-CAN-01', 'R-CAN-02']);
		const usado = estadoBase({ ejercicio_id: 'ej-a', reps_objetivo: 10 });
		expect(motivosDeCantidad(usado, ejercicio, 'hipertrofia')).toEqual(['R-CAN-01', 'R-CAN-03']);
	});

	it('R-CAN-04 sale solo cuando el limite cambia la cantidad', () => {
		const dentro = estadoBase({ ejercicio_id: 'ej-a', reps_objetivo: 10 });
		const fuera = estadoBase({ ejercicio_id: 'ej-a', reps_objetivo: 40 });
		expect(motivosDeCantidad(dentro, ejercicio, 'hipertrofia')).not.toContain('R-CAN-04');
		expect(motivosDeCantidad(fuera, ejercicio, 'hipertrofia')).toContain('R-CAN-04');
	});

	it('R-CAN-05 sale solo en reintroducción', () => {
		const reducido = estadoBase({
			ejercicio_id: 'ej-a', reps_objetivo: 10, reintroduccion_sesiones_restantes: 2,
		});
		expect(motivosDeCantidad(reducido, ejercicio, 'hipertrofia')).toContain('R-CAN-05');
		expect(motivosDeCantidad(undefined, ejercicio, 'hipertrofia')).not.toContain('R-CAN-05');
		expect(desgloseDeCantidad(reducido, ejercicio, 'hipertrofia').reduccion).toBe(true);
	});
});

describe('motivos de tiempo', () => {
	it('R-TIE-01 sale solo si perdió series', () => {
		expect(motivosDeTiempo(false, 'baja', 'fuerza')).toEqual([]);
		expect(motivosDeTiempo(true, 'baja', 'fuerza')).toEqual(['R-TIE-01']);
	});

	it('R-TIE-02 sale solo en fuerza con prioridad alta', () => {
		expect(motivosDeTiempo(true, 'alta', 'fuerza')).toEqual(['R-TIE-01', 'R-TIE-02']);
		expect(motivosDeTiempo(true, 'alta', 'hipertrofia')).toEqual(['R-TIE-01']);
	});

	it('R-TIE-03 nace por cada ejercicio quitado por tiempo', () => {
		expect(decisionesDelGenerador([], [], [])).toEqual([]);
		expect(decisionesDelGenerador([], [], [{ patron: 'CORE' }])).toEqual([
			{ regla: 'R-TIE-03', patron: 'CORE' },
		]);
	});
});

describe('decisiones de los lugares sin plan', () => {
	it('causa permanente da R-ELE-08, causa pasajera da R-ELE-09 y la elección da R-ELE-10', () => {
		expect(decisionesDelGenerador([], ['PULL_V'], [])).toEqual([
			{ regla: 'R-ELE-08', patron: 'PULL_V' },
		]);
		expect(decisionesDelGenerador(['PULL_H'], [], [])).toEqual([
			{ regla: 'R-ELE-09', patron: 'PULL_H' },
		]);
		expect(decisionesDelGenerador([], [], [], ['PUSH_H'])).toEqual([
			{ regla: 'R-ELE-10', patron: 'PUSH_H' },
		]);
		expect(decisionesDelGenerador([], [], [])).toEqual([]);
	});
});

describe('motivos del sustituto', () => {
	const ejercicio = ejercicioBase({ id: 'ej-sust', reps_iniciales: 10 });
	const perfil: PerfilParaSustituto = {
		evaluacion_por_patron: {
			PUSH: 'principiante', PULL: 'principiante', LEGS: 'principiante', CORE: 'principiante',
		},
		zonas_dolor_preexistente: [],
		tiene_anclaje: true,
	};

	it('R-DOL-02 para el curado y R-DOL-03 para el del catálogo', () => {
		expect(motivosDelSustituto('R-DOL-02', undefined, ejercicio, 'hipertrofia')).toEqual([
			'R-DOL-02', 'R-CAN-01', 'R-CAN-02',
		]);
		const estado = estadoBase({ ejercicio_id: 'ej-sust', reps_objetivo: 10 });
		expect(motivosDelSustituto('R-DOL-03', estado, ejercicio, 'hipertrofia')).toEqual([
			'R-DOL-03', 'R-CAN-01', 'R-CAN-03',
		]);
	});

	it('el curado del mapa sale con R-DOL-02', () => {
		const actual = ejercicioBase({
			id: 'ej-a', sustituciones: { hombros: 'ej-mapa' }, zonas_involucradas: ['hombros'],
		});
		const mapa = ejercicioBase({ id: 'ej-mapa', zonas_involucradas: ['lumbar'] });
		const r = buscarSustituto(actual, ['hombros'], [actual, mapa], [], perfil);
		expect(r?.id).toBe('ej-mapa');
		expect(r?.regla).toBe('R-DOL-02');
	});

	it('el buscado en el catálogo sale con R-DOL-03', () => {
		const actual = ejercicioBase({ id: 'ej-a', sustituciones: { hombros: 'ej-no-existe' } });
		const otro = ejercicioBase({ id: 'ej-otro', zonas_involucradas: ['lumbar'] });
		const r = buscarSustituto(actual, ['hombros'], [actual, otro], [], perfil);
		expect(r?.id).toBe('ej-otro');
		expect(r?.regla).toBe('R-DOL-03');
		expect(buscarSustituto(actual, ['hombros'], [actual], [], perfil)).toBeNull();
	});
});

describe('motivos en el plan generado', () => {
	it('cada ejercicio trae selección y cantidad, y el resultado dice los patrones fuera', () => {
		const perfil = perfilBase({ nivel_experiencia: 'intermedio', dias_semana: 4, tiene_anclaje: false });
		const resultado = generarSesion('UPPER', perfil, catalogo, []);
		expect(resultado.plan.length).toBeGreaterThan(0);
		for (const item of resultado.plan) {
			expect(item.motivos).toContain('R-CAN-01');
			expect(
				item.motivos?.some((m) => m.startsWith('R-SEL-')),
				`${item.ejercicio_id} sin motivo de selección`,
			).toBe(true);
		}
		expect(resultado.decisiones).toContainEqual({ regla: 'R-ELE-08', patron: 'PULL_H' });
	});

	it('el recorte por tiempo deja R-TIE-03 en las decisiones cuando no baja series', () => {
		const perfil = perfilBase({ objetivo: 'fuerza', duracion_sesion_min: 20 });
		const resultado = generarSesion('FULL_BODY', perfil, catalogo, []);
		const conTiempo = resultado.plan.flatMap((p) => p.motivos ?? []);
		expect(conTiempo).not.toContain('R-TIE-01');
		expect(resultado.decisiones.some((d) => d.regla === 'R-TIE-03')).toBe(true);
	});
});
