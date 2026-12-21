import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
	CANCIONES,
	velocidadPara,
	elegirCancion,
	semitonosDe,
	type Cancion,
	type Compas
} from './canciones';

function cancion(tempo: number, archivo = `cancion-${tempo}.ogg`): Cancion {
	return { archivo, tempo, tonica: 0, modo: 'mayor', compases: 4 };
}

const TEMPOS = [96, 104, 120, 140, 160];
const TIEMPO: Compas = { tipo: 'tiempo' };
const LIBRE: Compas = { tipo: 'libre' };

function sirve(cancion: Cancion, compas: Compas): boolean {
	return Math.abs(velocidadPara(cancion, compas) - 1) <= 0.06;
}

describe('velocidadPara en ritmo', () => {
	it('a 3 segundos solo sirven 120 y 160, los dos con velocidad 1', () => {
		const lista = TEMPOS.map((tempo) => cancion(tempo));
		const compas: Compas = { tipo: 'ritmo', segPorRep: 3 };

		expect(velocidadPara(cancion(120), compas)).toBeCloseTo(1, 6);
		expect(velocidadPara(cancion(160), compas)).toBeCloseTo(1, 6);
		expect(velocidadPara(cancion(96), compas)).toBeCloseTo(0.8333, 4);
		expect(velocidadPara(cancion(104), compas)).toBeCloseTo(1.1538, 4);
		expect(velocidadPara(cancion(140), compas)).toBeCloseTo(1.1429, 4);
		expect(lista.filter((c) => sirve(c, compas)).map((c) => c.tempo)).toEqual([120, 160]);
	});

	it('a 2,5 segundos 96 da 1 y 140 da 1,0286', () => {
		const compas: Compas = { tipo: 'ritmo', segPorRep: 2.5 };

		expect(velocidadPara(cancion(96), compas)).toBeCloseTo(1, 6);
		expect(velocidadPara(cancion(140), compas)).toBeCloseTo(1.0286, 4);
	});

	it('a 3,5 segundos 104 da 0,989 y 140 da 0,9796', () => {
		const compas: Compas = { tipo: 'ritmo', segPorRep: 3.5 };

		expect(velocidadPara(cancion(104), compas)).toBeCloseTo(0.989, 3);
		expect(velocidadPara(cancion(140), compas)).toBeCloseTo(0.9796, 4);
	});

	it('a 1, 2 y 4 segundos solo sirve 120; a 6 sirven las cinco', () => {
		const lista = TEMPOS.map((tempo) => cancion(tempo));
		for (const segPorRep of [1, 2, 4]) {
			const compas: Compas = { tipo: 'ritmo', segPorRep };
			expect(lista.filter((c) => sirve(c, compas)).map((c) => c.tempo)).toEqual([120]);
		}

		const largas: Compas = { tipo: 'ritmo', segPorRep: 6 };
		expect(lista.filter((c) => sirve(c, largas)).map((c) => c.tempo)).toEqual(TEMPOS);
	});
});

describe('velocidadPara en tiempo', () => {
	it('120 da 1 y 113,3 sirve con 1,0591; 112 y 128 no sirven', () => {
		expect(velocidadPara(cancion(120), TIEMPO)).toBeCloseTo(1, 6);
		expect(velocidadPara(cancion(113.3), TIEMPO)).toBeCloseTo(1.0591, 4);
		expect(sirve(cancion(113.3), TIEMPO)).toBe(true);
		expect(sirve(cancion(112), TIEMPO)).toBe(false);
		expect(sirve(cancion(128), TIEMPO)).toBe(false);
	});

	it('170 da 1,0588 y sirve; 180 da 1; 60, 140 y 150 no sirven', () => {
		expect(velocidadPara(cancion(170), TIEMPO)).toBeCloseTo(1.0588, 4);
		expect(sirve(cancion(170), TIEMPO)).toBe(true);
		expect(velocidadPara(cancion(180), TIEMPO)).toBeCloseTo(1, 6);
		expect(sirve(cancion(180), TIEMPO)).toBe(true);
		expect(sirve(cancion(60), TIEMPO)).toBe(false);
		expect(sirve(cancion(140), TIEMPO)).toBe(false);
		expect(sirve(cancion(150), TIEMPO)).toBe(false);
	});
});

describe('velocidadPara en libre', () => {
	it('todas las canciones sirven y ninguna se acelera', () => {
		const lista = TEMPOS.map((tempo) => cancion(tempo));
		expect(lista.map((c) => velocidadPara(c, LIBRE))).toEqual([1, 1, 1, 1, 1]);
		expect(lista.filter((c) => sirve(c, LIBRE)).map((c) => c.tempo)).toEqual(TEMPOS);
	});
});

describe('elegirCancion', () => {
	it('devuelve null si ninguna canción sirve', () => {
		const lista = [96, 104, 140, 160].map((tempo) => cancion(tempo));

		expect(elegirCancion(TIEMPO, lista, [], () => 0)).toBeNull();
	});

	it('no repite la última canción aunque haya otra que sirva', () => {
		const lista = TEMPOS.map((tempo) => cancion(tempo));
		const azar = (): number => 0;
		const primera = elegirCancion(LIBRE, lista, [], azar);
		const segunda = elegirCancion(LIBRE, lista, [primera?.archivo ?? ''], azar);

		expect(primera?.archivo).toBe('cancion-96.ogg');
		expect(segunda?.archivo).not.toBe(primera?.archivo);
	});

	it('elige entre las menos sonadas y sin repetir la última', () => {
		const lista = TEMPOS.map((tempo) => cancion(tempo));
		const sonadas = [
			'cancion-140.ogg',
			'cancion-140.ogg',
			'cancion-160.ogg',
			'cancion-160.ogg',
			'cancion-96.ogg',
			'cancion-104.ogg',
			'cancion-120.ogg'
		];

		const elegida = elegirCancion(LIBRE, lista, sonadas, () => 0.99);

		expect(elegida?.archivo).toBe('cancion-104.ogg');
		expect(elegida?.archivo).not.toBe(sonadas[sonadas.length - 1]);
	});

	it('al elegir tantas veces como canciones sirven salen todas una vez', () => {
		const arbitrary = fc
			.uniqueArray(fc.string({ minLength: 1 }), { minLength: 1, maxLength: 6 })
			.map((archivos) => archivos.map((archivo) => cancion(120, archivo)));
		const arbitraryAzar = fc.array(fc.integer({ min: 0, max: 9999 }).map((n) => n / 10000), {
			minLength: 6
		});

		fc.assert(
			fc.property(arbitrary, arbitraryAzar, (lista, valores) => {
				const sonadas: string[] = [];
				const elegidas: string[] = [];
				for (let i = 0; i < lista.length; i += 1) {
					const elegida = elegirCancion(LIBRE, lista, sonadas, () => valores[i]);
					expect(elegida).not.toBeNull();
					elegidas.push(elegida?.archivo ?? '');
					sonadas.push(elegida?.archivo ?? '');
				}

				expect(new Set(elegidas).size).toBe(lista.length);
				expect(new Set(elegidas)).toEqual(new Set(lista.map((c) => c.archivo)));
			})
		);
	});
});

describe('semitonosDe', () => {
	it('la menor con grado 0 da -3 y re menor con grado 1 da 5', () => {
		expect(semitonosDe({ ...cancion(120), tonica: 9, modo: 'menor' }, 0)).toBe(-3);
		expect(semitonosDe({ ...cancion(120), tonica: 2, modo: 'menor' }, 1)).toBe(5);
	});

	it('sin canción suena do mayor y el grado se toma módulo cinco', () => {
		expect(semitonosDe(null, 4)).toBe(12);
		expect(semitonosDe(null, 0)).toBe(0);
		expect(semitonosDe(null, 5)).toBe(0);
		expect(semitonosDe(null, 6)).toBe(2);
		expect(semitonosDe(null, 1)).toBe(2);
	});

	it('sin canción la velocidad no corre la nota', () => {
		expect(semitonosDe(null, 0, 1.0588)).toBe(0);
		expect(semitonosDe(null, 4, 0.9412)).toBe(12);
	});

	it('una canción de 170 sube un semitono acelerada y lo baja frenada', () => {
		const c = { ...cancion(170), tonica: 9, modo: 'menor' as const };
		const rapida: Compas = { tipo: 'ritmo', segPorRep: 2 };
		const lenta: Compas = { tipo: 'ritmo', segPorRep: 3 };
		expect(velocidadPara(c, rapida)).toBeCloseTo(1.0588, 4);
		expect(velocidadPara(c, lenta)).toBeCloseTo(0.9412, 4);
		expect(semitonosDe(c, 0, velocidadPara(c, rapida))).toBe(-2);
		expect(semitonosDe(c, 0, velocidadPara(c, lenta))).toBe(-4);
	});

	it('propiedad: para toda canción y compás que sirve la nota cae en la escala que se oye', async () => {
		await fc.assert(fc.asyncProperty(
			fc.integer({ min: 60, max: 180 }),
			fc.oneof(
				fc.constant<Compas>({ tipo: 'libre' }),
				fc.constant<Compas>({ tipo: 'tiempo' }),
				fc.integer({ min: 1, max: 6 })
					.map((segPorRep): Compas => ({ tipo: 'ritmo', segPorRep }))
			),
			fc.integer({ min: 0, max: 4 }),
			async (tempo, compas, grado) => {
				fc.pre(sirve(cancion(tempo), compas));
				const c = cancion(tempo);
				const velocidad = velocidadPara(c, compas);
				const oida = Math.round(semitonosDe(c, grado, 1) + 12 * Math.log2(velocidad));
				expect(Math.abs(semitonosDe(c, grado, velocidad) - oida)).toBeLessThanOrEqual(0.1);
			}
		), { numRuns: 200 });
	});
});

describe('fase_ms', () => {
	it('solo las cuatro canciones medidas declaran dónde cae el primer pulso', () => {
		const conFase = CANCIONES.filter((c) => c.fase_ms !== undefined);

		expect(conFase).toHaveLength(4);
		expect(conFase.map((c) => [c.archivo, c.fase_ms])).toEqual([
			['sesion-techno-melodico-luminoso-120-1.ogg', 268],
			['sesion-house-progresivo-120-2.ogg', 265],
			['sesion-electro-house-jugueton-120-1.ogg', 260],
			['sesion-electronica-con-violin-para-gimnasia-120-1.ogg', 268]
		]);
	});
});
