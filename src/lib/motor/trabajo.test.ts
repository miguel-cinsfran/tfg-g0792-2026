import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { duracionSerie, medidaDeDe, segundosDeCambio } from './trabajo';
import { rules } from './reglas';

describe('duracionSerie', () => {
	it('sin lados conserva el trabajo de un solo lado', () => {
		expect(duracionSerie({ unidad: 'repeticiones' }, 8, 3)).toBe(24);
		expect(duracionSerie({ unidad: 'segundos' }, 30, 3)).toBe(30);
	});

	it('por serie cuenta dos lados y los 5 segundos del cambio', () => {
		const cambio = rules.sesion['RULE-SESION-CAMBIO-LADO-SEG'];
		expect(cambio).toBe(5);
		expect(segundosDeCambio()).toBe(cambio);
		expect(duracionSerie({ unidad: 'repeticiones', lados: 'por-serie' }, 8, 3))
			.toBe(8 * 3 * 2 + cambio);
		expect(duracionSerie({ unidad: 'segundos', lados: 'por-serie' }, 20, 3))
			.toBe(20 * 2 + cambio);
	});

	it('por repetición duplica el trabajo sin cambio', () => {
		expect(duracionSerie({ unidad: 'repeticiones', lados: 'por-repeticion' }, 8, 3)).toBe(48);
	});

	it('para toda cantidad y velocidad, dos lados duran más que uno y agregar una repetición nunca acorta', () => {
		fc.assert(
			fc.property(
				fc.record({
					unidad: fc.constantFrom('repeticiones', 'segundos') as fc.Arbitrary<'repeticiones' | 'segundos'>,
					lados: fc.constantFrom('por-serie', 'por-repeticion') as fc.Arbitrary<'por-serie' | 'por-repeticion'>,
					cantidad: fc.integer({ min: 1, max: 60 }),
					segPorRep: fc.integer({ min: 1, max: 8 }),
				}),
				({ unidad, lados, cantidad, segPorRep }) => {
					const medida = { unidad, lados };
					const uno = duracionSerie({ unidad }, cantidad, segPorRep);
					const dos = duracionSerie(medida, cantidad, segPorRep);
					expect(dos).toBeGreaterThan(uno);
					expect(duracionSerie(medida, cantidad + 1, segPorRep)).toBeGreaterThan(dos);
				},
			),
			{ seed: 281, numRuns: 300 },
		);
	});
});

describe('medidaDeDe', () => {
	it('toma unidad y lados del catálogo, y repeticiones sin lados por defecto', () => {
		const medidaDe = medidaDeDe([
			{ id: 'a', medido_en: 'segundos', lados: 'por-serie' },
			{ id: 'b', lados: 'por-repeticion' },
		]);
		expect(medidaDe('a')).toEqual({ unidad: 'segundos', lados: 'por-serie' });
		expect(medidaDe('b')).toEqual({ unidad: 'repeticiones', lados: 'por-repeticion' });
		expect(medidaDe('c')).toEqual({ unidad: 'repeticiones' });
	});
});
