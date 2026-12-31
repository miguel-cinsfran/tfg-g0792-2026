// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FIGURAS, type Figura, type Postura, type Punto } from './figuras';
import { esqueleto, LARGO, mezcla, recta } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { personaje } from './personaje';
import { idDeGesto } from './gestos-kin';
import { KIN_FESTEJO_ID, POSICIONES_KIN } from './poses-kin';
import { cuadroRecortadoDe } from '$lib/components/FiguraEjercicio.svelte';
import { cuadroRitmo } from './ritmo-figura';
import { posturaDemostracion } from './reloj-figura';
import { partituraDeRitmo, type Golpe } from '$lib/sonido/partitura';
import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
import { mount, unmount, flushSync } from 'svelte';

const compas = vi.hoisted(() => ({
	visible: null as { ceroMs: number; golpes: readonly Golpe[] } | null,
}));

vi.mock('$lib/sesion/acompanar', () => ({
	acompanante: { compasVisible: () => compas.visible },
}));

type Esqueleto = ReturnType<typeof esqueleto>;

const PASOS = Array.from({ length: 21 }, (_, i) => Number((i * 0.05).toFixed(2)));
const TODAS = { ...FIGURAS, ...POSICIONES_KIN };

function distancia(a: Punto, b: Punto): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function angulo(a: Punto, b: Punto, c: Punto): number {
	const u: Punto = [a[0] - b[0], a[1] - b[1]];
	const v: Punto = [c[0] - b[0], c[1] - b[1]];
	const coseno = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
	return (Math.acos(Math.max(-1, Math.min(1, coseno))) * 180) / Math.PI;
}

function inclinacionAlPiso(a: Punto, b: Punto): number {
	const inclinacion = Math.abs((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
	return Math.min(inclinacion, 180 - inclinacion);
}

function iguales(a: Punto, b: Punto): boolean {
	return a[0] === b[0] && a[1] === b[1];
}

function tramos(f: Figura): [number, number][] {
	return f.medio ? [[0, 0.5], [0.5, 1]] : [[0, 1]];
}

function puntosDelCuerpo(z: Esqueleto, f: Figura): { punto: Punto; radio: number }[] {
	const M = ESTILO_PERSONAJE.miembro;
	const radio = ESTILO_PERSONAJE.radioCabeza;
	const p = personaje(z, f);
	const lente = p.lente;
	const puntos: { punto: Punto; radio: number }[] = [
		{ punto: p.centro, radio },
		{ punto: [p.centro[0] - radio, p.centro[1]], radio: 0 },
		{ punto: [p.centro[0] + radio, p.centro[1]], radio: 0 },
		{ punto: [p.centro[0], p.centro[1] - radio], radio: 0 },
		{ punto: [p.centro[0], p.centro[1] + radio], radio: 0 },
		...z.hombros.map((q) => ({ punto: q, radio: 0 })),
		...z.brazos.flatMap((b) => [
			{ punto: b[0]!, radio: 0 },
			{ punto: b[1]!, radio: M.brazo[1]! },
			{ punto: b[2]!, radio: M.mano },
		]),
		...z.piernas.flatMap((pierna) => [
			{ punto: pierna[0]!, radio: 0 },
			{ punto: pierna[1]!, radio: M.pierna[1]! },
			{ punto: pierna[2]!, radio: M.pierna[2]! },
			{ punto: pierna[3]!, radio: M.zapatilla[1] },
		]),
		...p.vincha.map((q) => ({ punto: q, radio: ESTILO_PERSONAJE.vincha.filete })),
		...p.cintas.flatMap((c) => [
			{ punto: c.inicio, radio: ESTILO_PERSONAJE.cintas.grosor / 2 },
			{ punto: c.control, radio: ESTILO_PERSONAJE.cintas.grosor / 2 },
			{ punto: c.fin, radio: ESTILO_PERSONAJE.cintas.grosor / 2 },
		]),
	];
	const lentePuntos = lente.tipo === 'perfil'
		? [...lente.contorno, ...lente.reflejo, ...lente.patilla]
		: [...lente.contorno.flat(), ...lente.reflejos.flat(), ...lente.puente];
	for (const q of lentePuntos) puntos.push({ punto: q, radio: ESTILO_PERSONAJE.lentePerfil.borde });
	return puntos;
}

describe('los recorridos de Kin', () => {
	it('el brazo y el antebrazo conservan su largo o el acortamiento de cada postura', () => {
		const factor = (p: Postura, i: number): number =>
			Array.isArray(p.brazo) ? p.brazo[i]! : p.brazo ?? 1;
		for (const [id, f] of Object.entries(TODAS)) {
			if (f.lateral) continue;
			for (const k of [0, 0.25, 0.5, 0.75, 1]) {
				const a = f.medio && k > 0.5 ? f.medio : f.inicio;
				const b = f.medio && k <= 0.5 ? f.medio : f.llegada;
				const paso = f.medio ? (k <= 0.5 ? k * 2 : (k - 0.5) * 2) : k;
				const z = esqueleto(f, k);
				for (const i of [0, 1]) {
					const acortar = mezcla(factor(a, i), factor(b, i), paso);
					expect(distancia(z.brazos[i]![0]!, z.brazos[i]![1]!), `${id} k=${k} brazo ${i}`)
						.toBeCloseTo(LARGO.brazo * acortar, 1);
					expect(distancia(z.brazos[i]![1]!, z.brazos[i]![2]!), `${id} k=${k} antebrazo ${i}`)
						.toBeCloseTo(LARGO.antebrazo * (f.escorzo?.antebrazo ?? 1) * acortar, 1);
				}
			}
		}
	});

	it('al festejar los brazos se abren desde los hombros sin cruzar el pecho', () => {
		const f = POSICIONES_KIN[KIN_FESTEJO_ID]!;
		for (const k of PASOS) {
			const z = esqueleto(f, k);
			for (const lado of [0, 1]) {
				const brazo = z.brazos[lado]!;
				const hombro = z.hombros[lado]!;
				expect(brazo[1]![0], `codo ${lado} k=${k}`)
					.toBe(lado === 0 ? Math.max(brazo[1]![0], hombro[0]) : Math.min(brazo[1]![0], hombro[0]));
				expect(brazo[2]![0], `mano ${lado} k=${k}`)
					.toBe(lado === 0 ? Math.max(brazo[2]![0], hombro[0]) : Math.min(brazo[2]![0], hombro[0]));
			}
		}
	});

	it('en las figuras con arco la mano conserva el radio al hombro del tramo', () => {
		for (const [id, f] of Object.entries(TODAS)) {
			if (!f.arco) continue;
			for (const [inicio, fin] of tramos(f)) {
				const a = inicio === 0 ? f.inicio : f.medio!;
				const b = fin === 1 ? f.llegada : f.medio!;
				const za = esqueleto(f, inicio);
				const zb = esqueleto(f, fin);
				for (let i = 0; i < 2; i++) {
					if (iguales(a.manos[i]!, b.manos[i]!)) continue;
					const radioA = distancia(za.brazos[i]![2]!, za.hombros[i]!);
					const radioB = distancia(zb.brazos[i]![2]!, zb.hombros[i]!);
					const minimo = Math.min(radioA, radioB) - 0.05;
					const maximo = Math.max(radioA, radioB) + 0.05;
					for (const paso of PASOS) {
						const k = inicio + (fin - inicio) * paso;
						const z = esqueleto(f, k);
						const radio = distancia(z.brazos[i]![2]!, z.hombros[i]!);
						expect(radio, `${id} mano ${i} k=${k.toFixed(2)}`).toBeGreaterThanOrEqual(minimo);
						expect(radio, `${id} mano ${i} k=${k.toFixed(2)}`).toBeLessThanOrEqual(maximo);
					}
				}
			}
		}
	});

	it('los arcos de más de media vuelta pasan por delante del hombro', () => {
		for (const [id, f] of Object.entries(TODAS)) {
			if (!f.arco) continue;
			const hombrosDe = (p: Postura): Punto[] => {
				const h = recta(p.cadera, p.tronco, LARGO.tronco);
				return f.frente
					? [[h[0] + 7, h[1] - (p.hombros ?? 0)], [h[0] - 7, h[1] - (p.hombros ?? 0)]]
					: [h, h];
			};
			for (const [inicio, fin] of tramos(f)) {
				const a = inicio === 0 ? f.inicio : f.medio!;
				const b = fin === 1 ? f.llegada : f.medio!;
				const sa = hombrosDe(a);
				const sb = hombrosDe(b);
				for (let i = 0; i < 2; i++) {
					const lado = f.arco === 'abierto' && i === 1 ? -1 : 1;
					const angA = Math.atan2(
						sa[i]![1] - a.manos[i]![1], (a.manos[i]![0] - sa[i]![0]) * lado,
					);
					const angB = Math.atan2(
						sb[i]![1] - b.manos[i]![1], (b.manos[i]![0] - sb[i]![0]) * lado,
					);
					if (Math.abs(angB - angA) <= Math.PI) continue;
					for (const paso of PASOS) {
						const k = inicio + (fin - inicio) * paso;
						const z = esqueleto(f, k);
						expect(
							(z.brazos[i]![2]![0] - z.hombros[i]![0]) * lado,
							`${id} mano ${i} k=${k.toFixed(2)}`,
						).toBeGreaterThanOrEqual(-10);
					}
				}
			}
		}
	});

	it('al marchar se levantan las dos piernas, una en cada vuelta', () => {
		const f = POSICIONES_KIN[idDeGesto('pie', 'marcha')]!;
		const levantadas: [boolean, boolean] = [false, false];
		for (let t = 0; t < 2800; t += 50) {
			const k = posturaDemostracion(t, f)!;
			const otroLado = t >= 700 * f.gesto!;
			const z = esqueleto(f, k, otroLado);
			for (const i of [0, 1]) {
				if (z.piernas[i]![2]![1] < 80) levantadas[i] = true;
			}
		}
		expect(levantadas).toEqual([true, true]);
		const primera = esqueleto(f, 1, false);
		const segunda = esqueleto(f, 1, true);
		expect(primera.piernas[0]![2]![1]).toBeLessThan(80);
		expect(primera.piernas[1]![2]![1]).toBeGreaterThan(85);
		expect(segunda.piernas[1]![2]![1]).toBeLessThan(80);
		expect(segunda.piernas[0]![2]![1]).toBeGreaterThan(85);
	});

	it('en la extensión cruzada se estiran los dos brazos y las dos piernas en una repetición', () => {
		const f = FIGURAS['ej-073-core-extension-cruzada']!;
		const golpes = partituraDeRitmo(1, 3);
		const extendidos: [boolean, boolean, boolean, boolean] = [false, false, false, false];
		for (let t = 0; t <= 3000; t += 25) {
			const cuadro = cuadroRitmo(t, golpes, 'ritmo', 1, true);
			const z = esqueleto(f, cuadro.k, cuadro.otroLado);
			for (const i of [0, 1]) {
				if (angulo(z.brazos[i]![0]!, z.brazos[i]![1]!, z.brazos[i]![2]!) > 165) {
					extendidos[i] = true;
				}
				if (angulo(z.piernas[i]![0]!, z.piernas[i]![1]!, z.piernas[i]![2]!) > 165) {
					extendidos[2 + i] = true;
				}
			}
		}
		expect(extendidos).toEqual([true, true, true, true]);
	});

	it('en toda figura con alterna los dos lados coinciden en la postura a', () => {
		for (const [id, f] of Object.entries(TODAS)) {
			if (!f.alterna) continue;
			expect(iguales(f.inicio.manos[0]!, f.inicio.manos[1]!), `${id} manos`).toBe(true);
			expect(iguales(f.inicio.pies[0]!, f.inicio.pies[1]!), `${id} pies`).toBe(true);
		}
	});

	it('al saludar y al mostrar los músculos el brazo no baja del todo entre las dos vueltas', () => {
		for (const id of [
			idDeGesto('pie', 'saludar'), idDeGesto('pie', 'musculos'),
			idDeGesto('sentado', 'saludar'),
		]) {
			const f = POSICIONES_KIN[id]!;
			let minimo = 1;
			for (let t = 700; t <= 2100; t += 10) {
				minimo = Math.min(minimo, posturaDemostracion(t, f)!);
			}
			expect(minimo, id).toBeGreaterThanOrEqual(0.7 - 1e-9);
		}
	});

	it('sin postura intermedia un pie a la misma altura no se desliza', () => {
		for (const [id, f] of Object.entries(FIGURAS)) {
			if (f.medio) continue;
			for (const i of [0, 1]) {
				if (f.inicio.pies[i]![1] !== f.llegada.pies[i]![1]) continue;
				expect(distancia(f.inicio.pies[i]!, f.llegada.pies[i]!), `${id} pie ${i}`).toBeLessThan(0.01);
			}
		}
	});

	it('en la flexión en pica el antebrazo no se acuesta en el piso', () => {
		const f = FIGURAS['ej-011-push-v-pike-estandar']!;
		for (const k of PASOS) {
			const z = esqueleto(f, k);
			for (const brazo of z.brazos) {
				expect(inclinacionAlPiso(brazo[1]!, brazo[2]!), `k=${k}`).toBeGreaterThanOrEqual(25);
			}
		}
	});

	it('en la dominada negativa los pies llegan a la tapa y arriba el mentón supera la barra', () => {
		const f = FIGURAS['ej-032-pull-v-dominada-negativa']!;
		const tapa = f.entorno.find((e) => e.tipo === 'caja');
		expect(tapa?.tipo).toBe('caja');
		const colgado = esqueleto(f, 1);
		for (const pierna of colgado.piernas) {
			expect(Math.abs(pierna[3]![1] - tapa!.y)).toBeLessThan(3);
		}
		const arriba = esqueleto(f, 0);
		const barra = f.entorno.find((e) => e.tipo === 'barra');
		expect(personaje(arriba, f).centro[1] + ESTILO_PERSONAJE.radioCabeza)
			.toBeLessThan(barra!.y);
	});

	it('ninguna parte del cuerpo más su radio sale del cuadro recortado', () => {
		const fallos: string[] = [];
		for (const [id, f] of Object.entries(TODAS)) {
			const [vx, vy, ancho, alto] = cuadroRecortadoDe([f]).split(/\s+/).map(Number);
			for (const k of PASOS) {
				for (const otroLado of [false, true]) {
					const z = esqueleto(f, k, otroLado);
					for (const { punto: [x, y], radio } of puntosDelCuerpo(z, f)) {
						if (x - radio < vx! - 0.05 || x + radio > vx! + ancho! + 0.05
							|| y - radio < vy! - 0.05 || y + radio > vy! + alto! + 0.05) {
							fallos.push(`${id} k=${k} lado=${otroLado}: (${x.toFixed(1)}, ${y.toFixed(1)}) r=${radio}`);
						}
					}
				}
			}
		}
		expect(fallos.slice(0, 20), fallos.join('\n')).toEqual([]);
	});
});

describe('el componente pasa el lado al esqueleto', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	function alturaTobillo(svg: SVGElement, cercana: boolean): number {
		const paths = cercana
			? Array.from(svg.querySelectorAll('path.short'))
				.filter((p) => !p.classList.contains('pierna-lejos'))
			: Array.from(svg.querySelectorAll('path.short-lejos.pierna-lejos'));
		const d = paths.at(-1)?.getAttribute('d') ?? '';
		return Number((d.match(/-?\d+(?:\.\d+)?/g) ?? [])[1]);
	}

	it('al marchar levanta la pierna derecha en la primera vuelta y la izquierda en la segunda', async () => {
		vi.useFakeTimers();
		vi.stubGlobal('matchMedia', () => ({
			matches: false, media: '', onchange: null,
			addListener: vi.fn(), removeListener: vi.fn(),
			addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
		}));
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: idDeGesto('pie', 'marcha'), animada: true, panel: true },
		});
		flushSync();
		const svg = document.querySelector('svg') as SVGElement;
		await vi.advanceTimersByTimeAsync(700);
		flushSync();
		expect(alturaTobillo(svg, true)).toBeLessThan(80);
		expect(alturaTobillo(svg, false)).toBeGreaterThan(85);
		await vi.advanceTimersByTimeAsync(1400);
		flushSync();
		expect(alturaTobillo(svg, false)).toBeLessThan(80);
		expect(alturaTobillo(svg, true)).toBeGreaterThan(85);
	});
});

describe('la serie alterna los dos lados en la extensión cruzada', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		compas.visible = null;
		vi.useFakeTimers();
		vi.stubGlobal('matchMedia', () => ({
			matches: false, media: '', onchange: null,
			addListener: vi.fn(), removeListener: vi.fn(),
			addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
		}));
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
		compas.visible = null;
		localStorage.clear();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	function montar(props: { id: string; ritmo: 'ritmo' | 'libre' }): SVGElement {
		instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { ...props, panel: true, segPorRep: 3 },
		});
		flushSync();
		return document.querySelector('svg') as SVGElement;
	}

	function puntaDe(svg: SVGElement, lejos: boolean): Punto {
		const paths = lejos
			? Array.from(svg.querySelectorAll('path.short-lejos.pierna-lejos'))
			: Array.from(svg.querySelectorAll('path.short'))
				.filter((p) => !p.classList.contains('pierna-lejos'));
		const numeros = (paths.at(-1)?.getAttribute('d') ?? '').match(/-?\d+(?:\.\d+)?/g) ?? [];
		return [Number(numeros[0]), Number(numeros[1])];
	}

	function manoDe(svg: SVGElement, lejos: boolean): Punto {
		const clase = lejos ? 'brazo-lejos' : 'brazo-cerca';
		const path = Array.from(svg.querySelectorAll(`path.${clase}`))
			.find((p) => (p.getAttribute('d') ?? '').includes('A2.3 2.3'));
		const numeros = (path?.getAttribute('d') ?? '').match(/-?\d+(?:\.\d+)?/g) ?? [];
		return [Number(numeros[0]) + ESTILO_PERSONAJE.miembro.mano, Number(numeros[1])];
	}

	async function comprobarDosLados(ritmo: 'ritmo' | 'libre'): Promise<void> {
		if (ritmo === 'ritmo') {
			compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 3) };
		}
		const svg = montar({ id: 'ej-073-core-extension-cruzada', ritmo });
		await vi.advanceTimersByTimeAsync(770);
		flushSync();
		const pieLejos = puntaDe(svg, true)[0] < 15;
		const brazoLejos = manoDe(svg, true)[1] < 70;
		expect(puntaDe(svg, pieLejos)[0], `${ritmo} primera pierna`).toBeLessThan(15);
		expect(manoDe(svg, brazoLejos)[1], `${ritmo} primer brazo`).toBeLessThan(70);
		expect(puntaDe(svg, !pieLejos)[0], `${ritmo} primera contraria`).toBeGreaterThan(20);

		await vi.advanceTimersByTimeAsync(1500);
		flushSync();
		expect(puntaDe(svg, !pieLejos)[0], `${ritmo} segunda pierna`).toBeLessThan(15);
		expect(manoDe(svg, !brazoLejos)[1], `${ritmo} segundo brazo`).toBeLessThan(70);
		expect(puntaDe(svg, pieLejos)[0], `${ritmo} segunda contraria`).toBeGreaterThan(20);
	}

	it('con ritmo extiende primero un lado y en la segunda mitad el otro', async () => {
		await comprobarDosLados('ritmo');
	});

	it('con libre extiende primero un lado y en la segunda mitad el otro', async () => {
		await comprobarDosLados('libre');
	});

	it('en un ejercicio sin alterna no cambia de lado durante la serie', async () => {
		for (const ritmo of ['ritmo', 'libre'] as const) {
			if (instancia) {
				unmount(instancia);
				document.body.innerHTML = '';
			}
			if (ritmo === 'ritmo') {
				compas.visible = { ceroMs: 0, golpes: partituraDeRitmo(1, 3) };
			}
			const svg = montar({ id: 'ej-060-uni-zancada-estatica', ritmo });
			for (let t = 0; t < 3000; t += 250) {
				await vi.advanceTimersByTimeAsync(250);
				flushSync();
				expect(puntaDe(svg, false)[0], `${ritmo} t=${t} pierna cercana`).toBeGreaterThan(55);
				expect(puntaDe(svg, true)[0], `${ritmo} t=${t} pierna lejana`).toBeLessThan(35);
			}
		}
	});
});
