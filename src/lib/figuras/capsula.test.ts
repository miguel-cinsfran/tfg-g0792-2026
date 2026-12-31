import { describe, it, expect } from 'vitest';
import type { Punto } from './figuras';
import { capsula } from './capsula';

function vertices(d: string): Punto[] {
	const fichas = d.match(/[MLA]|-?\d+(?:\.\d+)?/g) ?? [];
	const puntos: Punto[] = [];
	for (let i = 0; i < fichas.length;) {
		if (fichas[i] === 'M' || fichas[i] === 'L') {
			puntos.push([Number(fichas[i + 1]), Number(fichas[i + 2])]);
			i += 3;
		} else if (fichas[i] === 'A') {
			puntos.push([Number(fichas[i + 6]), Number(fichas[i + 7])]);
			i += 8;
		} else {
			i++;
		}
	}
	return puntos;
}

describe('el trazo de un miembro', () => {
	it('es un solo path cerrado que pasa por los dos extremos con su radio', () => {
		const d = capsula([2, 3], [10, 3], 2, 1);
		expect(d.match(/M/g)).toHaveLength(1);
		expect(d.trim().endsWith('Z')).toBe(true);
		expect(vertices(d)).toEqual([[2, 3], [2, 5], [10, 4], [10, 2], [2, 1], [2, 5]]);
	});

	it('mantiene los radios cuando los dos puntos coinciden', () => {
		const d = capsula([5, 5], [5, 5], 2, 1);
		expect(d).not.toMatch(/NaN|Infinity/);
		expect(vertices(d)).toEqual([[5, 5], [5, 7], [5, 6], [5, 4], [5, 3], [5, 7]]);
	});

	it('el radio cambia con la dirección del miembro', () => {
		const [, borde, fin] = vertices(capsula([0, 0], [0, 8], 3, 1));
		expect(borde).toEqual([-3, 0]);
		expect(fin).toEqual([-1, 8]);
	});
});
