// Cada gesto de Kin se declara una sola vez en las fichas; de ahí salen el
// identificador, la postura y el texto que oye la persona.

import { describe, it, expect } from 'vitest';
import type { PosturaKin } from './bases-kin';
import {
	entradasDe, FICHAS, GESTOS_BALDOSAS, GESTOS_BASTON, GESTOS_CUERDA, GESTOS_LECTURA,
	GESTOS_PIE, GESTOS_PERDIDO, GESTOS_SEMANA, GESTOS_SENTADO, gestoDeId,
	type Gesto,
} from './gestos-kin';
import {
	KIN_BASTON_ID, KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_DEJA_ID, KIN_FESTEJO_ID,
	KIN_LECTURA_ID, KIN_PERDIDO_ID, KIN_RECOGE_ID, KIN_REPOSO_ID,
	KIN_TRISTE_ID, POSICIONES_KIN,
} from './poses-kin';
import { M } from '$lib/mensajes/ui';

const POSTURAS: readonly PosturaKin[] = [
	'pie', 'baston', 'sentado', 'lectura', 'baldosas', 'semana', 'perdido', 'cuerda',
];

const REPOSO: Record<PosturaKin, string> = {
	pie: KIN_DE_PIE_ID,
	baston: KIN_BASTON_ID,
	sentado: KIN_REPOSO_ID,
	lectura: KIN_LECTURA_ID,
	baldosas: KIN_DE_PIE_ID,
	semana: KIN_DE_PIE_ID,
	perdido: KIN_PERDIDO_ID,
	cuerda: KIN_CUERDA_ID,
};

const LISTAS: Record<PosturaKin, readonly string[]> = {
	pie: GESTOS_PIE,
	baston: GESTOS_BASTON,
	sentado: GESTOS_SENTADO,
	lectura: GESTOS_LECTURA,
	baldosas: GESTOS_BALDOSAS,
	semana: GESTOS_SEMANA,
	perdido: GESTOS_PERDIDO,
	cuerda: GESTOS_CUERDA,
};

describe('las fichas de los gestos de Kin', () => {
	it('cada gesto está en POSICIONES_KIN, arranca en el reposo de su postura y vuelve al mismo gesto', () => {
		for (const postura of POSTURAS) {
			for (const { gesto, id, figura } of entradasDe(postura)) {
				expect(POSICIONES_KIN[id], id).toBe(figura);
				expect(gestoDeId(id), id).toBe(gesto);
				expect(figura.inicio, id).toEqual(POSICIONES_KIN[REPOSO[postura]]!.inicio);
				expect(figura.llegada, id).not.toEqual(figura.inicio);
			}
		}
	});

	it('cada gesto tiene un texto y cada texto pertenece a un gesto', () => {
		const gestos = POSTURAS.flatMap((postura) =>
			entradasDe(postura).map((entrada) => entrada.gesto),
		);
		expect([...Object.keys(M.kin.gestos)].sort()).toEqual([...new Set(gestos)].sort());
		for (const gesto of gestos) {
			expect(M.kin.gestos[gesto as Gesto], gesto).toBeTruthy();
		}
	});

	it('las listas y POSICIONES_KIN salen de las fichas, sin otra lista de gestos', () => {
		for (const postura of POSTURAS) {
			expect(LISTAS[postura]).toEqual(
				Object.keys(FICHAS[postura]).map((g) => `kin-${postura}-${g}`),
			);
		}
		expect([...Object.keys(POSICIONES_KIN)].sort()).toEqual([
			KIN_REPOSO_ID, KIN_DE_PIE_ID, KIN_BASTON_ID, KIN_DEJA_ID, KIN_RECOGE_ID,
			KIN_FESTEJO_ID, KIN_LECTURA_ID, KIN_PERDIDO_ID, KIN_CUERDA_ID, KIN_TRISTE_ID,
			...POSTURAS.flatMap((postura) => LISTAS[postura]),
		].sort());
	});

	it('los gestos nuevos no entran en las listas de Inicio ni del descanso', () => {
		const nuevos = [...GESTOS_BASTON, ...GESTOS_LECTURA, ...GESTOS_BALDOSAS, ...GESTOS_SEMANA, ...GESTOS_PERDIDO, ...GESTOS_CUERDA];
		for (const id of nuevos) {
			expect(GESTOS_PIE, id).not.toContain(id);
			expect(GESTOS_SENTADO, id).not.toContain(id);
		}
	});
});
