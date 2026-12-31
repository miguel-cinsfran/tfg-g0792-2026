// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { CATALOGO_SONIDOS, entradaDe, muestraDe, type ClaveEntrada } from '$lib/sonido/catalogo';
import { GUIA_SONIDOS, type FilaGuia } from './guia-sonidos';

const FILAS: readonly FilaGuia[] = GUIA_SONIDOS.flatMap((grupo) => grupo.filas);

function filasDe(clave: ClaveEntrada): readonly FilaGuia[] {
	return FILAS.filter((fila) => fila.entrada === clave);
}

describe('guía de sonidos', () => {
	it('cada clave del catálogo aparece una sola vez en la guía', () => {
		expect(CATALOGO_SONIDOS.length).toBeGreaterThan(0);
		for (const entrada of CATALOGO_SONIDOS) {
			expect(filasDe(entrada.clave), `clave ${entrada.clave} en la guía`).toHaveLength(1);
		}
	});

	it('los nombres se citan de mensajes y la clave repeticion se cumple con el bombo', () => {
		for (const entrada of CATALOGO_SONIDOS) {
			const fila = filasDe(entrada.clave)[0];
			if (entrada.clave === 'repeticion') {
				expect(fila?.nombre).toBe('Bombo');
				expect(fila?.golpe).toBe('bombo');
				continue;
			}
			expect(fila?.nombre, `nombre de ${entrada.clave}`).toBe(entrada.nombre);
			expect(fila?.golpe).toBeUndefined();
			expect(fila?.vibracion).toBeUndefined();
			expect(muestraDe(entradaDe(entrada.clave)!)).toBeTruthy();
		}
	});

	it('cada fila dice su nombre, cuándo se oye y qué hacer sonar o vibrar', () => {
		for (const fila of FILAS) {
			expect(fila.nombre.trim().length, `nombre de ${fila.nombre}`).toBeGreaterThan(0);
			expect(fila.cuando.trim().length, `cuándo de ${fila.nombre}`).toBeGreaterThan(0);
			expect(
				fila.entrada !== undefined || fila.golpe !== undefined || fila.vibracion !== undefined,
				`acción de ${fila.nombre}`
			).toBe(true);
		}
	});

	it('las tres vibraciones van al final, sin ícono de reproducir', () => {
		expect(
			FILAS.filter((fila) => fila.vibracion !== undefined).map((fila) => [fila.nombre, fila.vibracion])
		).toEqual([
			['Una vibración larga', 'largo'],
			['Tres vibraciones cortas', 'descanso-aviso'],
			['Una vibración corta', 'corto']
		]);
	});
});
