// Cuándo se puede dejar un movimiento fuera del plan y cómo se comprueba.
import { describe, it, expect } from 'vitest';
import { evaluarDejarFuera } from './dejar-fuera';
import { generarSesion } from './generador';
import { CatalogoSchema } from '$lib/catalogo/schema';
import catalogoRaw from '$lib/../../static/data/catalogo.json' with { type: 'json' };
import { perfilBase } from '../../../tests/fixtures/perfil-base';
import { alIncluir } from './movimientos-fuera';
import { idBaseDe } from './variante-actual';

const catalogo = CatalogoSchema.parse(catalogoRaw).ejercicios;
const de = (id: string) => catalogo.find((e) => e.id === id)!;

const PUSH_H = 'ej-001-push-h-flexion-pared';
const SQUAT = 'ej-041-squat-sentadilla-silla';
const PUSH_V = 'ej-010-push-v-pike-inclinado';
const PLANCHA = 'ej-071-core-plancha-rodillas';
const EXTENSION = 'ej-073-core-extension-cruzada';

describe('evaluar dejar fuera un movimiento', () => {
	it('deja fuera un movimiento y volver a incluirlo devuelve un plan idéntico', () => {
		const perfil = perfilBase();
		const antes = generarSesion('FULL_BODY', perfil, catalogo, []);
		const fuera = evaluarDejarFuera(perfil, de('ej-004-push-h-flexion-estandar'), catalogo, []);
		expect(fuera.tipo).toBe('si');
		if (fuera.tipo !== 'si') return;
		expect(fuera.movimientos_fuera).toEqual([PUSH_H]);

		const sinPush = generarSesion(
			'FULL_BODY', { ...perfil, movimientos_fuera: fuera.movimientos_fuera }, catalogo, [],
		);
		expect(sinPush.plan.length).toBeGreaterThan(0);
		expect(sinPush.plan.some((p) => idBaseDe(de(p.ejercicio_id), catalogo) === PUSH_H)).toBe(false);

		const incluido = alIncluir({ ...perfil, movimientos_fuera: fuera.movimientos_fuera }, de(PUSH_H), catalogo);
		expect(incluido).toEqual([]);
		expect(generarSesion('FULL_BODY', { ...perfil, movimientos_fuera: incluido }, catalogo, []).plan)
			.toEqual(antes.plan);
	});

	it('los dos movimientos de CORE son independientes: dejar fuera uno no toca el otro', () => {
		const perfil = perfilBase({ duracion_sesion_min: 45 });
		const resultado = evaluarDejarFuera(perfil, de('ej-072-core-hollow-hold'), catalogo, []);
		expect(resultado.tipo).toBe('si');
		if (resultado.tipo !== 'si') return;
		expect(resultado.movimientos_fuera).toEqual([PLANCHA]);
		const plan = generarSesion(
			'FULL_BODY', { ...perfil, movimientos_fuera: resultado.movimientos_fuera }, catalogo, [],
		);
		expect(plan.plan.some((p) => idBaseDe(de(p.ejercicio_id), catalogo) === EXTENSION)).toBe(true);
		expect(plan.plan.some((p) => idBaseDe(de(p.ejercicio_id), catalogo) === PLANCHA)).toBe(false);
	});

	it('con dos movimientos fuera no se puede dejar fuera un tercero', () => {
		const perfil = perfilBase({ movimientos_fuera: [PUSH_H, SQUAT] });
		expect(evaluarDejarFuera(perfil, de(PUSH_V), catalogo, [])).toEqual({ tipo: 'tope' });
	});

	it('con dolor declarado y sin barra, no se puede dejar fuera si una sesión se queda sin ejercicios', () => {
		const perfil = perfilBase({
			dias_semana: 4,
			nivel_experiencia: 'intermedio',
			tiene_anclaje: false,
			zonas_dolor_preexistente: ['muñecas', 'rodillas', 'tobillos'],
		});
		const antesUpper = generarSesion('UPPER', perfil, catalogo, []);
		const antesLower = generarSesion('LOWER', perfil, catalogo, []);
		expect(antesUpper.plan.length).toBeGreaterThan(0);
		expect(antesLower.plan.length).toBeGreaterThan(0);

		const resultado = evaluarDejarFuera(perfil, de(PLANCHA), catalogo, []);
		expect(resultado).toEqual({ tipo: 'sin_ejercicios' });
		const conFuera = generarSesion(
			'UPPER', { ...perfil, movimientos_fuera: [PLANCHA] }, catalogo, [],
		);
		expect(conFuera.plan).toEqual([]);
	});

	it('otro movimiento de CORE sí se puede dejar fuera en ese mismo perfil', () => {
		const perfil = perfilBase({
			dias_semana: 4,
			nivel_experiencia: 'intermedio',
			tiene_anclaje: false,
			zonas_dolor_preexistente: ['muñecas', 'rodillas', 'tobillos'],
		});
		expect(evaluarDejarFuera(perfil, de(EXTENSION), catalogo, []).tipo).toBe('si');
	});
});
