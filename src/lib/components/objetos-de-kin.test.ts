// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio, { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
import { esqueleto, mezcla } from '$lib/figuras/esqueleto';
import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
import { personaje } from '$lib/figuras/personaje';
import { GESTOS_CUERDA, idDeGesto } from '$lib/figuras/gestos-kin';
import {
	KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_LECTURA_ID, POSICIONES_KIN,
} from '$lib/figuras/poses-kin';
import type { Figura, Punto } from '$lib/figuras/figuras';

let instancia: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	vi.useRealTimers();
});

function dibujar(figura: Figura, k: number): SVGElement {
	if (instancia) unmount(instancia);
	document.body.innerHTML = '';
	const icono = figura.icono;
	figura.icono = k === 0 ? 'inicio' : undefined;
	try {
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: Object.keys(POSICIONES_KIN).find((id) => POSICIONES_KIN[id] === figura)!, panel: true },
		});
		flushSync();
		return document.querySelector('svg') as SVGElement;
	} finally {
		figura.icono = icono;
	}
}

async function dibujarEnPaso(id: string, ms: number): Promise<{ svg: SVGElement; figura: Figura }> {
	if (instancia) unmount(instancia);
	vi.useFakeTimers();
	document.body.innerHTML = '';
	const figura = POSICIONES_KIN[id]!;
	instancia = mount(FiguraEjercicio, {
		target: document.body,
		props: { id, panel: true, animada: true },
	});
	flushSync();
	await vi.advanceTimersByTimeAsync(ms);
	flushSync();
	return { svg: document.querySelector('svg') as SVGElement, figura };
}

function numeros(d: string): number[] {
	return (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

function puntosDe(d: string): Punto[] {
	const n = numeros(d);
	const salida: Punto[] = [];
	for (let i = 0; i + 1 < n.length; i += 2) salida.push([n[i]!, n[i + 1]!]);
	return salida;
}

function esquinasHoja(mano: Punto): Punto[] {
	return [
		[mano[0] - 3, mano[1] + 2],
		[mano[0] + 11, mano[1] - 1],
		[mano[0] + 15, mano[1] - 20],
		[mano[0] + 1, mano[1] - 17],
	];
}

function hojaDe(svg: SVGElement): Punto[] {
	const grupo = svg.querySelector('g.hoja');
	expect(grupo).not.toBeNull();
	const papel = grupo!.querySelector('path.sol');
	expect(papel).not.toBeNull();
	return puntosDe(papel!.getAttribute('d') ?? '');
}

function curvaDe(svg: SVGElement): Punto[] {
	const trazos = [...svg.querySelectorAll('path.ent')].map((p) => p.getAttribute('d') ?? '');
	const curva = trazos.find((d) => d.includes('C'));
	expect(curva).toBeDefined();
	return puntosDe(curva!);
}

function bezier(p: Punto[], t: number): Punto {
	const u = 1 - t;
	return [0, 1].map((i) =>
		u ** 3 * p[0]![i]! + 3 * u ** 2 * t * p[1]![i]!
		+ 3 * u * t ** 2 * p[2]![i]! + t ** 3 * p[3]![i]!) as Punto;
}

function factorDe(svg: SVGElement): number {
	const transform = svg.querySelector(':scope > g')?.getAttribute('transform') ?? '';
	const escala = transform.match(/scale\((-?\d+(?:\.\d+)?)\s+1\)/);
	return escala ? Number(escala[1]) : 1;
}

function anclaDe(z: ReturnType<typeof esqueleto>): number {
	return z.piernas[0]![2]![0];
}

function centroLenteDe(svg: SVGElement): number {
	const g = svg.querySelector('rect.lente')!.parentElement!;
	const traslacion = (g.getAttribute('transform') ?? '').match(/translate\((-?\d+(?:\.\d+)?)/);
	return Number(traslacion![1]);
}

describe('la hoja de Kin en Perfil', () => {
	it('se dibuja en kin-lectura y no en kin-de-pie', () => {
		const lectura = POSICIONES_KIN[KIN_LECTURA_ID]!;
		const svgLectura = dibujar(lectura, 1);
		const z = esqueleto(lectura, 1);
		expect(hojaDe(svgLectura)).toEqual(esquinasHoja(z.brazos[1]![2]!));
		expect(svgLectura.querySelectorAll('g.hoja path.renglon')).toHaveLength(4);
		for (const renglon of svgLectura.querySelectorAll('g.hoja path.renglon')) {
			expect((renglon as SVGPathElement).style.strokeWidth).toBe('1.2');
		}

		const svgPie = dibujar(POSICIONES_KIN[KIN_DE_PIE_ID]!, 1);
		expect(svgPie.querySelector('g.hoja')).toBeNull();
	});

	it('al acercar la hoja, se mueve lo mismo que la mano lejana', () => {
		const f = POSICIONES_KIN[idDeGesto('lectura', 'acercar')]!;
		const z0 = esqueleto(f, 0);
		const z1 = esqueleto(f, 1);
		const c0 = hojaDe(dibujar(f, 0))[0]!;
		const c1 = hojaDe(dibujar(f, 1))[0]!;
		const mano0 = z0.brazos[1]![2]!;
		const mano1 = z1.brazos[1]![2]!;
		expect(mano1).not.toEqual(mano0);
		expect([c1[0] - c0[0], c1[1] - c0[1]]).toEqual([
			mano1[0] - mano0[0], mano1[1] - mano0[1],
		]);
		expect(c0).toEqual([mano0[0] - 3, mano0[1] + 2]);
		expect(c1).toEqual([mano1[0] - 3, mano1[1] + 2]);
	});

	it('al recorrer la hoja, la mano pasa primero por la mitad de arriba y después por la de abajo', async () => {
		const id = idDeGesto('lectura', 'recorrer');
		const arriba = await dibujarEnPaso(id, 700);
		const abajo = await dibujarEnPaso(id, 1400);
		const esquinasArriba = hojaDe(arriba.svg);
		const esquinasAbajo = hojaDe(abajo.svg);
		const centroArriba = esquinasArriba.reduce((s, p) => s + p[1], 0) / 4;
		const centroAbajo = esquinasAbajo.reduce((s, p) => s + p[1], 0) / 4;
		const manoArriba = esqueleto(arriba.figura, 0.5).brazos[0]![2]!;
		const manoAbajo = esqueleto(abajo.figura, 1).brazos[0]![2]!;
		expect(manoArriba[1]).toBeLessThan(centroArriba);
		expect(manoAbajo[1]).toBeGreaterThan(centroAbajo);
		expect(manoArriba[0]).toBeGreaterThan(Math.min(...esquinasArriba.map((p) => p[0])));
		expect(manoArriba[0]).toBeLessThan(Math.max(...esquinasArriba.map((p) => p[0])));
		expect(manoAbajo[0]).toBeGreaterThan(Math.min(...esquinasAbajo.map((p) => p[0])));
		expect(manoAbajo[0]).toBeLessThan(Math.max(...esquinasAbajo.map((p) => p[0])));
	});

	it('la hoja entra en el cuadro recortado en las dos posturas y en la del medio', () => {
		const f = POSICIONES_KIN[idDeGesto('lectura', 'recorrer')]!;
		const [vx, vy, ancho, alto] = cuadroRecortadoDe([f]).split(/\s+/).map(Number);
		for (const k of [0, 0.5, 1]) {
			const z = esqueleto(f, k);
			for (const p of esquinasHoja(z.brazos[1]![2]!)) {
				expect(p[0], `hoja k=${k} x`).toBeGreaterThanOrEqual(vx!);
				expect(p[0], `hoja k=${k} x`).toBeLessThanOrEqual(vx! + ancho!);
				expect(p[1], `hoja k=${k} y`).toBeGreaterThanOrEqual(vy!);
				expect(p[1], `hoja k=${k} y`).toBeLessThanOrEqual(vy! + alto!);
			}
		}
	});
});

describe('la cuerda de Kin en Ejercicios', () => {
	it('en saltar pasa por encima de la cabeza al medio y por debajo de las suelas al llegar', async () => {
		const id = idDeGesto('cuerda', 'saltar');
		const f = POSICIONES_KIN[id]!;
		const medio = await dibujarEnPaso(id, 350);
		const llegada = await dibujarEnPaso(id, 700);
		const curvaMedio = curvaDe(medio.svg);
		const curvaLlegada = curvaDe(llegada.svg);
		const zMedio = esqueleto(f, 0.5);
		const zLlegada = esqueleto(f, 1);
		expect(curvaMedio[0]![0]).toBeCloseTo(zMedio.brazos[0]![2]![0], 0);
		expect(curvaMedio[0]![1]).toBeCloseTo(zMedio.brazos[0]![2]![1], 0);
		expect(curvaLlegada[0]![0]).toBeCloseTo(zLlegada.brazos[0]![2]![0], 0);
		expect(curvaLlegada[0]![1]).toBeCloseTo(zLlegada.brazos[0]![2]![1], 0);
		const puntoMedio = bezier(curvaMedio, 0.5)[1];
		const puntoLlegada = bezier(curvaLlegada, 0.5)[1];
		const arribaCabeza = personaje(zMedio, f).centro[1] - ESTILO_PERSONAJE.radioCabeza;
		const suelas = Math.max(...zLlegada.piernas.map((p) =>
			p[3]![1] + ESTILO_PERSONAJE.miembro.zapatilla[1]));
		expect(puntoMedio).toBeLessThan(arribaCabeza);
		expect(puntoLlegada).toBeGreaterThan(suelas);
	});

	it('entra en el cuadro recortado en las tres posturas del movimiento', () => {
		const f = POSICIONES_KIN[idDeGesto('cuerda', 'saltar')]!;
		const [vx, vy, ancho, alto] = cuadroRecortadoDe([f]).split(/\s+/).map(Number);
		for (const k of [0, 0.5, 1]) {
			const z = esqueleto(f, k);
			const postura = f.medio && k > 0.5 ? f.medio : k === 0.5 ? f.medio! : k === 1 ? f.llegada : f.inicio;
			const paso = f.medio ? (k <= 0.5 ? k * 2 : (k - 0.5) * 2) : k;
			const cuerda = mezcla(f.inicio.cuerda ?? 0, postura.cuerda ?? 0, paso);
			const mano = z.brazos[0]![2]!;
			const otra = z.brazos[1]![2]!;
			const curva = [
				mano,
				[mano[0] + 9, mano[1] + cuerda / 0.75] as Punto,
				[otra[0] - 9, otra[1] + cuerda / 0.75] as Punto,
				otra,
			];
			for (const t of [0, 0.25, 0.5, 0.75, 1]) {
				const p = bezier(curva, t);
				expect(p[0], `cuerda k=${k} t=${t} x`).toBeGreaterThanOrEqual(vx!);
				expect(p[0], `cuerda k=${k} t=${t} x`).toBeLessThanOrEqual(vx! + ancho!);
				expect(p[1], `cuerda k=${k} t=${t} y`).toBeGreaterThanOrEqual(vy!);
				expect(p[1], `cuerda k=${k} t=${t} y`).toBeLessThanOrEqual(vy! + alto!);
			}
		}
	});

	it('ninguna rodilla queda más adentro que su cadera y su pie a la vez', () => {
		for (const id of [KIN_CUERDA_ID, ...GESTOS_CUERDA]) {
			const f = POSICIONES_KIN[id]!;
			for (const k of [0, 0.25, 0.5, 0.75, 1]) {
				const z = esqueleto(f, k);
				for (let i = 0; i < 2; i += 1) {
					const cadera = z.piernas[i]![0]![0];
					const rodilla = z.piernas[i]![1]![0];
					const pie = z.piernas[i]![2]![0];
					const adentro = i === 0
						? rodilla <= cadera && rodilla <= pie
						: rodilla >= cadera && rodilla >= pie;
					expect(adentro, `${id} k=${k} pierna ${i}`).toBe(false);
				}
			}
		}
	});
});

describe('el giro de Kin sin rumbo', () => {
	it('en la llegada la cara apunta al otro lado y el ancho nunca baja del 45 por ciento', async () => {
		const id = idDeGesto('perdido', 'girar');
		const f = POSICIONES_KIN[id]!;
		const inicio = await dibujarEnPaso(id, 0);
		const llegada = await dibujarEnPaso(id, 700);
		const factorInicio = factorDe(inicio.svg);
		const factorLlegada = factorDe(llegada.svg);
		expect(factorInicio).toBeCloseTo(1, 3);
		expect(factorLlegada).toBeLessThan(-0.9);

		const ancla = anclaDe(esqueleto(f, 1));
		const ojoInicio = ancla + (centroLenteDe(inicio.svg) - ancla) * factorInicio;
		const cabezaInicio = ancla + (Number(inicio.svg.querySelector('circle.cab')!.getAttribute('cx')) - ancla) * factorInicio;
		const ojoLlegada = ancla + (centroLenteDe(llegada.svg) - ancla) * factorLlegada;
		const cabezaLlegada = ancla + (Number(llegada.svg.querySelector('circle.cab')!.getAttribute('cx')) - ancla) * factorLlegada;
		expect(ojoInicio).toBeGreaterThan(cabezaInicio);
		expect(ojoLlegada).toBeLessThan(cabezaLlegada);

		for (const ms of [0, 50, 100, 150, 200, 250, 300, 340, 349, 350, 351, 360, 400, 450, 500, 550, 600, 650, 700]) {
			const { svg } = await dibujarEnPaso(id, ms);
			expect(Math.abs(factorDe(svg)), `giro en ${ms} ms`).toBeGreaterThanOrEqual(0.45 - 1e-4);
		}
	});
});
