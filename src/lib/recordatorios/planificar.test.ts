// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { planificar, type DatosPlanificar } from './planificar';
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { AHORA } from '../../../tests/fixtures/ahora';
import { M } from '$lib/mensajes/ui';
import { inicioDia, inicioSemana } from '$lib/motor/racha';
import type { Perfil, SesionCompletada } from '$lib/motor/schema';

const HORA = '18:00';
const DIAS = [1, 3, 5];
const TODOS_LOS_DIAS = [1, 2, 3, 4, 5, 6, 7];

function momento(dia: number, hora = 12): number {
	return new Date(2026, 5, dia, hora, 0, 0).getTime();
}

function en(dia: number, hora = 18): number {
	return new Date(2026, 5, dia, hora, 0, 0).getTime();
}

function sesion(dia: number, canceladaPorDolor = false): SesionCompletada {
	return sesionBase({ id: `s-${dia}-${canceladaPorDolor}`, fecha: en(dia, 10), cancelada_por_dolor: canceladaPorDolor });
}

function datos(overrides: Partial<DatosPlanificar> = {}): DatosPlanificar {
	return {
		ahora: AHORA,
		dias: DIAS,
		hora: HORA,
		historial: [],
		perfil: perfilBase({ nombre: '' }),
		sesionSinTerminar: false,
		kinSeMuestra: true,
		avisarRacha: true,
		ultimaRacha: null,
		...overrides,
	};
}

// Tres días completos la semana anterior para que la racha sea de una semana.
function historialConRacha(): SesionCompletada[] {
	return [sesion(1), sesion(3), sesion(5)];
}

function diaDe(aviso: { cuando: Date }): number {
	return inicioDia(aviso.cuando.getTime());
}

describe('planificar: reglas de P4', () => {
	it('hoy ya entrenado se salta y el día siguiente queda intacto', () => {
		const avisos = planificar(datos({ ahora: momento(10, 12), dias: TODOS_LOS_DIAS, historial: [sesion(10)] }));
		expect(avisos.find((a) => a.id === 100)).toBeUndefined();
		const siguiente = avisos.find((a) => a.id === 101);
		expect(siguiente?.cuando.getTime()).toBe(en(11));
		expect(siguiente?.titulo).toBe(M.recordatorios.notificaciones.dia.titulo);
	});

	it('sesión sin terminar salta hoy y deja el día siguiente', () => {
		const avisos = planificar(datos({ ahora: momento(10, 12), dias: TODOS_LOS_DIAS, sesionSinTerminar: true }));
		expect(avisos.find((a) => a.id === 100)).toBeUndefined();
		expect(avisos.find((a) => a.id === 101)?.cuando.getTime()).toBe(en(11));
	});

	it('interrupción por dolor hoy salta hoy y deja el día siguiente', () => {
		const avisos = planificar(datos({
			ahora: momento(10, 12),
			dias: TODOS_LOS_DIAS,
			historial: [sesion(10, true)],
		}));
		expect(avisos.find((a) => a.id === 100)).toBeUndefined();
		expect(avisos.find((a) => a.id === 101)?.cuando.getTime()).toBe(en(11));
	});

	it('semana completa salta el resto de la semana y deja el día siguiente', () => {
		const avisos = planificar(datos({
			ahora: momento(10, 12),
			dias: TODOS_LOS_DIAS,
			historial: [sesion(8), sesion(9), sesion(10)],
		}));
		for (const id of [100, 101, 102, 103, 104]) {
			expect(avisos.find((a) => a.id === id)).toBeUndefined();
		}
		const siguiente = avisos.find((a) => a.id === 105);
		expect(siguiente?.cuando.getTime()).toBe(en(15));
	});

	it('una hora que ya pasó se salta sin tocar los días siguientes', () => {
		const avisos = planificar(datos({ ahora: momento(10, 19), dias: TODOS_LOS_DIAS }));
		expect(avisos.find((a) => a.id === 100)).toBeUndefined();
		expect(avisos.find((a) => a.id === 101)?.cuando.getTime()).toBe(en(11));
	});
});

describe('planificar: sin días elegidos', () => {
	it('no programa nada, ni de día, ni de racha, ni de racha perdida, ni el último', () => {
		expect(planificar(datos({
			ahora: momento(12, 10),
			dias: [],
			historial: historialConRacha(),
		}))).toEqual([]);
	});
});

describe('planificar: racha en riesgo (P5)', () => {
	const viernes = momento(12, 10);

	it('viernes sin sesiones con racha de una semana avisa que faltan 3 sesiones y hay 3 días', () => {
		const avisos = planificar(datos({
			ahora: viernes,
			dias: [1],
			historial: historialConRacha(),
		}));
		const racha = avisos.find((a) => a.clase === 'racha');
		expect(racha?.id).toBe(100);
		expect(racha?.cuando.getTime()).toBe(en(12));
		expect(racha?.titulo).toBe('Racha de 1 semana');
		expect(racha?.cuerpo).toBe('Nos faltan 3 sesiones y hay 3 días, contando hoy. ¡Llegamos!');
	});

	it('sábado con una sesión avisa que faltan 2 sesiones y hay 2 días', () => {
		const avisos = planificar(datos({
			ahora: momento(13, 10),
			dias: [1],
			historial: [...historialConRacha(), sesion(12)],
		}));
		const racha = avisos.find((a) => a.clase === 'racha');
		expect(racha?.id).toBe(100);
		expect(racha?.cuerpo).toBe('Nos faltan 2 sesiones y hay 2 días, contando hoy. ¡Llegamos!');
	});

	it('domingo con dos sesiones avisa que falta 1 sesión y hoy es el último día', () => {
		const avisos = planificar(datos({
			ahora: momento(14, 10),
			dias: [1],
			historial: [...historialConRacha(), sesion(12), sesion(13)],
		}));
		const racha = avisos.find((a) => a.clase === 'racha');
		expect(racha?.id).toBe(100);
		expect(racha?.cuerpo).toBe('Nos falta 1 sesión y hoy es el último día. ¡Llegamos!');
	});

	it('sin posibilidad de salvar la semana no sale racha', () => {
		const avisos = planificar(datos({
			ahora: momento(14, 10),
			dias: [1],
			historial: historialConRacha(),
		}));
		expect(avisos.some((a) => a.clase === 'racha')).toBe(false);
	});

	it('sin racha de una semana no sale racha', () => {
		const avisos = planificar(datos({ ahora: viernes, dias: [1], historial: [] }));
		expect(avisos.some((a) => a.clase === 'racha')).toBe(false);
	});

	it('con avisarRacha desactivado no sale racha', () => {
		const avisos = planificar(datos({
			ahora: viernes,
			dias: [1],
			historial: historialConRacha(),
			avisarRacha: false,
		}));
		expect(avisos.some((a) => a.clase === 'racha')).toBe(false);
	});

	it('una semana con sesión interrumpida por dolor nunca da racha', () => {
		const avisos = planificar(datos({
			ahora: viernes,
			dias: [1],
			historial: [...historialConRacha(), sesion(11, true)],
		}));
		expect(avisos.some((a) => a.clase === 'racha')).toBe(false);
	});

	it('en la misma semana no sale dos veces, pero sí en la siguiente', () => {
		const primera = planificar(datos({
			ahora: viernes,
			dias: [1],
			historial: historialConRacha(),
		})).find((a) => a.clase === 'racha');
		expect(primera).toBeDefined();

		const sabado = planificar(datos({
			ahora: momento(13, 10),
			dias: [1],
			historial: historialConRacha(),
			ultimaRacha: en(12),
		}));
		expect(sabado.some((a) => a.clase === 'racha')).toBe(false);

		const semanaCompleta = [...historialConRacha(), sesion(8), sesion(10), sesion(12)];
		const siguiente = planificar(datos({
			ahora: momento(15, 10),
			dias: [1],
			historial: semanaCompleta,
		}));
		const rachaSiguiente = siguiente.find((a) => a.clase === 'racha');
		expect(rachaSiguiente?.cuando.getTime()).toBe(en(19));
		expect(siguiente.some((a) => a.clase === 'racha' && inicioSemana(a.cuando.getTime()) === inicioSemana(momento(15)))).toBe(true);
	});

	it('con la semana en curso completa calcula el riesgo de la semana siguiente', () => {
		const avisos = planificar(datos({
			ahora: momento(14, 10),
			dias: [1],
			historial: [...historialConRacha(), sesion(8), sesion(10), sesion(12)],
		}));
		const rachaSiguiente = avisos.find((a) => a.clase === 'racha');
		expect(rachaSiguiente?.cuando.getTime()).toBe(en(19));
	});

	it('el día elegido que coincide con el de racha da uno solo, el de racha', () => {
		const avisos = planificar(datos({
			ahora: viernes,
			dias: [5],
			historial: historialConRacha(),
		}));
		const delDia = avisos.filter((a) => a.id === 100);
		expect(delDia).toHaveLength(1);
		expect(delDia[0].clase).toBe('racha');
	});

	it('con Kin quitado la racha no habla como Kin', () => {
		const avisos = planificar(datos({
			ahora: viernes,
			dias: [1],
			historial: historialConRacha(),
			kinSeMuestra: false,
		}));
		expect(avisos.find((a) => a.clase === 'racha')?.cuerpo).toBe(
			'Te faltan 3 sesiones y hay 3 días, contando hoy.'
		);
	});
});

describe('planificar: racha perdida (P5b)', () => {
	it('sale el lunes siguiente a las 18:00 con la racha de la semana anterior', () => {
		const avisos = planificar(datos({
			ahora: momento(12, 10),
			dias: [1],
			historial: historialConRacha(),
		}));
		const perdida = avisos.find((a) => a.clase === 'perdida');
		expect(perdida?.cuando.getTime()).toBe(en(15));
		expect(perdida?.titulo).toBe('Se cortó tu racha de 1 semana');
		expect(perdida?.cuerpo).toBe('La semana pasada no llegamos. Hoy empieza otra. ¿Vamos por una racha nueva?');
	});

	it('con nombre de Kin lo incluye y sin Kin no habla como Kin', () => {
		const conNombre = planificar(datos({
			ahora: momento(12, 10),
			dias: [1],
			historial: historialConRacha(),
			perfil: perfilBase({ nombre: 'Ana' }),
		})).find((a) => a.clase === 'perdida');
		expect(conNombre?.cuerpo).toBe('La semana pasada no llegamos, Ana. Hoy empieza otra. ¿Vamos por una racha nueva?');

		const sinKin = planificar(datos({
			ahora: momento(12, 10),
			dias: [1],
			historial: historialConRacha(),
			kinSeMuestra: false,
		})).find((a) => a.clase === 'perdida');
		expect(sinKin?.cuerpo).toBe('La semana pasada no completaste tus sesiones. Hoy puedes empezar una racha nueva.');
	});

	it('no sale si la semana en curso se completa', () => {
		const avisos = planificar(datos({
			ahora: momento(14, 10),
			dias: [1],
			historial: [...historialConRacha(), sesion(8), sesion(10), sesion(12)],
		}));
		expect(avisos.some((a) => a.clase === 'perdida')).toBe(false);
	});

	it('no sale sin racha previa de una semana o más', () => {
		const avisos = planificar(datos({ ahora: momento(12, 10), dias: [1], historial: [] }));
		expect(avisos.some((a) => a.clase === 'perdida')).toBe(false);
	});

	it('no sale si en la semana hubo una sesión interrumpida por dolor', () => {
		const avisos = planificar(datos({
			ahora: momento(12, 10),
			dias: [1],
			historial: [...historialConRacha(), sesion(11, true)],
		}));
		expect(avisos.some((a) => a.clase === 'perdida')).toBe(false);
	});

	it('no sale al abrir la app ya en la semana nueva', () => {
		const avisos = planificar(datos({
			ahora: momento(15, 10),
			dias: [1],
			historial: historialConRacha(),
		}));
		expect(avisos.some((a) => a.clase === 'perdida')).toBe(false);
	});

	it('con avisarRacha desactivado no sale', () => {
		const avisos = planificar(datos({
			ahora: momento(12, 10),
			dias: [1],
			historial: historialConRacha(),
			avisarRacha: false,
		}));
		expect(avisos.some((a) => a.clase === 'perdida')).toBe(false);
	});

	it('si el lunes coincide con un día elegido sale uno solo, el de perdida', () => {
		const avisos = planificar(datos({
			ahora: momento(12, 10),
			dias: [1],
			historial: historialConRacha(),
		}));
		const delLunes = avisos.filter((a) => a.cuando.getTime() === en(15));
		expect(delLunes).toHaveLength(1);
		expect(delLunes[0].clase).toBe('perdida');
	});
});

describe('planificar: día 14, textos y hora local', () => {
	it('el día 14 es siempre el último y no hay ninguno después', () => {
		const avisos = planificar(datos({ ahora: AHORA, dias: [1] }));
		const ultimo = avisos.find((a) => a.id === 114);
		expect(ultimo?.clase).toBe('ultimo');
		expect(ultimo?.cuando.getTime()).toBe(en(24));
		expect(ultimo?.titulo).toBe('Cuando quieras volver');
		expect(ultimo?.cuerpo).toBe(
			'Hace dos semanas que no nos vemos. Cuando vuelvas, empezamos suave. No te aviso más hasta que abras la app.'
		);
		expect(avisos.some((a) => a.id > 114)).toBe(false);
	});

	it('sin Kin el último no habla como Kin y el de día usa la duración del plan', () => {
		const avisos = planificar(datos({
			ahora: AHORA,
			dias: [3],
			kinSeMuestra: false,
			perfil: perfilBase({ duracion_sesion_min: 45 }),
		}));
		expect(avisos.find((a) => a.clase === 'dia')?.cuerpo).toBe(
			'Tu sesión está lista. Dura hasta 45 minutos.'
		);
		expect(avisos.find((a) => a.clase === 'ultimo')?.cuerpo).toBe(
			'Hace dos semanas que no abres la app. Cuando vuelvas, la cantidad es menor. No hay más recordatorios hasta que la abras.'
		);
	});

	it('los cuerpos de Kin rotan por día corrido y sin nombre quedan enteros', () => {
		const cuerpos = [10, 11, 12].map((dia) =>
			planificar(datos({ ahora: momento(dia, 12), dias: [3, 4, 5] })).find((a) => a.clase === 'dia')?.cuerpo
		);
		expect(new Set(cuerpos).size).toBe(3);
		expect(cuerpos.some((c) => c?.includes('¿Vamos?'))).toBe(true);
	});

	it('con nombre de Kin la frase lo incluye', () => {
		const perfil: Perfil = perfilBase({ nombre: 'Ana' });
		const aviso = planificar(datos({
			ahora: momento(10, 12),
			dias: [3],
			perfil,
		})).find((a) => a.clase === 'dia');
		expect(aviso?.cuerpo).toContain('Ana');
	});

	it('a lo largo de dos semanas con cambio de hora la hora local no se corre', () => {
		const antesDelCambio = new Date(2026, 2, 27, 12, 0, 0).getTime();
		const avisos = planificar(datos({
			ahora: antesDelCambio,
			dias: TODOS_LOS_DIAS,
			historial: [],
		}));
		expect(avisos.length).toBeGreaterThan(5);
		for (const aviso of avisos) {
			expect(aviso.cuando.getHours()).toBe(18);
			expect(aviso.cuando.getMinutes()).toBe(0);
		}
	});
});

describe('planificar: propiedad general', () => {
	it('nunca hay dos en el mismo día, ninguno fuera de rango ni ids repetidos', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 0, max: 14 }),
				fc.integer({ min: 0, max: 23 }),
				fc.integer({ min: 2, max: 5 }),
				fc.array(fc.integer({ min: 1, max: 7 }), { maxLength: 7 }),
				fc.constantFrom('00:00', '06:30', '12:00', '18:00', '23:59'),
				fc.integer({ min: 0, max: 16 }),
				fc.boolean(),
				fc.boolean(),
				(offset, horaActual, diasSemana, diasElegidos, hora, sesionesAtras, conDolor, kin) => {
					const ahora = new Date(2026, 5, 10 + offset, horaActual, 0, 0).getTime();
					const historial: SesionCompletada[] = Array.from({ length: sesionesAtras }, (_, i) =>
						sesionBase({
							id: `s-${i}`,
							fecha: momento(10 + offset - i, 10),
							cancelada_por_dolor: conDolor && i === 0,
						})
					);
					const avisos = planificar(datos({
						ahora,
						dias: diasElegidos,
						hora,
						historial,
						perfil: perfilBase({ dias_semana: diasSemana }),
						kinSeMuestra: kin,
						ultimaRacha: null,
					}));
					if (diasElegidos.length === 0) {
						expect(avisos).toEqual([]);
						return;
					}
					const diasVistos = new Set<number>();
					const idsVistos = new Set<number>();
					for (const aviso of avisos) {
						const dia = diaDe(aviso);
						expect(diasVistos.has(dia)).toBe(false);
						diasVistos.add(dia);
						expect(idsVistos.has(aviso.id)).toBe(false);
						idsVistos.add(aviso.id);
						expect(aviso.cuando.getTime()).toBeGreaterThanOrEqual(ahora);
						expect(dia).toBeLessThanOrEqual(inicioDia(ahora + 14 * 86_400_000));
						expect(aviso.id).toBe(100 + Math.round((dia - inicioDia(ahora)) / 86_400_000));
					}
				}
			),
			{ numRuns: 120 }
		);
	});
});
