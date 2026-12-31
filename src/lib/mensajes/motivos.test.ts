import { describe, it, expect } from 'vitest';
import { REGLAS_CON_MOTIVO } from '$lib/motor/motivos';
import rulesRaw from '$lib/../../static/data/rules.json' with { type: 'json' };
import { frases, sinFrase } from './motivos';

describe('cobertura de las reglas con motivo', () => {
	it('cada regla del motor está declarada con frase o sin frase y su razón', () => {
		const declaradas = new Set([...Object.keys(frases), ...Object.keys(sinFrase)]);
		for (const id of REGLAS_CON_MOTIVO) {
			expect(declaradas.has(id), `${id} no está declarada`).toBe(true);
		}
		expect([...declaradas].sort()).toEqual([...REGLAS_CON_MOTIVO].sort());
	});

	it('ninguna regla está en los dos lados y las que no tienen frase dicen por qué', () => {
		for (const id of Object.keys(frases)) {
			expect(sinFrase[id as keyof typeof sinFrase]).toBeUndefined();
		}
		for (const razon of Object.values(sinFrase)) {
			expect(razon.length).toBeGreaterThan(0);
		}
	});
});

describe('redacción de las frases', () => {
	it('ninguna frase lee un identificador de regla', () => {
		for (const frase of Object.values(frases)) {
			expect(frase).not.toMatch(/R-[A-Z]+-\d+/);
		}
	});

	it('toma el número de sesiones de RULE-SEL-HISTORIAL-SESIONES', async () => {
		const clave = 'RULE-SEL-HISTORIAL-SESIONES';
		const original = rulesRaw.ejercicio_seleccion[clave];
		const nuevo = original + 1;
		rulesRaw.ejercicio_seleccion[clave] = nuevo;
		try {
			const ruta = './motivos?prueba=1';
			const recalculadas = (await import(ruta)) as typeof import('./motivos');
			expect(recalculadas.frases['R-SEL-01']).toBe(`No estuvo en tus últimas ${nuevo} sesiones.`);
			expect(recalculadas.frases['R-SEL-02']).toBe(
				`Todos los ejercicios de este grupo estuvieron en tus últimas ${nuevo} sesiones, por eso se repite.`,
			);
		} finally {
			rulesRaw.ejercicio_seleccion[clave] = original;
		}
	});

	it('usa el texto acordado para cada regla', () => {
		expect(frases['R-SEL-03']).toBe(
			'Con el objetivo Fuerza se elige primero la variante más difícil disponible.',
		);
		expect(frases['R-SEL-04']).toBe('Con el objetivo Resistencia se elige primero la variante más fácil disponible.');
		expect(frases['R-SEL-05']).toBe(
			'Entre los disponibles, es el que llevas más tiempo sin hacer o todavía no hiciste.',
		);
		expect(frases['R-SEL-06']).toBe('Hay otros ejercicios equivalentes. Se elige según un orden fijo.');
		expect(frases['R-SEL-07']).toBe('Es el único de este grupo disponible ahora.');
		expect(frases['R-SEL-08']).toBe('Es tu variante actual de este movimiento.');
		expect(frases['R-SEL-09']).toBe(
			'Tu variante actual no está disponible hoy; se usa la anterior de la misma cadena.',
		);
		expect(frases['R-CAN-02']).toBe('La cantidad se calcula a partir de la inicial de este ejercicio.');
		expect(frases['R-CAN-03']).toBe('La cantidad se calcula a partir de la que hacías en este ejercicio.');
		expect(frases['R-CAN-04']).toBe('La cantidad se ajustó al rango de tu objetivo.');
		expect(frases['R-CAN-05']).toBe(
			'La cantidad es menor porque el ejercicio estuvo en pausa por dolor.',
		);
		expect(frases['R-CAN-08']).toBe(
			'La cantidad es menor porque vuelves después de una pausa larga.',
		);
		expect(frases['R-ELE-11']).toBe('Lo elegiste hoy en lugar de tu variante actual.');
		expect(frases['R-TIE-01']).toBe('Tiene menos series para respetar la duración elegida.');
		const comun = 'Reemplaza al ejercicio con dolor y no involucra las zonas que marcaste.';
		expect(frases['R-DOL-02']).toBe(comun);
		expect(frases['R-DOL-03']).toBe(comun);
	});

	it('explica la forma de la sesión con parejas y con circuito', () => {
		expect(frases['R-ORD-01']).toBe(
			'Los ejercicios de grupos distintos van en parejas: una serie de cada uno y el descanso al terminar la pareja. Con el objetivo Resistencia, los ejercicios van en circuito: una serie de cada uno y el descanso al terminar la vuelta.',
		);
	});
});
