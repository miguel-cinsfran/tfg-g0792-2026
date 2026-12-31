// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import FiguraEjercicio, { cuadroRecortadoDe } from './FiguraEjercicio.svelte';
import KinVivo from './KinVivo.svelte';
import { sonar } from '$lib/sonido/reproducir';
import { esqueleto, mezcla } from '$lib/figuras/esqueleto';
import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
import { personaje } from '$lib/figuras/personaje';
import { BASE_BASTON, BASE_LECTURA } from '$lib/figuras/bases-kin';
import { GESTOS_BASTON, GESTOS_CUERDA, idDeGesto } from '$lib/figuras/gestos-kin';
import { KIN_BASTON_ID, KIN_CUERDA_ID, KIN_DE_PIE_ID, KIN_LECTURA_ID, KIN_REPOSO_ID, POSICIONES_KIN } from '$lib/figuras/poses-kin';
import { bastonAcostado, bastonDe, dedoEnHoja, esquinasHoja, LARGO_BASTON, LARGO_DEDO, MANO_HOJA, puntosBraille } from '$lib/figuras/objetos-kin';
import type { Figura, Punto } from '$lib/figuras/figuras';

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

const sonarMock = vi.mocked(sonar);
let instancia: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	vi.useRealTimers();
	sonarMock.mockClear();
});

function dibujar(figura: Figura, k: number): SVGElement {
	if (instancia) unmount(instancia);
	document.body.innerHTML = '';
	const icono = figura.icono;
	figura.icono = k === 0 ? 'inicio' : undefined;
	try {
		const id = Object.keys(POSICIONES_KIN).find((clave) => POSICIONES_KIN[clave] === figura)!;
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id, panel: true } });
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
	instancia = mount(FiguraEjercicio, { target: document.body, props: { id, panel: true, animada: true } });
	flushSync();
	await vi.advanceTimersByTimeAsync(ms);
	flushSync();
	return { svg: document.querySelector('svg') as SVGElement, figura };
}

function puntosDe(d: string): Punto[] {
	const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
	const salida: Punto[] = [];
	for (let i = 0; i + 1 < n.length; i += 2) salida.push([n[i]!, n[i + 1]!]);
	return salida;
}

function hojaDe(svg: SVGElement): Punto[] {
	const papel = svg.querySelector('g.hoja path.sol');
	expect(papel).not.toBeNull();
	return puntosDe(papel!.getAttribute('d') ?? '');
}

function curvaDe(svg: SVGElement): Punto[] {
	const curva = [...svg.querySelectorAll('path.ent')].map((p) => p.getAttribute('d') ?? '')
		.find((d) => d.includes('C'));
	expect(curva).toBeDefined();
	return puntosDe(curva!);
}

function bezier(p: Punto[], t: number): Punto {
	const u = 1 - t;
	return [0, 1].map((i) =>
		u ** 3 * p[0]![i]! + 3 * u ** 2 * t * p[1]![i]!
		+ 3 * u * t ** 2 * p[2]![i]! + t ** 3 * p[3]![i]!) as Punto;
}

type Matriz = [number, number, number, number, number, number];
const IDENTIDAD: Matriz = [1, 0, 0, 1, 0, 0];

function multiplicar(m: Matriz, n: Matriz): Matriz {
	return [
		m[0] * n[0] + m[2] * n[1],
		m[1] * n[0] + m[3] * n[1],
		m[0] * n[2] + m[2] * n[3],
		m[1] * n[2] + m[3] * n[3],
		m[0] * n[4] + m[2] * n[5] + m[4],
		m[1] * n[4] + m[3] * n[5] + m[5],
	];
}

function matrizDe(texto: string): Matriz {
	let matriz = IDENTIDAD;
	for (const [, nombre, argumentos] of texto.matchAll(/(\w+)\(([^)]*)\)/g)) {
		const n = argumentos!.trim().split(/[\s,]+/).map(Number);
		let paso: Matriz = IDENTIDAD;
		if (nombre === 'translate') paso = [1, 0, 0, 1, n[0] ?? 0, n[1] ?? 0];
		else if (nombre === 'scale') paso = [n[0] ?? 1, 0, 0, n[1] ?? n[0] ?? 1, 0, 0];
		else if (nombre === 'rotate') {
			const r = ((n[0] ?? 0) * Math.PI) / 180;
			const c = Math.cos(r), s = Math.sin(r);
			paso = [c, s, -s, c, 0, 0];
		}
		matriz = multiplicar(matriz, paso);
	}
	return matriz;
}

function puntoTransformado(elemento: Element, p: Punto): Punto {
	const cadena: Element[] = [];
	for (let e: Element | null = elemento; e && e.tagName.toLowerCase() !== 'svg'; e = e.parentElement) {
		cadena.unshift(e);
	}
	let matriz = IDENTIDAD;
	for (const e of cadena) {
		const transform = e.getAttribute('transform');
		if (transform) matriz = multiplicar(matriz, matrizDe(transform));
	}
	return [matriz[0] * p[0] + matriz[2] * p[1] + matriz[4], matriz[1] * p[0] + matriz[3] * p[1] + matriz[5]];
}

function redondear(p: Punto): Punto { return [+p[0].toFixed(1), +p[1].toFixed(1)]; }

describe('la hoja de Kin en Perfil', () => {
	it('lleva los dieciséis puntos de las seis letras del boceto, sin renglones de tinta', () => {
		const lectura = POSICIONES_KIN[KIN_LECTURA_ID]!;
		const svg = dibujar(lectura, 1);
		expect(svg.querySelectorAll('g.hoja path.renglon')).toHaveLength(0);
		const puntos = svg.querySelectorAll('g.hoja circle.punto');
		const esperados = puntosBraille(esqueleto(lectura, 1).brazos[1]![2]!);
		expect(puntos).toHaveLength(esperados.length);
		for (const [i, circulo] of [...puntos].entries()) {
			expect([+circulo.getAttribute('cx')!, +circulo.getAttribute('cy')!])
				.toEqual(esperados[i]!.map((v) => +v.toFixed(2)));
		}
	});

	it('se dibuja en kin-lectura y no en kin-de-pie ni en kin-baston', () => {
		const lectura = POSICIONES_KIN[KIN_LECTURA_ID]!;
		const z = esqueleto(lectura, 1);
		expect(hojaDe(dibujar(lectura, 1))).toEqual(esquinasHoja(z.brazos[1]![2]!).map(redondear));
		expect(dibujar(POSICIONES_KIN[KIN_DE_PIE_ID]!, 1).querySelector('g.hoja')).toBeNull();
		expect(dibujar(POSICIONES_KIN[KIN_BASTON_ID]!, 1).querySelector('g.hoja')).toBeNull();
	});

	it('al mostrar la hoja, se mueve lo mismo que la mano lejana', () => {
		const f = POSICIONES_KIN[idDeGesto('lectura', 'mostrar')]!;
		const mano0 = esqueleto(f, 0).brazos[1]![2]!;
		const mano1 = esqueleto(f, 1).brazos[1]![2]!;
		const c0 = hojaDe(dibujar(f, 0))[0]!;
		const c1 = hojaDe(dibujar(f, 1))[0]!;
		expect(mano1).not.toEqual(mano0);
		expect(c1[0] - c0[0]).toBeCloseTo(mano1[0] - mano0[0], 0);
		expect(c1[1] - c0[1]).toBeCloseTo(mano1[1] - mano0[1], 0);
		expect(c0).toEqual(redondear(esquinasHoja(mano0)[0]!));
		expect(c1).toEqual(redondear(esquinasHoja(mano1)[0]!));
	});

	it('al recorrer la hoja, el dedo pasa por el primer renglón y baja al segundo', async () => {
		const id = idDeGesto('lectura', 'recorrer');
		const espera = await dibujarEnPaso(id, 0);
		const arriba = await dibujarEnPaso(id, 700);
		const abajo = await dibujarEnPaso(id, 1400);
		const u: Punto = [1 / Math.hypot(1, -0.35), -0.35 / Math.hypot(1, -0.35)];
		const manoLejana = MANO_HOJA;
		for (const [caso, k, fila, columna] of [
			[espera, 0, 0, 0], [arriba, 0.5, 0, 2], [abajo, 1, 1, 1],
		] as const) {
			const mano = esqueleto(caso.figura, k).brazos[0]![2]!;
			const punta: Punto = [mano[0] + u[0] * LARGO_DEDO, mano[1] + u[1] * LARGO_DEDO];
			const objetivo = dedoEnHoja(manoLejana, fila, columna);
			expect(punta[0], `fila ${fila} columna ${columna} x`).toBeCloseTo(objetivo[0], 1);
			expect(punta[1], `fila ${fila} columna ${columna} y`).toBeCloseTo(objetivo[1], 1);
		}
	});

	it('el dedo índice se dibuja en lectura y se recoge al avanzar pensar y rascar', () => {
		const cercanas = (svg: SVGElement) => [...svg.querySelectorAll('path.brazo-cerca')];
		const espera = dibujar(BASE_LECTURA, 0);
		expect(cercanas(espera)).toHaveLength(7);
		const dedoEspera = cercanas(espera)[5]!.getAttribute('d')!;
		for (const gesto of ['pensar', 'rascar'] as const) {
			const f = POSICIONES_KIN[idDeGesto('lectura', gesto)]!;
			const inicio = cercanas(dibujar(f, 0))[5]!.getAttribute('d')!;
			const llegada = cercanas(dibujar(f, 1))[5]!.getAttribute('d')!;
			expect(inicio, `${gesto} inicio`).toBe(dedoEspera);
			expect(llegada, `${gesto} llegada`).not.toBe(inicio);
		}
	});

	it('la hoja entra en el cuadro recortado en las dos posturas y en la del medio', () => {
		const f = POSICIONES_KIN[idDeGesto('lectura', 'recorrer')]!;
		const [vx, vy, ancho, alto] = cuadroRecortadoDe([f]).split(/\s+/).map(Number);
		for (const k of [0, 0.5, 1]) {
			for (const p of esquinasHoja(esqueleto(f, k).brazos[1]![2]!)) {
				expect(p[0], `hoja k=${k} x`).toBeGreaterThanOrEqual(vx!);
				expect(p[0], `hoja k=${k} x`).toBeLessThanOrEqual(vx! + ancho!);
				expect(p[1], `hoja k=${k} y`).toBeGreaterThanOrEqual(vy!);
				expect(p[1], `hoja k=${k} y`).toBeLessThanOrEqual(vy! + alto!);
			}
		}
	});
});

describe('el bastón de Kin', () => {
	function bastonDeSvg(svg: SVGElement): { a: Punto; b: Punto; contorno: SVGLineElement; punta: SVGCircleElement } {
		const grupo = svg.querySelector('g.baston');
		expect(grupo).not.toBeNull();
		const lineas = [...grupo!.querySelectorAll('line')];
		expect(lineas).toHaveLength(6);
		const punta = grupo!.querySelector('circle.punta') as SVGCircleElement;
		expect(punta).not.toBeNull();
		const contorno = lineas[0] as SVGLineElement;
		return {
			a: [+contorno.getAttribute('x1')!, +contorno.getAttribute('y1')!],
			b: [+contorno.getAttribute('x2')!, +contorno.getAttribute('y2')!],
			contorno, punta,
		};
	}

	it('dibuja el bastón en la espera de Inicio y no en sentado, Progreso ni la bienvenida', () => {
		const espera = dibujar(BASE_BASTON, 0);
		const esperado = bastonDe(esqueleto(BASE_BASTON, 0).brazos[1]![2]!, 58.7, 91);
		const palo = bastonDeSvg(espera);
		for (const i of [0, 1]) for (const j of [0, 1]) {
			expect(palo[i === 0 ? 'a' : 'b'][j]).toBeCloseTo(esperado[i]![j]!, 1);
		}
		expect(Math.hypot(palo.b[0] - palo.a[0], palo.b[1] - palo.a[1])).toBeCloseTo(LARGO_BASTON, 0);
		expect(palo.contorno.style.strokeWidth).toBe('3.8');
		expect([espera.querySelector('g.baston line.relleno')?.getAttribute('style'), espera.querySelector('g.baston line.mango')?.getAttribute('style')]).toEqual([expect.stringContaining('2.2'), expect.stringContaining('3.8')]);
		expect(palo.punta.getAttribute('r')).toBe('1.9');
		for (const id of [KIN_REPOSO_ID, KIN_DE_PIE_ID, idDeGesto('perdido', 'girar')]) {
			expect(dibujar(POSICIONES_KIN[id]!, 1).querySelector('g.baston'), id).toBeNull();
		}
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: 'ej-001-push-h-flexion-pared', panel: true } });
		flushSync();
		expect(document.querySelector('svg')!.querySelector('g.baston')).toBeNull();
	});

	it('en la demostración dibuja el bastón acostado antes que el cuerpo y el entorno', () => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
		instancia = mount(FiguraEjercicio, { target: document.body, props: { id: 'ej-001-push-h-flexion-pared', panel: true, bastonEnPiso: 'detras' } });
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		const hijos = [...svg.children];
		const indiceBaston = hijos.findIndex((h) => h.classList.contains('baston'));
		const indiceEntorno = hijos.findIndex((h) => h.classList.contains('ent') || h.tagName === 'rect');
		const indiceCuerpo = hijos.findIndex((h) => h.querySelector('path.pieza') !== null);
		expect(indiceBaston).toBeGreaterThanOrEqual(0);
		expect(indiceBaston).toBeLessThan(indiceEntorno);
		expect(indiceBaston).toBeLessThan(indiceCuerpo);
		const palo = bastonDeSvg(svg);
		expect(palo.a).toEqual(bastonAcostado(91, 'detras')[0]);
		expect(palo.b).toEqual(bastonAcostado(91, 'detras')[1]);
	});

	it('el índice del bastón sigue su ángulo y el bastón y sus gestos caben en el cuadro', () => {
		const f = POSICIONES_KIN[idDeGesto('baston', 'toques')]!;
		const [vx, vy, ancho, alto] = cuadroRecortadoDe([BASE_BASTON, f]).split(/\s+/).map(Number);
		for (const k of [0, 0.5, 1]) {
			const z = esqueleto(f, k);
			for (const p of bastonDe(z.brazos[1]![2]!, z.baston, 91)) {
				expect(p[0], `bastón k=${k} x`).toBeGreaterThanOrEqual(vx!);
				expect(p[0], `bastón k=${k} x`).toBeLessThanOrEqual(vx! + ancho!);
				expect(p[1], `bastón k=${k} y`).toBeGreaterThanOrEqual(vy!);
				expect(p[1], `bastón k=${k} y`).toBeLessThanOrEqual(vy! + alto!);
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
		for (const [curva, z] of [[curvaMedio, zMedio], [curvaLlegada, zLlegada]] as const) {
			expect(curva[0]![0]).toBeCloseTo(z.brazos[0]![2]![0], 0);
			expect(curva[0]![1]).toBeCloseTo(z.brazos[0]![2]![1], 0);
		}
		const puntoMedio = bezier(curvaMedio, 0.5)[1];
		const puntoLlegada = bezier(curvaLlegada, 0.5)[1];
		const arribaCabeza = personaje(zMedio, f).centro[1] - ESTILO_PERSONAJE.radioCabeza;
		const suelas = Math.max(...zLlegada.piernas.map((p) => p[3]![1] + ESTILO_PERSONAJE.miembro.zapatilla[1]));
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
				const curva: Punto[] = [
				mano, [mano[0] + 9, mano[1] + cuerda / 0.75], [otra[0] - 9, otra[1] + cuerda / 0.75], otra,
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
					const cadera = z.piernas[i]![0]![0], rodilla = z.piernas[i]![1]![0], pie = z.piernas[i]![2]![0];
					const adentro = i === 0 ? rodilla <= cadera && rodilla <= pie : rodilla >= cadera && rodilla >= pie;
					expect(adentro, `${id} k=${k} pierna ${i}`).toBe(false);
				}
			}
		}
	});
});

describe('el giro de Kin sin rumbo', () => {
	const id = idDeGesto('perdido', 'girar');

	it('en todo el giro el cuerpo no se escala y la cabeza conserva su radio', async () => {
		for (const ms of [0, 50, 100, 150, 200, 250, 300, 340, 349, 350, 351, 360, 400, 450, 500, 550, 600, 650, 700]) {
			const { svg } = await dibujarEnPaso(id, ms);
			const grupo = svg.querySelector(':scope > g');
			expect(grupo?.getAttribute('transform') ?? '', `giro en ${ms} ms`).not.toContain('scale(');
			const cabeza = svg.querySelector('circle.cab');
			expect(Number(cabeza?.getAttribute('r')), `radio en ${ms} ms`)
				.toBeCloseTo(ESTILO_PERSONAJE.radioCabeza, 5);
		}
	});

	it('a mitad del giro está de espaldas, sin cara y con el nudo y sus dos cintas', async () => {
		const { svg } = await dibujarEnPaso(id, 350);
		expect(svg.querySelector('rect.lente')).toBeNull();
		expect(svg.querySelector('path.boca')).toBeNull();
		expect(svg.querySelector('.nudo-centro')).not.toBeNull();
		expect(svg.querySelectorAll('.nudo .cinta')).toHaveLength(2);
	});

	it('al empezar y al terminar se ve la cara y no el nudo', async () => {
		for (const ms of [0, 700]) {
			const { svg } = await dibujarEnPaso(id, ms);
			expect(svg.querySelector('rect.lente'), `lentes en ${ms} ms`).not.toBeNull();
			expect(svg.querySelector('path.boca'), `boca en ${ms} ms`).not.toBeNull();
			expect(svg.querySelector('.nudo-centro'), `nudo en ${ms} ms`).toBeNull();
		}
	});

	it('al empezar mira a la derecha y al terminar a la izquierda, con todos los transform aplicados', async () => {
		const ladoDelLente = (svg: SVGElement): number => {
			const lente = svg.querySelector('rect.lente')!;
			const centroLente: Punto = [
				Number(lente.getAttribute('x')) + Number(lente.getAttribute('width')) / 2,
				Number(lente.getAttribute('y')) + Number(lente.getAttribute('height')) / 2,
			];
			const cabeza = svg.querySelector('circle.cab')!;
			const centroCabeza: Punto = [Number(cabeza.getAttribute('cx')), Number(cabeza.getAttribute('cy'))];
			return puntoTransformado(lente, centroLente)[0] - puntoTransformado(cabeza, centroCabeza)[0];
		};
		const inicio = await dibujarEnPaso(id, 0);
		const llegada = await dibujarEnPaso(id, 700);
		expect(ladoDelLente(inicio.svg)).toBeGreaterThan(0);
		expect(ladoDelLente(llegada.svg)).toBeLessThan(0);
	});

	it('los pies apuntan a la derecha al empezar y a la izquierda al terminar', async () => {
		const centroDeLosPies = (svg: SVGElement): number => {
			const xs = [...svg.querySelectorAll('path.pieza')]
				.flatMap((p) => puntosDe((p.getAttribute('d') ?? '').replace(/A[^A-Z]*? (?=-?[\d.]+ -?[\d.]+(?:[A-Z]|$))/g, 'L')))
				.filter(([, y]) => y > 86).map(([x]) => x);
			expect(xs.length).toBeGreaterThan(0);
			return (Math.max(...xs) + Math.min(...xs)) / 2;
		};
		const tobillo = esqueleto(POSICIONES_KIN[id]!, 0).piernas[0]![2]![0];
		const inicio = await dibujarEnPaso(id, 0);
		const llegada = await dibujarEnPaso(id, 700);
		expect(centroDeLosPies(inicio.svg)).toBeGreaterThan(tobillo + 1);
		expect(centroDeLosPies(llegada.svg)).toBeLessThan(tobillo - 1);
	});

	it('dos figuras girando en la misma página usan recortes con id distinto y cada una el suyo', () => {
		document.body.innerHTML = '';
		const primera = mount(FiguraEjercicio, { target: document.body, props: { id, panel: true } });
		const segunda = mount(FiguraEjercicio, { target: document.body, props: { id, panel: true } });
		try {
			flushSync();
			const svgs = [...document.querySelectorAll('svg')] as SVGElement[];
			expect(svgs).toHaveLength(2);
			const ids = svgs.map((svg) => svg.querySelector('clipPath')?.getAttribute('id') ?? '');
			expect(ids[0]).not.toBe('');
			expect(ids[1]).not.toBe('');
			expect(ids[0]).not.toBe(ids[1]);
			for (const [i, svg] of svgs.entries()) {
				const usos = [...svg.querySelectorAll('[clip-path]')].map((e) => e.getAttribute('clip-path'));
				expect(usos.length).toBeGreaterThan(0);
				for (const uso of usos) expect(uso).toBe(`url(#${ids[i]})`);
			}
		} finally {
			unmount(primera);
			unmount(segunda);
			document.body.innerHTML = '';
		}
	});
});

describe('el sonido de los dos toques del bastón', () => {
	const TOQUES = idDeGesto('baston', 'toques');

	function montarVivo(props: Record<string, unknown> = {}): void {
		instancia = mount(KinVivo, {
			target: document.body,
			props: { postura: 'pie', espera: KIN_BASTON_ID, gestos: GESTOS_BASTON, ...props },
		});
		flushSync();
	}

	function limpiar(): void {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
	}

	it('suena el bastón al empezar el gesto y la voz a los 1050 ms, una vez cada uno', async () => {
		vi.useFakeTimers();
		montarVivo({ gestoInicial: TOQUES, voz: 'kin-inicio' });
		expect(sonarMock).toHaveBeenCalledExactlyOnceWith('kin-baston');
		await vi.advanceTimersByTimeAsync(1049);
		flushSync();
		expect(sonarMock).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		flushSync();
		expect(sonarMock.mock.calls).toEqual([['kin-baston'], ['kin-inicio']]);
	});

	it('al tocar a Kin, la voz del pedido llega a los 1050 ms y no al principio', async () => {
		vi.useFakeTimers();
		montarVivo({ pedido: { gesto: TOQUES, vez: 1, voz: 'kin-feliz' }, voz: 'kin-inicio' });
		expect(sonarMock).toHaveBeenCalledExactlyOnceWith('kin-baston');
		await vi.advanceTimersByTimeAsync(1050);
		flushSync();
		expect(sonarMock.mock.calls).toEqual([['kin-baston'], ['kin-feliz']]);
	});

	it('no suena en otro gesto, con conVoz apagada ni con un modal abierto', () => {
		vi.useFakeTimers();
		montarVivo({ gestoInicial: idDeGesto('baston', 'saludar') });
		expect(sonarMock).not.toHaveBeenCalledWith('kin-baston');
		limpiar();
		montarVivo({ gestoInicial: TOQUES, conVoz: false });
		expect(sonarMock).not.toHaveBeenCalled();
		limpiar();
		const modal = document.createElement('div');
		modal.setAttribute('aria-modal', 'true');
		document.body.append(modal);
		montarVivo({ gestoInicial: TOQUES });
		expect(sonarMock).not.toHaveBeenCalled();
	});

	it('la voz pendiente se cancela al desmontar y al cambiar de gesto', async () => {
		vi.useFakeTimers();
		montarVivo({ gestoInicial: TOQUES, voz: 'kin-inicio' });
		await vi.advanceTimersByTimeAsync(300);
		limpiar();
		await vi.advanceTimersByTimeAsync(1000);
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
		montarVivo({ pedido: { gesto: idDeGesto('baston', 'saludar'), vez: 1 }, voz: 'kin-inicio' });
		await vi.advanceTimersByTimeAsync(1200);
		expect(sonarMock).not.toHaveBeenCalledWith('kin-inicio');
	});
});
