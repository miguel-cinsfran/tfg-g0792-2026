import { describe, it, expect } from 'vitest';
import { escenaDeInicio } from './escena';
import { GESTOS_BASTON, GESTOS_SENTADO, idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID, KIN_REPOSO_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
import { respuestasDeKin, type DatosRespuestasKin } from '$lib/mensajes/saludos-kin';

const EJERCICIO = 'ej-001-push-h-flexion-pared';
const NOMBRE = 'flexión de rodillas';

function datos(overrides: Partial<DatosRespuestasKin> = {}): DatosRespuestasKin {
	return {
		nombre: 'Ana',
		estado: 'lista',
		ejercicio: NOMBRE,
		sesiones: 4,
		fechaPrimera: '3 de diciembre',
		entrenoHoy: false,
		...overrides,
	};
}

describe('la escena de Inicio', () => {
	it('de pie espera con bastón y ninguno de sus gestos lo suelta', () => {
		const escena = escenaDeInicio('lista', EJERCICIO, datos());
		expect(escena.espera).toBe(KIN_BASTON_ID);
		expect(POSICIONES_KIN[escena.espera]?.entorno.some((e) => e.tipo === 'baston')).toBe(true);
		for (const id of escena.gestos) {
			expect(POSICIONES_KIN[id]?.entorno.some((e) => e.tipo === 'baston'), id).toBe(true);
		}
		expect(escena.respuestas.some((r) => r.movimiento.tipo === 'gesto'
			&& r.movimiento.id === idDeGesto('baston', 'toques'))).toBe(true);
	});

	it('en lista espera de pie, saluda de pie, demuestra el ejercicio y trae las siete respuestas', () => {
		const d = datos();
		const escena = escenaDeInicio('lista', EJERCICIO, d);
		const respuestas = respuestasDeKin(d);
		const movimientos = [
			{ tipo: 'demostrar', id: EJERCICIO },
			{ tipo: 'gesto', id: idDeGesto('baston', 'vincha') },
			{ tipo: 'gesto', id: idDeGesto('baston', 'anteojos') },
			{ tipo: 'gesto', id: idDeGesto('baston', 'cintura') },
			{ tipo: 'gesto', id: idDeGesto('baston', 'musculo') },
			{ tipo: 'gesto', id: idDeGesto('baston', 'saltitos') },
			{ tipo: 'gesto', id: idDeGesto('baston', 'toques') },
		];
		expect(escena.clave).toBe('lista');
		expect(escena.espera).toBe(KIN_BASTON_ID);
		expect(escena.gestos).toBe(GESTOS_BASTON);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('baston', 'saludar') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento, r.sonido])).toEqual(
			respuestas.map((r, i) => [r.texto, movimientos[i], r.sonido]),
		);
		expect(escena.respuestas[5]!.sonido).toBe('kin-feliz');
		expect(escena.respuestas[6]!.sonido).toBe('kin-feliz');
	});

	it('en curso mantiene el ejercicio de la sesión y no repite el de la próxima', () => {
		const d = datos({ estado: 'en_curso' });
		const escena = escenaDeInicio('en_curso', EJERCICIO, d);
		expect(escena.clave).toBe('en_curso');
		expect(escena.respuestas[0]!.texto).toBe(`En esto estábamos, Ana: ${NOMBRE}.`);
		expect(escena.respuestas[0]!.movimiento).toEqual({ tipo: 'demostrar', id: EJERCICIO });
	});

	it('descansando espera sentado, respira al tocar y omite la pregunta si ya entrenó hoy', () => {
		const d = datos({ estado: 'descansando', entrenoHoy: true, ejercicio: '' });
		const escena = escenaDeInicio('descansando', KIN_REPOSO_ID, d);
		const movimientos = [
			{ tipo: 'gesto', id: idDeGesto('sentado', 'respirar') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'vincha') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'anteojos') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'mover-pies') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'musculo') },
			{ tipo: 'gesto', id: idDeGesto('sentado', 'atras') },
		];
		expect(escena.clave).toBe('descansando');
		expect(escena.espera).toBe(KIN_REPOSO_ID);
		expect(escena.gestos).toBe(GESTOS_SENTADO);
		expect(escena.saludo).toEqual({ tipo: 'gesto', id: idDeGesto('sentado', 'saludar') });
		expect(escena.respuestas.map((r) => [r.texto, r.movimiento])).toEqual(
			respuestasDeKin(d).map((r, i) => [r.texto, movimientos[i]]),
		);
		expect(escena.respuestas[0]!.texto).toBe('Dame un minuto, Ana, que estoy recuperando el aire.');
		expect(escena.respuestas.some((r) => r.texto.includes('¿No íbamos a entrenar'))).toBe(false);
	});

	it('sin ejercicio disponible no sale la respuesta que lo demuestra', () => {
		const escena = escenaDeInicio('lista', '', datos({ ejercicio: '' }));
		expect(escena.respuestas[0]!.texto).toBe(
			'¿Que cómo soy? Cabeza grande y redonda, y una cinta naranja con un nudo atrás.',
		);
	});

	it('comparte las listas de gestos entre cálculos para no reiniciar la espera', () => {
		expect(escenaDeInicio('lista', EJERCICIO, datos()).gestos)
			.toBe(escenaDeInicio('en_curso', EJERCICIO, datos({ estado: 'en_curso' })).gestos);
		expect(escenaDeInicio('descansando', KIN_REPOSO_ID, datos({ estado: 'descansando' })).gestos)
			.toBe(GESTOS_SENTADO);
	});
});
