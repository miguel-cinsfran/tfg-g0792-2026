import { describe, it, expect } from 'vitest';
import { escenaDeInicio } from './escena';
import { GESTOS_PIE, GESTOS_SENTADO, idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_DE_PIE_ID, KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
import { respuestasDeKin } from '$lib/mensajes/saludos-kin';

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const NOMBRE = 'Flexión de rodillas';

describe('la escena de Inicio', () => {
	it('en lista espera de pie, saluda de pie y demuestra el ejercicio recibido', () => {
		const escena = escenaDeInicio('lista', EJERCICIO, NOMBRE);
		const respuestas = respuestasDeKin('lista', NOMBRE);
		const movimientos = [
			{ tipo: 'demostrar', id: EJERCICIO },
			{ tipo: 'gesto', id: idDeGesto('pie', 'vincha') },
			{ tipo: 'gesto', id: idDeGesto('pie', 'anteojos') },
			{ tipo: 'gesto', id: idDeGesto('pie', 'musculos') },
		];
		expect(escena.clave).toBe('lista');
		expect(escena.espera).toBe(KIN_DE_PIE_ID);
		expect(escena.gestos).toBe(GESTOS_PIE);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('pie', 'saludar') });
		expect(escena.respuestas).toEqual(
			respuestas.map((r, i) => ({ texto: r.texto, movimiento: movimientos[i] })),
		);
	});

	it('en curso espera de pie, saluda de pie y demuestra el ejercicio recibido', () => {
		const escena = escenaDeInicio('en_curso', EJERCICIO, NOMBRE);
		const respuestas = respuestasDeKin('en_curso', NOMBRE);
		const movimientos = [
			{ tipo: 'demostrar', id: EJERCICIO },
			{ tipo: 'gesto', id: idDeGesto('pie', 'vincha') },
			{ tipo: 'gesto', id: idDeGesto('pie', 'anteojos') },
			{ tipo: 'gesto', id: idDeGesto('pie', 'musculos') },
		];
		expect(escena.clave).toBe('en_curso');
		expect(escena.espera).toBe(KIN_DE_PIE_ID);
		expect(escena.gestos).toBe(GESTOS_PIE);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('pie', 'saludar') });
		expect(escena.respuestas).toEqual(
			respuestas.map((r, i) => ({ texto: r.texto, movimiento: movimientos[i] })),
		);
	});

	it('descansando espera sentado, saluda sentado y se estira en lugar de demostrar', () => {
		const escena = escenaDeInicio('descansando', KIN_REPOSO_ID, '');
		const respuestas = respuestasDeKin('descansando', '');
		const movimientos = [
			{ tipo: 'gesto', id: idDeGesto('sentado', 'estirar') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'vincha') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'anteojos') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'mover-pies') },
		];
		expect(escena.clave).toBe('descansando');
		expect(escena.espera).toBe(KIN_REPOSO_ID);
		expect(escena.gestos).toBe(GESTOS_SENTADO);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('sentado', 'saludar') });
		expect(escena.respuestas).toEqual(
			respuestas.map((r, i) => ({ texto: r.texto, movimiento: movimientos[i] })),
		);
		expect(escena.respuestas[0]!.movimiento.tipo).toBe('gesto');
	});

	it('comparte las listas de gestos entre cálculos para no reiniciar la espera', () => {
		expect(escenaDeInicio('lista', EJERCICIO, NOMBRE).gestos)
			.toBe(escenaDeInicio('en_curso', EJERCICIO, NOMBRE).gestos);
		expect(escenaDeInicio('descansando', KIN_REPOSO_ID, '').gestos)
			.toBe(GESTOS_SENTADO);
	});
});
