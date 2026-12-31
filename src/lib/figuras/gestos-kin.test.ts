// Cada gesto de Kin se declara una sola vez en las fichas; de ahí salen el
// identificador, la postura y el texto que oye la persona.

import { describe, it, expect } from 'vitest';
import {
	entradasDe, FICHAS, GESTOS_PIE, GESTOS_SENTADO, gestoDeId,
	type Gesto, type PosturaKin,
} from './gestos-kin';
import { KIN_DE_PIE_ID, KIN_FESTEJO_ID, KIN_REPOSO_ID, POSICIONES_KIN } from './poses-kin';
import { M } from '$lib/mensajes/ui';

const REPOSO: Record<PosturaKin, string> = {
	pie: KIN_DE_PIE_ID,
	sentado: KIN_REPOSO_ID,
};

describe('las fichas de los gestos de Kin', () => {
	it('cada gesto está en POSICIONES_KIN, arranca en el reposo de su postura y vuelve al mismo gesto', () => {
		for (const postura of ['pie', 'sentado'] as const) {
			for (const { gesto, id, figura } of entradasDe(postura)) {
				expect(POSICIONES_KIN[id], id).toBe(figura);
				expect(gestoDeId(id), id).toBe(gesto);
				expect(figura.inicio, id).toEqual(POSICIONES_KIN[REPOSO[postura]]!.inicio);
				expect(figura.llegada, id).not.toEqual(figura.inicio);
			}
		}
	});

	it('cada gesto tiene un texto y cada texto pertenece a un gesto', () => {
		const gestos = (['pie', 'sentado'] as const).flatMap((postura) =>
			entradasDe(postura).map((entrada) => entrada.gesto),
		);
		expect([...Object.keys(M.kin.gestos)].sort()).toEqual([...new Set(gestos)].sort());
		for (const gesto of gestos) {
			expect(M.kin.gestos[gesto as Gesto], gesto).toBeTruthy();
		}
	});

	it('las listas y POSICIONES_KIN salen de las fichas, sin otra lista de gestos', () => {
		expect(GESTOS_PIE).toEqual(Object.keys(FICHAS.pie).map((g) => `kin-pie-${g}`));
		expect(GESTOS_SENTADO).toEqual(
			Object.keys(FICHAS.sentado).map((g) => `kin-sentado-${g}`),
		);
		expect([...Object.keys(POSICIONES_KIN)].sort()).toEqual([
			KIN_REPOSO_ID, KIN_DE_PIE_ID, KIN_FESTEJO_ID, ...GESTOS_PIE, ...GESTOS_SENTADO,
		].sort());
	});
});
