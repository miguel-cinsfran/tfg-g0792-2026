import { describe, it, expect } from 'vitest';
import { PATRONES, TIPOS_SESION, ZONAS } from '$lib/motor/schema';
import { parametrosDeObjetivo } from '$lib/motor/reglas';
import {
	etiquetaObjetivo,
	etiquetaPatron,
	etiquetaTipoSesion,
	etiquetaZona,
	descripcionObjetivo,
} from './etiquetas';

describe('etiquetaPatron', () => {
	it('cubre los 8 patrones con etiquetas no vacias y distintas del crudo', () => {
		PATRONES.forEach((p) => {
			const etiqueta = etiquetaPatron(p);
			expect(etiqueta.length, `etiqueta para ${p} no vacia`).toBeGreaterThan(0);
			expect(etiqueta, `etiqueta para ${p} distinta del valor crudo`).not.toBe(p);
		});
	});

	it('usa lenguaje llano sin jerga de plano ni siglas', () => {
		expect(etiquetaPatron('PUSH_H')).toBe('empujar hacia delante');
		expect(etiquetaPatron('PUSH_V')).toBe('empujar hacia arriba');
		expect(etiquetaPatron('PULL_H')).toBe('tirar hacia ti');
		expect(etiquetaPatron('PULL_V')).toBe('tirar desde arriba');
		expect(etiquetaPatron('SQUAT')).toBe('sentadillas');
		expect(etiquetaPatron('HINGE')).toBe('cadera');
		expect(etiquetaPatron('UNILATERAL')).toBe('una pierna');
		expect(etiquetaPatron('CORE')).toBe('abdomen');
	});
});

describe('descripcionObjetivo', () => {
	it('cada objetivo dice lo que el motor hace', () => {
		expect(descripcionObjetivo('fuerza')).toBe(
			'Para ganar fuerza. De 4 a 6 repeticiones de una variante exigente, hasta 3 series por ejercicio y 2 minutos 30 segundos de descanso. Los ejercicios van en parejas.',
		);
		expect(descripcionObjetivo('hipertrofia')).toBe(
			'Para ganar masa muscular. De 8 a 12 repeticiones, hasta 3 series por ejercicio y 1 minuto 30 segundos de descanso. Los ejercicios van en parejas.',
		);
		expect(descripcionObjetivo('resistencia')).toBe(
			'Para hacer más repeticiones seguidas. De 15 a 20 repeticiones de una variante accesible, hasta 3 series por ejercicio y 1 minuto de descanso. Los ejercicios van en circuito.',
		);
	});

	it('toma los números de los parámetros que recibe', () => {
		const parametros = { ...parametrosDeObjetivo('fuerza'), reps_max: 8 };
		expect(descripcionObjetivo('fuerza', parametros)).toBe(
			'Para ganar fuerza. De 4 a 8 repeticiones de una variante exigente, hasta 3 series por ejercicio y 2 minutos 30 segundos de descanso. Los ejercicios van en parejas.',
		);
	});

	it('resistencia es la etiqueta corta, sin muscular', () => {
		expect(etiquetaObjetivo('resistencia')).toBe('Resistencia');
	});
});

describe('etiquetaTipoSesion', () => {
	it('cubre los 3 tipos con etiquetas no vacias y distintas del crudo', () => {
		TIPOS_SESION.forEach((t) => {
			const etiqueta = etiquetaTipoSesion(t);
			expect(etiqueta.length, `etiqueta para ${t} no vacia`).toBeGreaterThan(0);
			expect(etiqueta, `etiqueta para ${t} distinta del valor crudo`).not.toBe(t);
		});
	});
});

describe('etiquetaZona', () => {
	it('cubre las 8 zonas con etiquetas no vacias', () => {
		ZONAS.forEach((z) => {
			const etiqueta = etiquetaZona(z);
			expect(etiqueta.length, `etiqueta para ${z} no vacia`).toBeGreaterThan(0);
		});
	});
});