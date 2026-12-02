// Progresión dentro del rango del objetivo: el cierre propone subir o
// bajar un paso, y solo propone variante en el extremo.
import { describe, it, expect } from 'vitest';
import {
	evaluarSugerenciasDeCierre,
	estadoConRepsObjetivo,
} from './progresion-sugerida';
import { progresar, retroceder } from './progresion';
import type { Ejercicio, EjercicioEjecutado, SesionCompletada } from './schema';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { sesionBase } from '../../../tests/fixtures/sesion-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';

const REGLA = 2;

// Semana de referencia (lunes 8 jun 2026 a domingo 14 jun 2026 local).
const LUNES = new Date(2026, 5, 8, 8, 0).getTime();
const LUNES_ANTERIOR = new Date(2026, 5, 1, 8, 0).getTime();

// Ejercicio de repeticiones en medio de una cadena, con ambos extremos.
function ejercicioMedio(overrides: Partial<Ejercicio> = {}): Ejercicio {
	return ejercicioBase({
		id: 'ej-medio',
		nombre: 'Ejercicio medio',
		progresion_id: 'ej-dificil',
		regresion_id: 'ej-facil',
		...overrides,
	});
}

function catalogoMedio(): Ejercicio[] {
	return [
		ejercicioBase({ id: 'ej-facil', nombre: 'Ejercicio fácil', progresion_id: 'ej-medio' }),
		ejercicioMedio(),
		ejercicioBase({ id: 'ej-dificil', nombre: 'Ejercicio difícil', regresion_id: 'ej-medio' }),
	];
}

function ejecutado(
	id: string,
	reps_planificadas: number,
	reps_reales: number,
	rir_ultima: number | null,
): EjercicioEjecutado {
	return {
		ejercicio_id: id,
		series_planificadas: 3,
		series_completadas: 1,
		reps_planificadas,
		reps_reales: [reps_reales],
		rir_declarado: [rir_ultima],
		zonas_dolor_reportadas: [],
	};
}

function sesion(fecha: number, ejercicios: EjercicioEjecutado[]): SesionCompletada {
	return sesionBase({
		id: `sesion-${fecha}`,
		fecha,
		tipo: 'FULL_BODY',
		ejercicios,
		duracion_minutos: 30,
		cancelada_por_dolor: false,
	});
}

describe('P4: sugerencias en rango y en el extremo', () => {
	it('en el medio del rango, dos chequeos holgados proponen subir un paso', () => {
		// Hipertrofia: rango 8 a 12, paso 2. Planificado 10, holgado
		// (10 de 10 con rir 3) dos veces: propone 12, sin variante.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 10, 10, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 10, 10, 3)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'hipertrofia');
		expect(r).toEqual([
			{
				ejercicio: ejercicioMedio(),
				sentido: 'subir',
				valor_actual: 10,
				nuevo_valor: 12,
				unidad: 'repeticiones',
			},
		]);
	});

	it('en el medio del rango, dos chequeos sin llegar proponen bajar un paso', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 10, 7, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 10, 7, 1)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'hipertrofia');
		expect(r).toEqual([
			{
				ejercicio: ejercicioMedio(),
				sentido: 'bajar',
				valor_actual: 10,
				nuevo_valor: 8,
				unidad: 'repeticiones',
			},
		]);
	});

	it('a menos de un paso del piso, bajar propone el piso y no pasa de largo', () => {
		// Hipertrofia: piso 8, paso 2. Planificado 9 con dos chequeos
		// sin llegar: 9 menos 2 pasa el piso, propone 8.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 9, 6, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 9, 6, 1)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'hipertrofia');
		expect(r).toEqual([
			{
				ejercicio: ejercicioMedio(),
				sentido: 'bajar',
				valor_actual: 9,
				nuevo_valor: 8,
				unidad: 'repeticiones',
			},
		]);
	});

	it('a menos de un paso del tope, subir propone el tope y no pasa de largo', () => {
		// Hipertrofia: tope 12, paso 2. Planificado 11 holgado dos
		// veces: 11 más 2 pasa el tope, propone 12.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 11, 11, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 11, 11, 3)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'hipertrofia');
		expect(r).toEqual([
			{
				ejercicio: ejercicioMedio(),
				sentido: 'subir',
				valor_actual: 11,
				nuevo_valor: 12,
				unidad: 'repeticiones',
			},
		]);
	});

	it('en el tope del rango, dos chequeos holgados proponen la variante más exigente', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 12, 12, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 12, 12, 3)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'hipertrofia');
		expect(r).toEqual([{ ejercicio: ejercicioMedio(), destino_id: 'ej-dificil', sentido: 'subir' }]);
	});

	it('en el piso del rango, dos chequeos sin llegar proponen la variante más accesible', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 8, 5, 1)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 8, 5, 1)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'hipertrofia');
		expect(r).toEqual([{ ejercicio: ejercicioMedio(), destino_id: 'ej-facil', sentido: 'bajar' }]);
	});

	it('un paso que pasaría el tope propone el tope, no la variante', () => {
		// Resistencia: rango 15 a 20, paso 2. Planificado 19 con dos
		// chequeos holgados: 19 más 2 pasa el tope, propone 20.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 19, 19, 5)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 19, 19, 5)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'resistencia');
		expect(r).toEqual([
			{
				ejercicio: ejercicioMedio(),
				sentido: 'subir',
				valor_actual: 19,
				nuevo_valor: 20,
				unidad: 'repeticiones',
			},
		]);
	});
});

describe('P5: holgado se mide contra la reserva del objetivo', () => {
	it('con reserva 2 vale rir 3, con reserva 3 no', () => {
		// Fuerza (reserva 2): rir 3 es mayor que 2, holgado.
		const previaFuerza = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 5, 5, 3)]);
		const actualFuerza = sesion(LUNES, [ejecutado('ej-medio', 5, 5, 3)]);
		const fuerza = evaluarSugerenciasDeCierre(
			[previaFuerza],
			actualFuerza,
			catalogoMedio(),
			REGLA,
			[],
			'fuerza',
		);
		expect(fuerza).toHaveLength(1);
		// Resistencia (reserva 3): rir 3 no es mayor que 3, no holgado.
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 17, 17, 3)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 17, 17, 3)]);
		expect(evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'resistencia')).toEqual(
			[],
		);
	});

	it('con reserva 3 solo vale rir 5', () => {
		const previa = sesion(LUNES_ANTERIOR, [ejecutado('ej-medio', 17, 17, 5)]);
		const actual = sesion(LUNES, [ejecutado('ej-medio', 17, 17, 5)]);
		const r = evaluarSugerenciasDeCierre([previa], actual, catalogoMedio(), REGLA, [], 'resistencia');
		expect(r).toEqual([
			{
				ejercicio: ejercicioMedio(),
				sentido: 'subir',
				valor_actual: 17,
				nuevo_valor: 19,
				unidad: 'repeticiones',
			},
		]);
	});
});

describe('P6: al aceptar, la variante arranca en el piso y el número se guarda', () => {
	it('al subir de variante con hipertrofia, el destino arranca en el piso (8), no en reps_iniciales', () => {
		const destino = ejercicioBase({ id: 'ej-dificil', reps_iniciales: 5 });
		const origen = ejercicioMedio({ progresion_id: 'ej-dificil' });
		const r = progresar(origen, [origen, destino], 'hipertrofia');
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') expect(r.estado_nuevo.reps_objetivo).toBe(8);
	});

	it('al bajar de variante por tiempo con resistencia, el destino arranca en el piso (30 segundos)', () => {
		const destino = ejercicioBase({ id: 'ej-facil-tiempo', reps_iniciales: 15, medido_en: 'segundos' });
		const origen = ejercicioMedio({ id: 'ej-medio-tiempo', medido_en: 'segundos', regresion_id: 'ej-facil-tiempo' });
		const r = retroceder(origen, [origen, destino], 'resistencia');
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') expect(r.estado_nuevo.reps_objetivo).toBe(30);
	});

	it('al aceptar un número nuevo, el estado guarda ese número', () => {
		const previo = estadoBase({ ejercicio_id: 'ej-medio', series_objetivo: 3, reps_objetivo: 10 });
		const aplicado = estadoConRepsObjetivo(previo, 'ej-medio', 3, 12);
		expect(aplicado.reps_objetivo).toBe(12);
		expect(aplicado.series_objetivo).toBe(3);
		expect(aplicado.ejercicio_id).toBe('ej-medio');
	});
});
