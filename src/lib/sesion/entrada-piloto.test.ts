// Las opciones de preparación se ordenan de larga a corta para que el
// conductor elija la que termina antes del primer número de la cuenta.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { armarEntrada, compasDe, opcionesDePreparacion } from './entrada-piloto';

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

describe('preparación de ejercicios de dos lados', () => {
	const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
	const estocada = { ejercicio_id: 'ej-060-uni-zancada-estatica', series: 3, reps_objetivo: 8 };
	const plancha = { ejercicio_id: 'ej-075-core-plancha-lateral', series: 2, reps_objetivo: 15 };
	const cruzada = { ejercicio_id: 'ej-073-core-extension-cruzada', series: 3, reps_objetivo: 8 };
	const ajustes = { modo: 'automatico' as const, segPorRep: 3, prep: 15 };

	beforeEach(() => establecerCatalogo(catalogo));
	afterEach(() => establecerCatalogo([]));

	it('la entrada y la canción duplican los segundos en la extensión cruzada', () => {
		expect(armarEntrada(cruzada, ajustes, false).ajustes.segundosPorRepeticion).toBe(6);
		expect(compasDe(cruzada, ajustes)).toEqual({ tipo: 'ritmo', segPorRep: 6 });
		expect(armarEntrada(estocada, ajustes, false).ajustes.segundosPorRepeticion).toBe(3);
		expect(compasDe(estocada, ajustes)).toEqual({ tipo: 'ritmo', segPorRep: 3 });
	});

	it('la preparación dice la cantidad por lado y la opción corta conserva el aviso', () => {
		const opciones = opcionesDePreparacion(estocada, ajustes, false, null, true);
		expect(opciones[0]).toBe(
			'Estocada, 3 series de 8 repeticiones por lado. Se inicia en 15 segundos. ¡Te aviso cuándo cambiar de lado!',
		);
		expect(opciones).toContain('Estocada, 3 series de 8 por lado. ¡Te aviso cuándo cambiar de lado!');
		expect(opciones).toContain('Estocada, 8 repeticiones por lado. ¡Te aviso cuándo cambiar de lado!');
		expect(opciones.some((o) => o.includes('15 segundos por lado'))).toBe(false);
		expect(opcionesDePreparacion(plancha, ajustes, false, null, true))
			.toContain('Plancha lateral, 15 segundos por lado. ¡Te aviso cuándo cambiar de lado!');
	});

	it('la extensión cruzada avisa antes de empezar y su aviso sobrevive a las opciones más cortas', () => {
		const opciones = opcionesDePreparacion(cruzada, ajustes, false, null, true);
		expect(opciones[0]).toContain('¡Cada repetición son los dos lados, por eso dura 6 segundos!');
		expect(opciones.at(-1)).toBe('¡Dos lados por repetición!');
		expect(opciones.filter((o) => o.includes('¡Dos lados por repetición!')).length).toBeGreaterThan(1);
	});

	it('sin primera vez ni aviso automático no se suman los avisos', () => {
		const opciones = opcionesDePreparacion(estocada, ajustes, false, null, false);
		expect(opciones.some((o) => o.includes('¡Te aviso cuándo cambiar de lado!'))).toBe(false);
	});
});
