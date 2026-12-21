// Las opciones de preparación se ordenan de larga a corta para que el
// conductor elija la que termina antes del primer número de la cuenta.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { opcionesDePreparacion } from './entrada-piloto';

const ajustes = { modo: 'automatico' as const, segPorRep: 3, prep: 10 };
const slot = { ejercicio_id: 'ej-plancha', series: 2, reps_objetivo: 12 };

describe('opcionesDePreparacion', () => {
	beforeEach(() => {
		establecerCatalogo([
			ejercicioBase({ id: 'ej-plancha', nombre: 'Plancha abdominal', medido_en: 'segundos' }),
		]);
	});

	afterEach(() => establecerCatalogo([]));

	it('agrega la frase sin "Sigue con" cuando la presentación la trae', () => {
		const frase = 'Sigue con Plancha abdominal, 2 series de 12 segundos. Se inicia en 10 segundos.';
		const opciones = opcionesDePreparacion(slot, ajustes, false, frase);
		expect(opciones).toEqual([
			frase,
			'Sigue con Plancha abdominal, 2 series de 12 segundos.',
			'Plancha abdominal, 2 series de 12 segundos.',
			'Plancha abdominal, 12 segundos.',
			'Plancha abdominal.',
		]);
	});

	it('no inventa la opción sin "Sigue con" si la frase no la lleva', () => {
		const frase = 'Plancha abdominal, 2 series de 12 segundos. Se inicia en 10 segundos.';
		const opciones = opcionesDePreparacion(slot, ajustes, false, frase);
		expect(opciones).toEqual([
			frase,
			'Plancha abdominal, 2 series de 12 segundos.',
			'Plancha abdominal, 12 segundos.',
			'Plancha abdominal.',
		]);
	});
});
