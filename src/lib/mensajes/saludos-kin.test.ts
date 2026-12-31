import { describe, it, expect } from 'vitest';
import { respuestasDeKin, type DatosRespuestasKin } from './saludos-kin';

function datos(overrides: Partial<DatosRespuestasKin> = {}): DatosRespuestasKin {
	return {
		nombre: 'Ana',
		estado: 'lista',
		ejercicio: 'flexión de rodillas',
		sesiones: 4,
		fechaPrimera: '3 de diciembre',
		entrenoHoy: false,
		...overrides,
	};
}

describe('respuestasDeKin', () => {
	it('en lista anuncia el primer ejercicio, describe a Kin, habla de las sesiones y hace cosquillas', () => {
		expect(respuestasDeKin(datos())).toEqual([
			{ tema: 'ejercicio', texto: '¡Hola, Ana! Esto es flexión de rodillas, lo primero que nos toca.' },
			{ tema: 'vincha', texto: '¿Que cómo soy? Cabeza grande y redonda, y una cinta naranja con un nudo atrás.' },
			{ tema: 'lentes', texto: 'No veo, como muchas personas que usan esta app. Los lentes son porque me quedan muy bien.' },
			{ tema: 'ropa', texto: 'Hoy me puse camiseta naranja, short azul y zapatillas azules. Ayer también. Y mañana…' },
			{ tema: 'sesiones', texto: 'Llevamos 4 sesiones, Ana. La primera fue el 3 de diciembre.' },
			{ tema: 'cosquillas', texto: '¡Ja! ¡Me haces cosquillas, Ana!', sonido: 'kin-feliz' },
			{ tema: 'otraVez', texto: '¡Otra vez! ¿No íbamos a entrenar, Ana?', sonido: 'kin-feliz' },
		]);
	});

	it('en curso mantiene el ejercicio de la sesión y omite la pregunta si ya entrenó hoy', () => {
		const respuestas = respuestasDeKin(datos({ estado: 'en_curso', entrenoHoy: true }));
		expect(respuestas[0]).toEqual({
			tema: 'ejercicio',
			texto: 'En esto estábamos, Ana: flexión de rodillas.',
		});
		expect(respuestas).toHaveLength(6);
	});

	it('descansando pide un minuto sentado y no nombra ejercicio', () => {
		const respuestas = respuestasDeKin(datos({ estado: 'descansando', entrenoHoy: true, ejercicio: '' }));
		expect(respuestas[0]).toEqual({
			tema: 'ejercicio',
			texto: 'Dame un minuto, Ana, que estoy recuperando el aire.',
		});
		expect(respuestas).toHaveLength(6);
	});

	it('sin nombre ni dos sesiones se leen completas y sin datos inventados', () => {
		for (const nombre of ['', '   ']) {
			const respuestas = respuestasDeKin(datos({ nombre, sesiones: 1, entrenoHoy: false }));
			expect(respuestas[0]!.texto).toBe('¡Hola! Esto es flexión de rodillas, lo primero que nos toca.');
			expect(respuestas.some((r) => r.tema === 'sesiones')).toBe(false);
			expect(respuestas[4]!.texto).toBe('¡Ja! ¡Me haces cosquillas!');
			expect(respuestas[5]!.texto).toBe('¡Otra vez! ¿No íbamos a entrenar?');
			for (const r of respuestas) {
				expect(r.texto).not.toContain('undefined');
				expect(r.texto).not.toMatch(/ {2}/);
				expect(r.texto).not.toMatch(/,\s*[.!?…]/);
			}
		}
	});
});
