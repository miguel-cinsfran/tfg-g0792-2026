import { describe, it, expect } from 'vitest';
import { compararCandidatos, criterioDecisivo, ordenarParaSeleccion } from './seleccion';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { AHORA, DIA_MS } from '../../../tests/fixtures/ahora';

describe('ordenarParaSeleccion', () => {
	it('ordena ascendente por fecha_ultimo_uso', () => {
		const a = ejercicioBase({ id: 'ej-a' });
		const b = ejercicioBase({ id: 'ej-b' });
		const estados = [
			estadoBase({ ejercicio_id: 'ej-a', fecha_ultimo_uso: AHORA }),
			estadoBase({ ejercicio_id: 'ej-b', fecha_ultimo_uso: AHORA - DIA_MS }),
		];
		expect(ordenarParaSeleccion([a, b], estados).map((e) => e.id)).toEqual(['ej-b', 'ej-a']);
	});

	it('null cuenta como mas antiguo que cualquier fecha', () => {
		const usado = ejercicioBase({ id: 'ej-a' });
		const nunca = ejercicioBase({ id: 'ej-z' });
		const estados = [
			estadoBase({ ejercicio_id: 'ej-a', fecha_ultimo_uso: AHORA - 100 * DIA_MS }),
			estadoBase({ ejercicio_id: 'ej-z', fecha_ultimo_uso: null }),
		];
		expect(ordenarParaSeleccion([usado, nunca], estados)[0].id).toBe('ej-z');
	});

	it('sin entrada en estados equivale a nunca usado', () => {
		const usado = ejercicioBase({ id: 'ej-a' });
		const sinEstado = ejercicioBase({ id: 'ej-z' });
		const estados = [estadoBase({ ejercicio_id: 'ej-a', fecha_ultimo_uso: AHORA })];
		expect(ordenarParaSeleccion([usado, sinEstado], estados)[0].id).toBe('ej-z');
	});

	it('desempata por id alfabetico ascendente', () => {
		const b = ejercicioBase({ id: 'ej-b' });
		const a = ejercicioBase({ id: 'ej-a' });
		expect(ordenarParaSeleccion([b, a], []).map((e) => e.id)).toEqual(['ej-a', 'ej-b']);
	});

	it('no muta la lista recibida', () => {
		const b = ejercicioBase({ id: 'ej-b' });
		const a = ejercicioBase({ id: 'ej-a' });
		const entrada = [b, a];
		ordenarParaSeleccion(entrada, []);
		expect(entrada.map((e) => e.id)).toEqual(['ej-b', 'ej-a']);
	});

	it('lista vacia devuelve lista vacia', () => {
		expect(ordenarParaSeleccion([], [])).toEqual([]);
	});
});

describe('compararCandidatos: orden y regla del mismo comparador', () => {
	const base = ejercicioBase({ id: 'ej-base' });
	const exigente = ejercicioBase({ id: 'ej-dificil', regresion_id: 'ej-base' });
	const catalogo = [base, exigente];
	const dificultades = new Map([['ej-base', 0], ['ej-dificil', 1]]);
	const sinFechas = new Map<string, number | null>();

	it('en fuerza gana el mas exigente y la regla es R-SEL-03', () => {
		expect(compararCandidatos(exigente, base, sinFechas, dificultades, 'fuerza')).toEqual({
			orden: -1,
			regla: 'R-SEL-03',
		});
		expect(compararCandidatos(base, exigente, sinFechas, dificultades, 'fuerza').regla).toBe('R-SEL-03');
	});

	it('en resistencia gana el mas accesible y la regla es R-SEL-04', () => {
		expect(compararCandidatos(base, exigente, sinFechas, dificultades, 'resistencia')).toEqual({
			orden: -1,
			regla: 'R-SEL-04',
		});
		expect(compararCandidatos(exigente, base, sinFechas, dificultades, 'resistencia').regla).toBe('R-SEL-04');
	});

	it('sin diferencia de exigencia decide el uso y la regla es R-SEL-05', () => {
		const fechas = new Map([
			['ej-base', AHORA - DIA_MS],
			['ej-dificil', AHORA - 10 * DIA_MS],
		]);
		const sinDificultad = new Map([['ej-base', 0], ['ej-dificil', 0]]);
		const comparacion = compararCandidatos(exigente, base, fechas, sinDificultad, 'fuerza');
		expect(comparacion.regla).toBe('R-SEL-05');
		expect(comparacion.orden).toBeLessThan(0);
		expect(compararCandidatos(base, exigente, fechas, sinDificultad, 'fuerza').regla).toBe('R-SEL-05');
	});

	it('con igual uso decide el id y la regla es R-SEL-06', () => {
		const sinDificultad = new Map([['ej-base', 0], ['ej-dificil', 0]]);
		expect(compararCandidatos(exigente, base, sinFechas, sinDificultad, 'hipertrofia')).toEqual({
			orden: 1,
			regla: 'R-SEL-06',
		});
		expect(compararCandidatos(base, exigente, sinFechas, sinDificultad, 'hipertrofia').regla).toBe('R-SEL-06');
	});

	it('el criterio decisivo sale del mismo comparador sobre los ordenados', () => {
		expect(criterioDecisivo([base, exigente], [], 'fuerza', catalogo)).toBe('R-SEL-03');
		expect(criterioDecisivo([base, exigente], [], 'resistencia', catalogo)).toBe('R-SEL-04');
		expect(criterioDecisivo([exigente, base], [], 'hipertrofia', catalogo)).toBe('R-SEL-06');
		expect(criterioDecisivo([base], [], 'fuerza', catalogo)).toBeNull();
	});
});
