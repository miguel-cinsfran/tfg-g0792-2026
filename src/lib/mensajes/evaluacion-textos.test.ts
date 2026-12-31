import { describe, it, expect } from 'vitest';
import { M } from './ui';

describe('textos de la pantalla Evaluación', () => {
	it('título, introducción, efecto y anotadoNinguna', () => {
		expect(M.configuracion.evaluacion.titulo).toBe('Evaluación');
		expect(M.configuracion.evaluacion.introduccion).toBe(
			'De estas pruebas salen tu nivel y la variante de cada ejercicio. Abre una para repetirla o corregir el resultado.'
		);
		expect(M.configuracion.evaluacion.efecto).toBe(
			'Al guardar, se ajustan tu nivel y los ejercicios que dependen de esta prueba. El cambio se aplica desde la próxima sesión.'
		);
		expect(M.configuracion.evaluacion.anotadoNinguna).toBe(
			'Registrado: ninguna. Toca «Guardar».'
		);
	});

	it('nombres de las filas y títulos de las pantallas', () => {
		expect(M.configuracion.evaluacion.nombres).toEqual({
			PUSH: 'Flexiones',
			PULL: 'Remo en suspensión',
			LEGS: 'Sentadillas',
			CORE: 'Plancha',
		});
	});

	it('resultado distingue singular, cero y segundos', () => {
		expect(M.configuracion.evaluacion.resultado(12, 'intermedio')).toBe(
			'12 repeticiones, nivel intermedio'
		);
		expect(M.configuracion.evaluacion.resultado(1, 'principiante')).toBe(
			'1 repetición, nivel principiante'
		);
		expect(M.configuracion.evaluacion.resultado(0, 'principiante')).toBe(
			'0 repeticiones, nivel principiante'
		);
		expect(M.configuracion.evaluacion.resultado(45, 'avanzado', 'segundos')).toBe(
			'45 segundos, nivel avanzado'
		);
		expect(M.configuracion.evaluacion.resultado(1, 'principiante', 'segundos')).toBe(
			'1 segundo, nivel principiante'
		);
	});

	it('sinResultado nombra el nivel sin inventar un número', () => {
		expect(M.configuracion.evaluacion.sinResultado('intermedio')).toBe(
			'Sin resultado guardado, nivel intermedio'
		);
	});

	it('etiquetaFila vale para el nombre accesible y el aviso al guardar', () => {
		expect(
			M.configuracion.evaluacion.etiquetaFila(
				M.configuracion.evaluacion.nombres.PUSH,
				M.configuracion.evaluacion.resultado(12, 'intermedio')
			)
		).toBe('Flexiones: 12 repeticiones, nivel intermedio');
	});

	it('fila de Tu plan y categorías', () => {
		expect(M.configuracion.evaluacion.filaPlan('intermedio')).toBe(
			'Evaluación: nivel intermedio'
		);
		expect(M.configuracion.evaluacion.valorPlan('intermedio')).toBe('Nivel intermedio');
		expect(M.configuracion.indice.categorias.tuPlan).toBe(
			'Objetivo, días, duración, equipo y evaluación'
		);
	});

	it('las líneas de prueba que no corresponde son las del resumen del registro', () => {
		expect(M.onboarding.resumen.pruebaSinAnclaje).toBe(
			'Tirar: prueba omitida, sin barra ni anclaje.'
		);
		expect(M.onboarding.resumen.pruebaSalteadaDolor('PUSH', 'muñecas')).toBe(
			'Empujar: prueba omitida por dolor en muñecas.'
		);
	});
});
