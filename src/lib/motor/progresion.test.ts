import { describe, it, expect } from 'vitest';
import { progresar, retroceder, bajarVariante, cambiarHacia } from './progresion';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import { estadoBase } from '../../../tests/fixtures/estado-base';
import { perfilBase } from '../../../tests/fixtures/perfil-base';

describe('progresar / retroceder (ALG-09)', () => {
	it('sin progresion_id es el extremo de la cadena', () => {
		expect(progresar(ejercicioBase({ progresion_id: null }), [], 'hipertrofia')).toEqual({
			tipo: 'extremo',
		});
	});

	it('con destino valido devuelve la variante y el estado nuevo en el piso del rango', () => {
		const destino = ejercicioBase({ id: 'ej-dificil', reps_iniciales: 5 });
		const origen = ejercicioBase({ id: 'ej-facil', progresion_id: 'ej-dificil' });
		const r = progresar(origen, [origen, destino], 'hipertrofia');
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') {
			expect(r.destino.id).toBe('ej-dificil');
			expect(r.estado_nuevo).toEqual({
				ejercicio_id: 'ej-dificil',
				series_objetivo: 3, // OBJ-HIPER-SERIES-POR-EJERCICIO real
				reps_objetivo: 8, // piso del rango de hipertrofia, no reps_iniciales
				bloqueado: false,
				razon_bloqueo: null,
				fecha_bloqueo: null,
				fecha_revision: null,
				fecha_ultimo_uso: null,
			});
		}
	});

	it('series_objetivo sale del objetivo del perfil (fuerza = 3)', () => {
		const destino = ejercicioBase({ id: 'ej-dificil' });
		const origen = ejercicioBase({ id: 'ej-facil', progresion_id: 'ej-dificil' });
		const r = progresar(origen, [origen, destino], 'fuerza');
		if (r.tipo === 'cambio') expect(r.estado_nuevo.series_objetivo).toBe(3);
		expect(r.tipo).toBe('cambio');
	});

	it('una referencia colgada cuenta como extremo de facto', () => {
		const origen = ejercicioBase({ id: 'ej-facil', progresion_id: 'ej-no-existe' });
		expect(progresar(origen, [origen], 'hipertrofia')).toEqual({ tipo: 'extremo' });
	});

	it('retroceder funciona en espejo con regresion_id, en el piso del rango', () => {
		const facil = ejercicioBase({ id: 'ej-mas-facil', reps_iniciales: 15 });
		const origen = ejercicioBase({ id: 'ej-actual', regresion_id: 'ej-mas-facil' });
		const r = retroceder(origen, [origen, facil], 'hipertrofia');
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') {
			expect(r.destino.id).toBe('ej-mas-facil');
			expect(r.estado_nuevo.reps_objetivo).toBe(8);
		}
		expect(retroceder(ejercicioBase({ regresion_id: null }), [], 'hipertrofia')).toEqual({
			tipo: 'extremo',
		});
	});
});

describe('cambio de variante (P8 y P9)', () => {
	const base = ejercicioBase({ id: 'ej-base', progresion_id: 'ej-dificil' });
	const destino = ejercicioBase({ id: 'ej-dificil', regresion_id: 'ej-base' });
	const catalogo = [base, destino];

	it('conserva el estado guardado del destino al bajar o subir', () => {
		const guardado = estadoBase({
			ejercicio_id: 'ej-dificil',
			series_objetivo: 5,
			reps_objetivo: 9,
			fecha_ultimo_uso: 500,
		});
		const r = progresar(base, catalogo, 'hipertrofia', [guardado]);
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') {
			expect(r.estado_nuevo).toEqual(guardado);
			expect(r.variantes_actuales).toEqual({ 'ej-base': 'ej-dificil' });
		}
	});

	it('crea el estado solo si el destino no tiene uno', () => {
		const r = progresar(base, catalogo, 'hipertrofia', []);
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') {
			expect(r.estado_nuevo.reps_objetivo).toBe(8);
			expect(r.variantes_actuales).toEqual({ 'ej-base': 'ej-dificil' });
		}
	});

	it('bajar a mano es el mismo cambio que bajar al cerrar', () => {
		const perfil = perfilBase({
			variantes_actuales: { 'ej-base': 'ej-dificil' },
		});
		expect(bajarVariante(destino, catalogo, perfil, [])).toEqual(
			retroceder(destino, catalogo, 'hipertrofia', []),
		);
	});

	it('cambiarHacia sirve para cualquier destino de la cadena y conserva su cantidad guardada', () => {
		const guardado = estadoBase({
			ejercicio_id: 'ej-base',
			series_objetivo: 4,
			reps_objetivo: 12,
			fecha_ultimo_uso: 500,
		});
		const r = cambiarHacia('ej-base', catalogo, 'hipertrofia', [guardado]);
		expect(r.tipo).toBe('cambio');
		if (r.tipo === 'cambio') {
			expect(r.estado_nuevo).toEqual(guardado);
			expect(r.variantes_actuales).toEqual({ 'ej-base': 'ej-base' });
		}
		expect(cambiarHacia('ej-inexistente', catalogo, 'hipertrofia', [])).toEqual({ tipo: 'extremo' });
	});
});

