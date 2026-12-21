import { describe, it, expect, beforeEach } from 'vitest';
import { popularCatalogo } from './cargar';
import { obtenerEjercicio } from './consultas';

const ejercicioPushH = {
	id: 'fixture-001',
	nombre: 'Flexion pared',
	patron: 'PUSH_H' as const,
	nivel_requerido: 'principiante' as const,
	zonas_involucradas: ['hombros' as const, 'codos' as const, 'muñecas' as const],
	reps_iniciales: 10,
	requiere_anclaje: false,
	progresion_id: null,
	regresion_id: null,
	sustituciones: {},
	descripcion: {
		posicion_inicial: ['a'],
		ejecucion: ['b'],
		referencias_propioceptivas: ['c'],
		errores_comunes: ['d'],
	},
};

const ejercicioPushV = {
	id: 'fixture-002',
	nombre: 'Pike push-up',
	patron: 'PUSH_V' as const,
	nivel_requerido: 'principiante' as const,
	zonas_involucradas: ['hombros' as const, 'codos' as const, 'muñecas' as const, 'cuello' as const],
	reps_iniciales: 6,
	requiere_anclaje: false,
	progresion_id: null,
	regresion_id: null,
	sustituciones: { muñecas: 'fixture-001' },
	descripcion: {
		posicion_inicial: ['a'],
		ejecucion: ['b'],
		referencias_propioceptivas: ['c'],
		errores_comunes: ['d'],
	},
};

const ejercicioCoreAntiExt = {
	id: 'fixture-003',
	nombre: 'Plancha',
	patron: 'CORE' as const,
	subpatron: 'ANTI_EXTENSION' as const,
	nivel_requerido: 'principiante' as const,
	zonas_involucradas: ['lumbar' as const, 'hombros' as const],
	reps_iniciales: 20,
	requiere_anclaje: false,
	progresion_id: null,
	regresion_id: null,
	sustituciones: {},
	descripcion: {
		posicion_inicial: ['a'],
		ejecucion: ['b'],
		referencias_propioceptivas: ['c'],
		errores_comunes: ['d'],
	},
};

const ejercicioCoreRot = {
	id: 'fixture-004',
	nombre: 'Plancha lateral',
	patron: 'CORE' as const,
	subpatron: 'ANTI_ROTATION' as const,
	nivel_requerido: 'intermedio' as const,
	zonas_involucradas: ['hombros' as const],
	reps_iniciales: 15,
	requiere_anclaje: false,
	progresion_id: null,
	regresion_id: null,
	sustituciones: {},
	descripcion: {
		posicion_inicial: ['a'],
		ejecucion: ['b'],
		referencias_propioceptivas: ['c'],
		errores_comunes: ['d'],
	},
};

const ejercicioCoreSinSubpatron = {
	id: 'fixture-006',
	nombre: 'Core generico',
	patron: 'CORE' as const,
	nivel_requerido: 'principiante' as const,
	zonas_involucradas: ['lumbar' as const],
	reps_iniciales: 12,
	requiere_anclaje: false,
	progresion_id: null,
	regresion_id: null,
	sustituciones: {},
	descripcion: {
		posicion_inicial: ['a'],
		ejecucion: ['b'],
		referencias_propioceptivas: ['c'],
		errores_comunes: ['d'],
	},
};

const ejercicioPushHSinMunecas = {
	id: 'fixture-005',
	nombre: 'Flexion inclinada',
	patron: 'PUSH_H' as const,
	nivel_requerido: 'principiante' as const,
	zonas_involucradas: ['hombros' as const, 'codos' as const],
	reps_iniciales: 8,
	requiere_anclaje: false,
	progresion_id: null,
	regresion_id: null,
	sustituciones: {},
	descripcion: {
		posicion_inicial: ['a'],
		ejecucion: ['b'],
		referencias_propioceptivas: ['c'],
		errores_comunes: ['d'],
	},
};

beforeEach(() => {
	popularCatalogo(
		{ ejercicios: [ejercicioPushH, ejercicioPushV, ejercicioCoreAntiExt, ejercicioCoreRot, ejercicioPushHSinMunecas, ejercicioCoreSinSubpatron] },
	);
});

describe('obtenerEjercicio', () => {
	it('ID inexistente retorna undefined', () => {
		expect(obtenerEjercicio('no-existe')).toBeUndefined();
	});

	it('ID existente retorna el ejercicio completo', () => {
		const ej = obtenerEjercicio('fixture-001');
		expect(ej).toBeDefined();
		expect(ej!.id).toBe('fixture-001');
		expect(ej!.patron).toBe('PUSH_H');
	});
});


