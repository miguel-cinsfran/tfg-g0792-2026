import { describe, it, expect } from 'vitest';
import {
	buscarSustituto,
	registrarZonasDolor,
	corregirZonasDolor,
	aplicarSustitucion,
	bloqueosVencidos,
	reactivarEjercicio,
} from './dolor';
import type { PerfilParaSustituto } from './dolor';
import { crearEstadoInicial } from './cierre';
import { aplicarSerieCompletada, pasarSiguienteEjercicio } from './serie';
import type { EjercicioPlanificado } from './schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { AHORA, DIA_MS, diasAntes } from '../../../tests/fixtures/ahora';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };

const catalogoReal = CatalogoSchema.parse(catalogoRaw).ejercicios;
const porIdReal = new Map(catalogoReal.map((e) => [e.id, e]));

function perfil(sobre: Partial<PerfilParaSustituto> = {}): PerfilParaSustituto {
	return {
		evaluacion_por_patron: {
			PUSH: 'principiante',
			PULL: 'principiante',
			LEGS: 'principiante',
			CORE: 'principiante',
		},
		zonas_dolor_preexistente: [],
		tiene_anclaje: true,
		...sobre,
	};
}

describe('buscarSustituto (ALG-06 paso 4)', () => {
	it('respeta el mapa de sustituciones del ejercicio primero', () => {
		const actual = ejercicioBase({
			id: 'ej-a',
			sustituciones: { hombros: 'ej-mapa' },
			zonas_involucradas: ['hombros'],
		});
		const mapa = ejercicioBase({ id: 'ej-mapa', zonas_involucradas: ['lumbar'] });
		// hay otro candidato por filtro, pero el mapa tiene prioridad
		const porFiltro = ejercicioBase({ id: 'ej-filtro', zonas_involucradas: ['lumbar'] });
		const r = buscarSustituto(actual, ['hombros'], [actual, mapa, porFiltro], [], perfil());
		expect(r?.id).toBe('ej-mapa');
	});

	it('salta el candidato del mapa si esta bloqueado y cae al filtro', () => {
		const actual = ejercicioBase({ id: 'ej-a', sustituciones: { hombros: 'ej-mapa' } });
		const mapa = ejercicioBase({ id: 'ej-mapa' });
		const porFiltro = ejercicioBase({ id: 'ej-filtro', zonas_involucradas: ['lumbar'] });
		const estados = [estadoBase({ ejercicio_id: 'ej-mapa', bloqueado: true })];
		const r = buscarSustituto(actual, ['hombros'], [actual, mapa, porFiltro], estados, perfil());
		expect(r?.id).toBe('ej-filtro');
	});

	it('ignora referencias colgadas del mapa (id inexistente en catalogo)', () => {
		const actual = ejercicioBase({ id: 'ej-a', sustituciones: { hombros: 'ej-no-existe' } });
		const porFiltro = ejercicioBase({ id: 'ej-filtro', zonas_involucradas: ['lumbar'] });
		const r = buscarSustituto(actual, ['hombros'], [actual, porFiltro], [], perfil());
		expect(r?.id).toBe('ej-filtro');
	});

	it('el filtro respeta patron, nivel, bloqueo y zonas', () => {
		const actual = ejercicioBase({ id: 'ej-a' });
		const otroPatron = ejercicioBase({ id: 'ej-patron', patron: 'SQUAT', zonas_involucradas: [] });
		const nivelAlto = ejercicioBase({
			id: 'ej-nivel',
			nivel_requerido: 'avanzado',
			zonas_involucradas: [],
		});
		const bloqueado = ejercicioBase({ id: 'ej-bloq', zonas_involucradas: [] });
		const tocaZona = ejercicioBase({ id: 'ej-zona', zonas_involucradas: ['hombros'] });
		const valido = ejercicioBase({ id: 'ej-ok', zonas_involucradas: ['lumbar'] });
		const estados = [estadoBase({ ejercicio_id: 'ej-bloq', bloqueado: true })];
		const r = buscarSustituto(
			actual,
			['hombros'],
			[actual, otroPatron, nivelAlto, bloqueado, tocaZona, valido],
			estados,
			perfil(),
		);
		expect(r?.id).toBe('ej-ok');
	});

	it('entre varios validos gana el de uso menos reciente', () => {
		const actual = ejercicioBase({ id: 'ej-a' });
		const reciente = ejercicioBase({ id: 'ej-reciente', zonas_involucradas: [] });
		const antiguo = ejercicioBase({ id: 'ej-antiguo', zonas_involucradas: [] });
		const estados = [
			estadoBase({ ejercicio_id: 'ej-reciente', fecha_ultimo_uso: diasAntes(1) }),
			estadoBase({ ejercicio_id: 'ej-antiguo', fecha_ultimo_uso: diasAntes(9) }),
		];
		const r = buscarSustituto(actual, ['hombros'], [actual, reciente, antiguo], estados, perfil());
		expect(r?.id).toBe('ej-antiguo');
	});

	it('devuelve null cuando el pool queda vacio (ALG-07)', () => {
		const actual = ejercicioBase({ id: 'ej-a' });
		expect(buscarSustituto(actual, ['hombros'], [actual], [], perfil())).toBeNull();
	});
});

// El candidato curado ya ocupa otro slot del plan (ej-020 es el slot
// PULL_H de la misma sesión UPPER) y es de otro patrón: cae al catálogo
// filtrado en vez de repetirse.
describe('buscarSustituto no elige un ejercicio que ya ocupa otro slot del plan', () => {
	it('rama del mapa curado: cae al catalogo filtrado si el candidato curado ya se trabajo', () => {
		const pullH = ejercicioBase({ id: 'ej-020', patron: 'PULL_H', zonas_involucradas: [] });
		const pullV = ejercicioBase({
			id: 'ej-030',
			patron: 'PULL_V',
			sustituciones: { muñecas: 'ej-020' },
			zonas_involucradas: [],
		});
		const alternativa = ejercicioBase({ id: 'ej-031', patron: 'PULL_V', zonas_involucradas: [] });
		const dosSlots: EjercicioPlanificado[] = [
			{ ejercicio_id: 'ej-020', series: 3, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
			{ ejercicio_id: 'ej-030', series: 4, reps_objetivo: 6, rir_objetivo: 2, descanso_segundos: 60 },
		];
		let sesion = crearEstadoInicial(dosSlots, 'UPPER', AHORA);
		sesion = aplicarSerieCompletada(sesion, 8, 2, AHORA);
		sesion = pasarSiguienteEjercicio(sesion, AHORA);

		const r = buscarSustituto(
			pullV,
			['muñecas'],
			[pullH, pullV, alternativa],
			[],
			perfil(),
			sesion.plan,
		);
		expect(r?.id).toBe('ej-031');

		// Aplicado el sustituto correcto, el cierre no funde las series
		// del slot ya trabajado con las del sustituido.
		sesion = aplicarSustitucion(sesion, { ...alternativa, regla: 'R-DOL-03' }, [], 'hipertrofia', AHORA);
		sesion = aplicarSerieCompletada(sesion, 6, 2, AHORA);
		expect(sesion.ejecutados).toHaveLength(2);
		expect(sesion.ejecutados[0]).toMatchObject({ ejercicio_id: 'ej-020', series_planificadas: 3 });
		expect(sesion.ejecutados[1]).toMatchObject({ ejercicio_id: 'ej-031', series_planificadas: 4 });
	});
});

describe('buscarSustituto no cruza de patron por el mapa curado', () => {
	it('el dead hang con dolor de muñecas no devuelve el remo de otro patron', () => {
		const remo = ejercicioBase({ id: 'ej-020', patron: 'PULL_H', zonas_involucradas: [] });
		const deadHang = ejercicioBase({
			id: 'ej-030',
			patron: 'PULL_V',
			sustituciones: { muñecas: 'ej-020' },
			zonas_involucradas: ['muñecas'],
		});
		const alternativa = ejercicioBase({
			id: 'ej-031',
			patron: 'PULL_V',
			zonas_involucradas: [],
		});
		const r = buscarSustituto(
			deadHang,
			['muñecas'],
			[remo, deadHang, alternativa],
			[],
			perfil(),
		);
		expect(r?.id).toBe('ej-031');
		expect(r?.patron).toBe('PULL_V');
	});

	it('sin alternativa del mismo patron devuelve null y la UI ofrece ALG-07', () => {
		const remo = ejercicioBase({ id: 'ej-020', patron: 'PULL_H', zonas_involucradas: [] });
		const deadHang = ejercicioBase({
			id: 'ej-030',
			patron: 'PULL_V',
			sustituciones: { muñecas: 'ej-020' },
			zonas_involucradas: ['muñecas'],
		});
		const r = buscarSustituto(deadHang, ['muñecas'], [remo, deadHang], [], perfil());
		expect(r).toBeNull();
	});

	it('un curado de otro patron armado en la prueba cae a la rama del catalogo', () => {
		const actual = ejercicioBase({
			id: 'ej-a',
			patron: 'PUSH_H',
			sustituciones: { hombros: 'ej-mapa' },
			zonas_involucradas: ['hombros'],
		});
		const mapa = ejercicioBase({ id: 'ej-mapa', patron: 'SQUAT', zonas_involucradas: [] });
		const porFiltro = ejercicioBase({ id: 'ej-filtro', patron: 'PUSH_H', zonas_involucradas: [] });
		const r = buscarSustituto(actual, ['hombros'], [actual, mapa, porFiltro], [], perfil());
		expect(r?.id).toBe('ej-filtro');
	});
});

describe('buscarSustituto no elige un ejercicio que ya ocupa otro slot del plan (rama del catalogo)', () => {
	it('rama del catalogo filtrado: no devuelve un candidato que ya ocupa otro slot', () => {
		const actual = ejercicioBase({ id: 'ej-a', zonas_involucradas: [] });
		const enOtroSlot = ejercicioBase({ id: 'ej-en-plan', zonas_involucradas: [] });
		const dosSlots: EjercicioPlanificado[] = [
			{ ejercicio_id: 'ej-en-plan', series: 3, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
			{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90 },
		];
		const r = buscarSustituto(
			actual,
			['hombros'],
			[actual, enOtroSlot],
			[],
			perfil(),
			dosSlots,
		);
		expect(r).toBeNull();
	});
});

// Los ejemplos del defecto se comprueban sobre el catálogo real: el mapa
// de sustituciones y el filtro tienen que descartar lo mismo.
describe('buscarSustituto con el catalogo real', () => {
	it('la sentadilla con dolor lumbar y de rodillas no devuelve la sentadilla a silla', () => {
		const actual = porIdReal.get('ej-040-squat-sentadilla')!;
		const r = buscarSustituto(actual, ['lumbar', 'rodillas'], catalogoReal, [], perfil());
		expect(r?.id).not.toBe('ej-041-squat-sentadilla-silla');
		expect(r).toBeNull();
	});

	it('la flexion estandar con lumbar marcada y rodillas declaradas no devuelve la flexion de rodillas', () => {
		const actual = porIdReal.get('ej-004-push-h-flexion-estandar')!;
		const r = buscarSustituto(
			actual,
			['lumbar'],
			catalogoReal,
			[],
			perfil({ zonas_dolor_preexistente: ['rodillas'] }),
		);
		expect(r?.id).not.toBe('ej-003-push-h-flexion-rodillas');
		expect(r?.id).toBe('ej-001-push-h-flexion-pared');
	});

	it('la plancha de rodillas con dolor de rodillas no devuelve la plancha', () => {
		const actual = porIdReal.get('ej-071-core-plancha-rodillas')!;
		const r = buscarSustituto(actual, ['rodillas'], catalogoReal, [], perfil());
		expect(r?.id).not.toBe('ej-070-core-plancha');
		expect(r).toBeNull();
	});
});

describe('buscarSustituto aplica el tope de exigencia y el equipo', () => {
	it('el nivel del grupo del perfil limita al sustituto', () => {
		const actual = ejercicioBase({
			id: 'ej-a', patron: 'SQUAT', nivel_requerido: 'intermedio', zonas_involucradas: [],
		});
		const intermedio = ejercicioBase({
			id: 'ej-b', patron: 'SQUAT', nivel_requerido: 'intermedio', zonas_involucradas: [],
		});
		const principiante = ejercicioBase({
			id: 'ej-c', patron: 'SQUAT', nivel_requerido: 'principiante', zonas_involucradas: [],
		});
		const r = buscarSustituto(
			actual,
			['hombros'],
			[actual, intermedio, principiante],
			[],
			perfil(),
		);
		expect(r?.id).toBe('ej-c');
	});

	it('el nivel del ejercicio que dolió limita al sustituto', () => {
		const actual = ejercicioBase({
			id: 'ej-a', nivel_requerido: 'principiante', zonas_involucradas: [],
		});
		const masDificil = ejercicioBase({
			id: 'ej-b', nivel_requerido: 'intermedio', zonas_involucradas: [],
		});
		const r = buscarSustituto(actual, ['hombros'], [actual, masDificil], [], perfil({
			evaluacion_por_patron: {
				PUSH: 'avanzado', PULL: 'avanzado', LEGS: 'avanzado', CORE: 'avanzado',
			},
		}));
		expect(r).toBeNull();
	});

	it('descarta progresiones directas y posteriores de la cadena', () => {
		const actual = ejercicioBase({
			id: 'ej-a', zonas_involucradas: [], sustituciones: { hombros: 'ej-b' }, progresion_id: 'ej-b',
		});
		const directa = ejercicioBase({ id: 'ej-b', zonas_involucradas: [], progresion_id: 'ej-c' });
		const posterior = ejercicioBase({ id: 'ej-c', zonas_involucradas: [] });
		const r = buscarSustituto(actual, ['hombros'], [actual, directa, posterior], [], perfil());
		expect(r).toBeNull();
	});

	it('sin anclaje salta el candidato del mapa que lo pide', () => {
		const actual = ejercicioBase({
			id: 'ej-a', sustituciones: { hombros: 'ej-con-anclaje' }, zonas_involucradas: [],
		});
		const conAnclaje = ejercicioBase({ id: 'ej-con-anclaje', requiere_anclaje: true, zonas_involucradas: [] });
		const sinAnclaje = ejercicioBase({ id: 'ej-sin-anclaje', zonas_involucradas: [] });
		const r = buscarSustituto(
			actual,
			['hombros'],
			[actual, conAnclaje, sinAnclaje],
			[],
			perfil({ tiene_anclaje: false }),
		);
		expect(r?.id).toBe('ej-sin-anclaje');
	});
});

function plan(): EjercicioPlanificado[] {
	return [
		{ ejercicio_id: 'ej-a', series: 3, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90 },
	];
}

describe('registrarZonasDolor', () => {
	it('crea la entrada si el dolor llega antes de la primera serie', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const s1 = registrarZonasDolor(s0, ['hombros', 'codos']);
		expect(s1.ejecutados).toHaveLength(1);
		expect(s1.ejecutados[0].series_completadas).toBe(0);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual(['hombros', 'codos']);
	});

	it('acumula zonas sin duplicar sobre una entrada con series hechas', () => {
		const s0 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, 3, AHORA);
		const s1 = registrarZonasDolor(registrarZonasDolor(s0, ['hombros']), ['hombros', 'lumbar']);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual(['hombros', 'lumbar']);
		expect(s1.ejecutados[0].series_completadas).toBe(1);
	});
});

// Al revisar las zonas y quitar una, el registro de la serie no puede
// quedar con la zona quitada: contradiría la razón del bloqueo.
// corregirZonasDolor corrige SOLO este reporte:
// quita lo que ya no confirma y agrega lo nuevo, sin tocar las zonas de
// reportes anteriores. El tercer caso es el que justifica la función.
describe('corregirZonasDolor', () => {
	it('quitar una zona deja solo la que sigue marcada', () => {
		const s0 = registrarZonasDolor(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), [
			'rodillas',
			'cadera',
		]);
		const s1 = corregirZonasDolor(s0, ['rodillas', 'cadera'], ['rodillas']);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual(['rodillas']);
	});

	it('quitar una y agregar otra a la vez deja el conjunto nuevo', () => {
		const s0 = registrarZonasDolor(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), [
			'rodillas',
			'cadera',
		]);
		const s1 = corregirZonasDolor(s0, ['rodillas', 'cadera'], ['rodillas', 'hombros']);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual(['rodillas', 'hombros']);
	});

	it('una zona de un reporte anterior no se borra', () => {
		// hombros vino de un reporte previo; cadera la agregó este reporte.
		const s0 = registrarZonasDolor(
			registrarZonasDolor(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), ['hombros']),
			['cadera'],
		);
		const s1 = corregirZonasDolor(s0, ['cadera'], []);
		expect(s1.ejecutados[0].zonas_dolor_reportadas).toEqual(['hombros']);
	});

	it('desde el descanso corrige el ejercicio de la última serie, no el que sigue', () => {
		const planEnBloque: EjercicioPlanificado[] = [
			{ ejercicio_id: 'ej-hecho', series: 1, reps_objetivo: 10, rir_objetivo: 2, descanso_segundos: 90, bloque: 0 },
			{ ejercicio_id: 'ej-sigue', series: 1, reps_objetivo: 8, rir_objetivo: 2, descanso_segundos: 90, bloque: 0 },
		];
		const enDescanso = aplicarSerieCompletada(
			crearEstadoInicial(planEnBloque, 'FULL_BODY', AHORA),
			10,
			3,
			AHORA,
		);
		expect(enDescanso.indice_ejercicio).toBe(1);
		const conZonas = registrarZonasDolor(enDescanso, ['rodillas', 'cadera'], true);
		const corregido = corregirZonasDolor(conZonas, ['rodillas', 'cadera'], ['rodillas'], true);
		expect(corregido.ejecutados.find((e) => e.ejercicio_id === 'ej-hecho')?.zonas_dolor_reportadas)
			.toEqual(['rodillas']);
		expect(corregido.ejecutados.find((e) => e.ejercicio_id === 'ej-sigue')?.zonas_dolor_reportadas)
			.toBeUndefined();
	});
});

describe('aplicarSustitucion (ALG-06 paso 5)', () => {
	it('reemplaza el slot actual heredando series, rir y descanso', () => {
		const s0 = aplicarSerieCompletada(crearEstadoInicial(plan(), 'FULL_BODY', AHORA), 10, 3, AHORA);
		const sustituto = ejercicioBase({ id: 'ej-sust', reps_iniciales: 6 });
		const s1 = aplicarSustitucion(s0, { ...sustituto, regla: 'R-DOL-03' }, [], 'hipertrofia', AHORA);
		expect(s1.plan[0]).toEqual({
			ejercicio_id: 'ej-sust',
			series: 3,
			reps_objetivo: 8,
			rir_objetivo: 2,
			descanso_segundos: 90,
			motivos: ['R-DOL-03', 'R-CAN-01', 'R-CAN-02', 'R-CAN-04'],
		});
		expect(s1.indice_serie).toBe(0);
		// lo ya hecho del ejercicio original se conserva en ejecutados
		expect(s1.ejecutados[0].ejercicio_id).toBe('ej-a');
	});

	it('toma las reps del estado del sustituto si existe', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const sustituto = ejercicioBase({ id: 'ej-sust', reps_iniciales: 6 });
		const estados = [estadoBase({ ejercicio_id: 'ej-sust', reps_objetivo: 12 })];
		const s1 = aplicarSustitucion(s0, { ...sustituto, regla: 'R-DOL-03' }, estados, 'hipertrofia', AHORA);
		expect(s1.plan[0].reps_objetivo).toBe(12);
	});

	it('un sustituto sin estado en fuerza entra con el tope del rango', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const sustituto = ejercicioBase({ id: 'ej-sust', reps_iniciales: 12 });
		const s1 = aplicarSustitucion(s0, { ...sustituto, regla: 'R-DOL-03' }, [], 'fuerza', AHORA);
		expect(s1.plan[0].reps_objetivo).toBe(6);
	});

	it('un sustituto en reintroduccion entra con la mitad del tope', () => {
		const s0 = crearEstadoInicial(plan(), 'FULL_BODY', AHORA);
		const estados = [estadoBase({
			ejercicio_id: 'ej-sust', reps_objetivo: 12, reintroduccion_sesiones_restantes: 2,
		})];
		const s1 = aplicarSustitucion(
			s0, { ...ejercicioBase({ id: 'ej-sust' }), regla: 'R-DOL-03' }, estados, 'fuerza', AHORA,
		);
		expect(s1.plan[0].reps_objetivo).toBe(3);
	});
});

describe('bloqueosVencidos (ALG-08)', () => {
	it('devuelve solo los bloqueos con fecha_revision vencida', () => {
		const estados = [
			estadoBase({
				ejercicio_id: 'ej-vencido',
				bloqueado: true,
				fecha_revision: AHORA - DIA_MS,
			}),
			estadoBase({ ejercicio_id: 'ej-hoy', bloqueado: true, fecha_revision: AHORA }),
			estadoBase({
				ejercicio_id: 'ej-futuro',
				bloqueado: true,
				fecha_revision: AHORA + DIA_MS,
			}),
			estadoBase({ ejercicio_id: 'ej-sin-fecha', bloqueado: true, fecha_revision: null }),
			estadoBase({ ejercicio_id: 'ej-libre', bloqueado: false, fecha_revision: AHORA - DIA_MS }),
		];
		expect(bloqueosVencidos(estados, AHORA).map((e) => e.ejercicio_id)).toEqual([
			'ej-vencido',
			'ej-hoy',
		]);
	});
});

describe('reactivarEjercicio (ALG-08 opcion a, reintroduccion gradual)', () => {
	it('limpia campos de bloqueo y setea reintroduccion_sesiones_restantes = REINTRO-SESIONES', () => {
		const bloqueado = estadoBase({
			ejercicio_id: 'ej-bloq',
			bloqueado: true,
			razon_bloqueo: 'Dolor en hombros',
			fecha_bloqueo: diasAntes(30),
			fecha_revision: diasAntes(-2),
		});
		const r = reactivarEjercicio(bloqueado);
		expect(r.bloqueado).toBe(false);
		expect(r.razon_bloqueo).toBeNull();
		expect(r.fecha_bloqueo).toBeNull();
		expect(r.fecha_revision).toBeNull();
		expect(r.reintroduccion_sesiones_restantes).toBe(2);
	});

	it('pisa cualquier valor previo de reintroduccion al reactivar (re-dolor)', () => {
		// Si reapareció dolor durante la reintroducción, el campo puede
		// haber quedado con un valor residual (1). Al reactivar, vuelve
		// a REINTRO-SESIONES=2, no acumula ni respeta el resto.
		const enReintro = estadoBase({
			ejercicio_id: 'ej-bloq',
			bloqueado: true,
			razon_bloqueo: 'Dolor en codos',
			fecha_bloqueo: diasAntes(15),
			fecha_revision: diasAntes(-2),
			reintroduccion_sesiones_restantes: 1,
		});
		const r = reactivarEjercicio(enReintro);
		expect(r.reintroduccion_sesiones_restantes).toBe(2);
	});

	it('no muta el estado recibido', () => {
		const bloqueado = estadoBase({
			ejercicio_id: 'ej-bloq',
			bloqueado: true,
			razon_bloqueo: 'Dolor en hombros',
			fecha_bloqueo: diasAntes(30),
			fecha_revision: diasAntes(-2),
		});
		const copia = { ...bloqueado };
		reactivarEjercicio(bloqueado);
		expect(bloqueado).toEqual(copia);
	});
});
