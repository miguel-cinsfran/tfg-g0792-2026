// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { cuadroCelebracion, completoTodo, LLEGADA_MS, CHISPAS } from './celebracion';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { respuesta } from './curvas';
import { esqueleto } from './esqueleto';
import { personaje } from './personaje';
import { KIN_FESTEJO_ID, POSICIONES_KIN } from './poses-kin';
import type { SesionCompletada } from '$lib/motor/schema';
import type { EstadoSerie } from '$lib/sesion/recorrido';
import { sesionBase } from '../../../tests/fixtures/sesion-base';

const ANCHO = 400;
const ALTO = 800;
const BASE = Math.min(ANCHO, ALTO * 0.55);

function completada(cancelada: boolean): SesionCompletada {
	return sesionBase({ cancelada_por_dolor: cancelada });
}

describe('el cuadro de la celebración', () => {
	it('llega a los 1400 ms y obra solo sobre los números que recibe', () => {
		expect(LLEGADA_MS).toBe(1400);
		expect(cuadroCelebracion(900, ANCHO, ALTO)).toEqual(cuadroCelebracion(900, ANCHO, ALTO));
	});

	it('empieza chico, de brazos abajo y con la cabeza a 0,415 del alto', () => {
		const cuadro = cuadroCelebracion(0, ANCHO, ALTO);
		expect(cuadro.k).toBe(0);
		expect(cuadro.escala).toBeCloseTo(BASE * 0.0078, 6);
		expect(cuadro.cabeza).toEqual([ANCHO / 2, ALTO * 0.415]);
		expect(cuadro.opacidad).toBe(1);
		expect(cuadro.estallidos).toHaveLength(0);
	});

	it('levanta los brazos con la curva de respuesta entre 150 y 450 ms', () => {
		expect(cuadroCelebracion(150, ANCHO, ALTO).k).toBeCloseTo(0, 6);
		expect(cuadroCelebracion(300, ANCHO, ALTO).k)
			.toBeCloseTo(respuesta(0.5), 6);
		expect(cuadroCelebracion(450, ANCHO, ALTO).k).toBe(1);
	});

	it('crece hasta llenar la pantalla a los 1400 ms', () => {
		const cuadro = cuadroCelebracion(LLEGADA_MS, ANCHO, ALTO);
		expect(cuadro.escala).toBeCloseTo(BASE * 0.0198, 6);
		expect(cuadro.cabeza).toEqual([ANCHO / 2, ALTO * 0.44]);
	});

	it('da dos saltitos de 350 ms con los brazos entre 1 y 0,85', () => {
		const arriba = ALTO * 0.44;
		const subida = cuadroCelebracion(1575, ANCHO, ALTO);
		expect(subida.cabeza[1]).toBeCloseTo(arriba - ALTO * 0.025, 6);
		expect(subida.k).toBeCloseTo(0.85, 6);
		expect(cuadroCelebracion(1750, ANCHO, ALTO).cabeza[1]).toBeCloseTo(arriba, 6);
		const segundo = cuadroCelebracion(1925, ANCHO, ALTO);
		expect(segundo.cabeza[1]).toBeCloseTo(arriba - ALTO * 0.025, 6);
		expect(cuadroCelebracion(2100, ANCHO, ALTO).cabeza[1]).toBeCloseTo(arriba, 6);
	});

	it('se desvanece entre 2100 y 2400 ms', () => {
		expect(cuadroCelebracion(2100, ANCHO, ALTO).opacidad).toBe(1);
		expect(cuadroCelebracion(2250, ANCHO, ALTO).opacidad).toBeCloseTo(0.5, 6);
		expect(cuadroCelebracion(2400, ANCHO, ALTO).opacidad).toBe(0);
	});

	it('estalla en 450, 1400 y 1750: el de 1400 tiene dos aros y giran las chispas', () => {
		const primero = cuadroCelebracion(450, ANCHO, ALTO).estallidos;
		const medio = cuadroCelebracion(LLEGADA_MS, ANCHO, ALTO).estallidos;
		const tercero = cuadroCelebracion(1750, ANCHO, ALTO).estallidos;
		expect(primero.map((e) => e.indice)).toEqual([0]);
		expect(medio.map((e) => e.indice)).toEqual([1]);
		expect(tercero.map((e) => e.indice)).toEqual([1, 2]);
		expect(primero[0]?.aros).toHaveLength(1);
		expect(medio[0]?.aros).toHaveLength(2);
		expect(primero[0]?.centro).toEqual(cuadroCelebracion(450, ANCHO, ALTO).cabeza);
		expect(primero[0]?.chispa.cantidad).toBe(12);
		expect(primero[0]?.chispa.fin - primero[0]!.chispa.inicio).toBeCloseTo(BASE * 0.1, 6);
		expect(primero[0]?.aros.at(-1)?.radio).toBeCloseTo(
			ESTILO_PERSONAJE.radioCabeza * cuadroCelebracion(450, ANCHO, ALTO).escala + 10, 6,
		);
		expect(primero[0]?.chispa.giro).toBe(0);
		expect(medio[0]?.chispa.giro).toBeCloseTo(Math.PI / CHISPAS, 6);
		expect(tercero.find((e) => e.indice === 2)?.chispa.giro).toBeCloseTo(Math.PI / CHISPAS, 6);
	});

	it('apaga los aros y las chispas en 600 ms', () => {
		const inicio = cuadroCelebracion(450, ANCHO, ALTO).estallidos[0]!;
		const final = cuadroCelebracion(1050, ANCHO, ALTO).estallidos[0]!;
		expect(inicio.opacidad).toBe(1);
		expect(final.opacidad).toBeCloseTo(0, 6);
		expect(final.aros.at(-1)?.radio).toBeCloseTo(
			ESTILO_PERSONAJE.radioCabeza * cuadroCelebracion(1050, ANCHO, ALTO).escala + 10 + BASE * 0.45, 6,
		);
	});

	it('mantiene el color pleno de los rayos durante la primera mitad del estallido', () => {
		for (const ms of [450, 600, 750]) {
			const estallido = cuadroCelebracion(ms, ANCHO, ALTO).estallidos.find((e) => e.indice === 0)!;
			expect(estallido.opacidad, `ms ${ms}`).toBe(1);
		}
		expect(cuadroCelebracion(900, ANCHO, ALTO).estallidos.find((e) => e.indice === 0)!.opacidad)
			.toBeCloseTo(0.5, 6);
	});

	it('en el último cuadro de una pantalla de 360 por 640 las manos quedan dentro del ancho', () => {
		const anchoPantalla = 360;
		const altoPantalla = 640;
		const cuadro = cuadroCelebracion(2400, anchoPantalla, altoPantalla);
		const figura = POSICIONES_KIN[KIN_FESTEJO_ID]!;
		const centroCabeza = personaje(esqueleto(figura, 1), figura).centro;
		const z = esqueleto(figura, cuadro.k);
		const radioMano = ESTILO_PERSONAJE.miembro.mano * cuadro.escala;
		for (const brazo of z.brazos) {
			const mano = brazo[2]!;
			const x = cuadro.cabeza[0] + (mano[0] - centroCabeza[0]) * cuadro.escala;
			expect(x - radioMano).toBeGreaterThanOrEqual(0);
			expect(x + radioMano).toBeLessThanOrEqual(anchoPantalla);
		}
	});

	it('las chispas salen siempre por fuera del aro de más afuera, con hueco de 0,03 de base', () => {
		for (let ms = 0; ms <= 2400; ms += 10) {
			for (const estallido of cuadroCelebracion(ms, ANCHO, ALTO).estallidos) {
				const afuera = estallido.aros.at(-1)!.radio;
				expect(estallido.chispa.inicio, `ms ${ms}`).toBeCloseTo(afuera + BASE * 0.03, 6);
				expect(estallido.chispa.inicio, `ms ${ms}`).toBeGreaterThan(afuera);
			}
		}
	});

	it('el aro interior del estallido de 1400 crece a 0,72 y lleva el trazo más fino', () => {
		const [interior, exterior] = cuadroCelebracion(1700, ANCHO, ALTO).estallidos.find(
			(e) => e.indice === 1,
		)!.aros;
		const inicial = ESTILO_PERSONAJE.radioCabeza * cuadroCelebracion(1700, ANCHO, ALTO).escala + 10;
		expect((interior!.radio - inicial) / (exterior!.radio - inicial)).toBeCloseTo(0.72, 6);
		expect(interior!.anchoBorde).toBe(6);
		expect(interior!.anchoRelleno).toBe(3.5);
		expect(exterior!.anchoBorde).toBe(9);
		expect(exterior!.anchoRelleno).toBe(6);
	});
});

describe('cuándo se celebra', () => {
	it('solo si no hubo dolor y la última serie del último ejercicio está hecha', () => {
		const recorrido = [['hecha', 'hecha'], ['hecha', 'hecha']] as EstadoSerie[][];
		expect(completoTodo(completada(false), recorrido)).toBe(true);
		expect(completoTodo(completada(true), recorrido)).toBe(false);
		expect(completoTodo(completada(false), [['hecha'], ['hecha', 'falta']])).toBe(false);
		expect(completoTodo(completada(false), [])).toBe(false);
		expect(completoTodo(completada(false), [['hecha'], []])).toBe(false);
	});
});
