// @vitest-environment jsdom

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { FIGURAS, type Figura, type Punto } from '$lib/figuras/figuras';
import { esqueleto } from '$lib/figuras/esqueleto';
import { personaje, type Cinta } from '$lib/figuras/personaje';
import { ESTILO_PERSONAJE } from '$lib/figuras/estilo-personaje';
import { BASE_PERDIDO, type PosturaKin } from '$lib/figuras/bases-kin';
import { FICHAS, entradasDe, idDeGesto } from '$lib/figuras/gestos-kin';
import {
	KIN_DE_PIE_ID, KIN_FESTEJO_ID, KIN_PERDIDO_ID, KIN_TRISTE_ID, POSICIONES_KIN,
} from '$lib/figuras/poses-kin';
import { escenaDeProgreso } from '$lib/kin/escenas-de-pestanas';
import type { EscenaKin } from '$lib/kin/escena';
import { M } from '$lib/mensajes/ui';
import { anunciarPolite } from '$lib/a11y/live-region';
import { guardarAnimaciones } from '$lib/aspecto/movimiento';
import { cuadrosEspaciados } from '../../../tests/fixtures/cuadros-espaciados';
import CabezaPersonaje from './CabezaPersonaje.svelte';
import EscenarioKin from './EscenarioKin.svelte';
import KinVivo from './KinVivo.svelte';

vi.mock('$lib/a11y/live-region', () => ({ anunciarPolite: vi.fn(), anunciarAssertive: vi.fn() }));
vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn(), precargar: vi.fn() }));

const anunciarPoliteMock = vi.mocked(anunciarPolite);
const radio = ESTILO_PERSONAJE.radioCabeza;

const POSTURAS: readonly PosturaKin[] = [
	'pie', 'baston', 'sentado', 'lectura', 'baldosas', 'semana', 'perdido', 'cuerda',
];

function normalizar(p: Punto): Punto {
	const largo = Math.hypot(p[0], p[1]) || 1;
	return [p[0] / largo, p[1] / largo];
}

function pisoDe(f: Figura): number {
	const alturas: number[] = [];
	for (const e of f.entorno) {
		if (e.tipo === 'linea' && e.d.length >= 2 && e.d[0]![1] === e.d[1]![1]) {
			alturas.push(e.d[0]![1]);
		}
	}
	return alturas.length === 0 ? Infinity : Math.min(...alturas);
}

function cintasEsperadas(f: Figura, k: number): Cinta[] {
	const z = esqueleto(f, k);
	const p = personaje(z, f);
	const piezas = f.animo
		? ESTILO_PERSONAJE.cintas.animo[f.animo]
		: ESTILO_PERSONAJE.cintas.piezas;
	const tope = pisoDe(f) - 2.6;
	return piezas.map((pieza) => {
		const direccion = 'caida' in pieza
			? normalizar([
				-p.adelante[0] - pieza.caida * p.arriba[0],
				-p.adelante[1] - pieza.caida * p.arriba[1],
			])
			: normalizar([Math.sign(-p.adelante[0]) * pieza.atras, pieza.abajo]);
		const largo = pieza.largo * radio;
		const finCrudo: Punto = [
			p.puntaTrasera[0] + largo * direccion[0],
			p.puntaTrasera[1] + largo * direccion[1],
		];
		const bajada = Math.max(0, finCrudo[1] - tope);
		const fin: Punto = [
			finCrudo[0] + bajada * Math.sign(p.arriba[0]),
			finCrudo[1] - bajada,
		];
		const medio: Punto = [
			p.puntaTrasera[0] + largo / 2 * direccion[0],
			p.puntaTrasera[1] + largo / 2 * direccion[1],
		];
		const curva = 'curva' in pieza ? pieza.curva : ESTILO_PERSONAJE.cintas.curvaControl;
		return {
			inicio: p.puntaTrasera,
			control: [medio[0], Math.min(medio[1] - curva, tope)],
			fin,
		};
	});
}

function puntoMedio(c: Cinta): Punto {
	return [
		(c.inicio[0] + 2 * c.control[0] + c.fin[0]) / 4,
		(c.inicio[1] + 2 * c.control[1] + c.fin[1]) / 4,
	];
}

let instancia: ReturnType<typeof mount> | undefined;

afterEach(() => {
	if (instancia) unmount(instancia);
	instancia = undefined;
	document.body.innerHTML = '';
	localStorage.clear();
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('las cintas según el ánimo', () => {
	it('con ánimo contento suben y con ánimo triste cuelgan hacia el piso', () => {
		const neutral = POSICIONES_KIN[KIN_DE_PIE_ID]!;
		const contento: Figura = { ...neutral, animo: 'contento' };
		const triste = POSICIONES_KIN[KIN_TRISTE_ID]!;
		const zNeutral = esqueleto(neutral, 1);
		const zContento = esqueleto(contento, 1);
		const zTriste = esqueleto(triste, 1);
		const cNeutral = personaje(zNeutral, neutral).cintas;
		const cContento = personaje(zContento, contento).cintas;
		const cTriste = personaje(zTriste, triste).cintas;

		expect(cContento[0]!.fin[1]).toBeLessThan(cContento[0]!.inicio[1]);
		for (const i of [0, 1]) {
			expect(cContento[i]!.fin[1], `contento cinta ${i}`)
				.toBeLessThan(cNeutral[i]!.fin[1]);
			expect(cTriste[i]!.fin[1], `triste cinta ${i}`)
				.toBeGreaterThan(cTriste[i]!.inicio[1]);
			expect(cTriste[i]!.fin[1], `triste cinta ${i} al piso`)
				.toBeLessThanOrEqual(pisoDe(triste) - 2.6);
		}
	});

	it('las cintas tristes cuelgan por fuera de la cabeza incluso al inclinarla', () => {
		const gestos = ['suspirar', 'tambalear', 'patear'] as const;
		const figuras: Figura[] = [
			POSICIONES_KIN[KIN_TRISTE_ID]!,
			...gestos.map((g) => POSICIONES_KIN[idDeGesto('perdido', g)]!),
		];
		for (const f of figuras) {
			const p = personaje(esqueleto(f, 0), f);
			for (const [i, c] of p.cintas.entries()) {
				const fin = Math.hypot(c.fin[0] - p.centro[0], c.fin[1] - p.centro[1]);
				const medio = puntoMedio(c);
				const distanciaMedio = Math.hypot(medio[0] - p.centro[0], medio[1] - p.centro[1]);
				expect(fin, `punta ${i}`).toBeGreaterThan(radio);
				expect(distanciaMedio, `punto medio ${i}`).toBeGreaterThan(radio);
			}
			expect(p.cintas[0]!.fin[1], 'la primera cinta cae más abajo que el centro')
				.toBeGreaterThan(p.centro[1]);
		}
	});

	it('las cintas de cada ánimo salen de las medidas del estilo en la pantalla', () => {
		const figuras: Figura[] = [
			{ ...POSICIONES_KIN[KIN_DE_PIE_ID]!, animo: 'contento' },
			POSICIONES_KIN[KIN_TRISTE_ID]!,
			POSICIONES_KIN[KIN_DE_PIE_ID]!,
		];
		for (const f of figuras) {
			for (const k of [0, 1]) {
				const actual = personaje(esqueleto(f, k), f).cintas;
				expect(actual, `ánimo ${f.animo ?? 'ninguno'} postura ${k}`)
					.toEqual(cintasEsperadas(f, k));
			}
		}
	});

	it('sin ánimo las cintas siguen la caída del marco de la cabeza', () => {
		for (const [id, f] of Object.entries({ ...FIGURAS, ...POSICIONES_KIN })) {
			if (f.animo || f.frente || f.lateral) continue;
			for (const k of [0, 1]) {
				const actual = personaje(esqueleto(f, k), f).cintas;
				expect(actual, `${id} postura ${k}`).toEqual(cintasEsperadas(f, k));
			}
		}
	});
});

describe('la boca de Kin', () => {
	function dibujar(f: Figura, nivel: 'chico' | 'mediano' | 'grande'): void {
		instancia = mount(CabezaPersonaje, {
			target: document.body,
			props: {
				z: esqueleto(f, 1),
				f,
				movimiento: false,
				nivel,
			},
		});
		flushSync();
	}

	function boca(): SVGPathElement | null {
		return document.querySelector('path.boca');
	}

	function par(p: Punto): string {
		return `${+p[0].toFixed(1)} ${+p[1].toFixed(1)}`;
	}

	function esperada(f: Figura, cual: 'contento' | 'tranquila' | 'triste', lado: 'frente' | 'perfil'): string {
		const p = personaje(esqueleto(f, 1), f);
		const punto = (frag: readonly [number, number]): Punto => [
			p.centro[0] + (frag[0] * p.adelante[0] + frag[1] * p.arriba[0]) * radio,
			p.centro[1] + (frag[0] * p.adelante[1] + frag[1] * p.arriba[1]) * radio,
		];
		const [inicio, control, fin] = ESTILO_PERSONAJE.boca[cual][lado];
		return `M${par(punto(inicio))}Q${par(punto(control))} ${par(punto(fin))}`;
	}

	it('de perfil, cada ánimo tiene su boca y las tres son distintas', () => {
		const dibujos = new Set<string>();
		for (const [animo, cual] of [['contento', 'contento'], [undefined, 'tranquila'], ['triste', 'triste']] as const) {
			const f: Figura = { ...POSICIONES_KIN[KIN_DE_PIE_ID]!, animo };
			for (const nivel of ['mediano', 'grande'] as const) {
				dibujar(f, nivel);
				expect(boca()?.getAttribute('d'), `${cual} ${nivel}`).toBe(esperada(f, cual, 'perfil'));
				expect(boca()?.style.strokeWidth).toBe(String(ESTILO_PERSONAJE.boca.grosor));
				unmount(instancia!);
				instancia = undefined;
			}
			dibujos.add(esperada(f, cual, 'perfil'));
		}
		expect(dibujos.size).toBe(3);
	});

	it('de frente sonríe al festejar y sin ánimo queda tranquila', () => {
		const festejo = POSICIONES_KIN[KIN_FESTEJO_ID]!;
		dibujar(festejo, 'grande');
		expect(boca()?.getAttribute('d')).toBe(esperada(festejo, 'contento', 'frente'));
		unmount(instancia!);
		const quieto: Figura = { ...festejo, animo: undefined };
		dibujar(quieto, 'grande');
		expect(boca()?.getAttribute('d')).toBe(esperada(quieto, 'tranquila', 'frente'));
	});

	it('todos los gestos y esperas de Kin tienen boca en grande, y en chico ninguno', () => {
		const figuras = Object.entries(POSICIONES_KIN);
		expect(figuras.length).toBeGreaterThan(20);
		for (const [id, f] of figuras) {
			for (const [nivel, hay] of [['grande', true], ['chico', false]] as const) {
				dibujar(f, nivel);
				expect(boca() !== null, `${id} ${nivel}`).toBe(hay);
				unmount(instancia!);
				instancia = undefined;
			}
		}
	});
});

describe('el ánimo de los gestos y de la espera', () => {
	it('solo los gestos contentos y tristes llevan ánimo', () => {
		const contentos = [
			'kin-pie-saludar', 'kin-baston-saludar', 'kin-sentado-saludar',
			'kin-pie-saltitos', 'kin-baston-saltitos', 'kin-pie-musculos',
			'kin-baston-musculo', 'kin-sentado-musculo',
			'kin-baldosas-festejar', 'kin-perdido-animarse',
		];
		const tristes = [
			'kin-perdido-suspirar', 'kin-perdido-tambalear', 'kin-perdido-patear',
			'kin-perdido-girar', 'kin-perdido-buscar', 'kin-perdido-rascar',
		];
		const conAnimo = Object.entries(POSICIONES_KIN)
			.filter(([, f]) => f.animo !== undefined)
			.sort(([a], [b]) => a.localeCompare(b));
		expect(conAnimo.map(([id, f]) => [id, f.animo])).toEqual([
			...contentos.map((id) => [id, 'contento']),
			...tristes.map((id) => [id, 'triste']),
			[KIN_FESTEJO_ID, 'contento'],
			[KIN_TRISTE_ID, 'triste'],
		].sort(([a], [b]) => a.localeCompare(b)));
		for (const postura of POSTURAS) {
			for (const { id, figura } of entradasDe(postura)) {
				if (!contentos.includes(id) && !tristes.includes(id)) {
					expect(figura.animo, id).toBeUndefined();
				}
			}
		}
		expect(FICHAS.pie.saludar.animo).toBe('contento');
		expect(FICHAS.perdido.patear.animo).toBe('triste');
	});

	it('la espera triste comparte la postura de partida de los gestos de perdido', () => {
		const f = POSICIONES_KIN[KIN_TRISTE_ID]!;
		expect(f.animo).toBe('triste');
		expect(f.inicio).toEqual(BASE_PERDIDO.inicio);
		expect(f.llegada).toBe(f.inicio);
		expect(f.quieta).toBe(true);
		for (const { id, figura } of entradasDe('perdido')) {
			expect(f.inicio, id).toEqual(figura.inicio);
		}
	});

	it('cada situación de Progreso espera en la pose que le corresponde', () => {
		const base = {
			nombre: 'Ana', ahora: 0, racha: 0, mejorRacha: 0, sesiones: 0,
			hechasSemana: 0, meta: 3, tiempoMinutos: 0, faltanSemana: 3,
			semanaCompleta: false, diasRestantes: 1, semanasDesdeCorte: null,
			ejercicioMasHecho: null, fechaPrimeraSesion: null, ultimaSesion: null,
			terminoHoy: false,
		};
		expect(escenaDeProgreso('conRacha', { ...base, racha: 3 }).espera).toBe(KIN_DE_PIE_ID);
		expect(escenaDeProgreso('rachaPerdida', { ...base, semanasDesdeCorte: 1 }).espera)
			.toBe(KIN_TRISTE_ID);
		expect(escenaDeProgreso('retomando', base).espera).toBe(KIN_DE_PIE_ID);
		expect(escenaDeProgreso('sinRachaAun', { ...base, faltanSemana: 2, diasRestantes: 3 }).espera).toBe(KIN_DE_PIE_ID);
		expect(escenaDeProgreso('sinSesiones', base).espera).toBe(KIN_DE_PIE_ID);
		expect(escenaDeProgreso('trasDolor', base).espera).toBe(KIN_DE_PIE_ID);
	});
});

describe('lo que oye quien usa lector', () => {
	it('los textos de los gestos y de la espera triste dicen lo que se ve', () => {
		expect(M.kin.gestos.saludar).toBe('Kin saluda con una sonrisa');
		expect(M.kin.gestos.saltitos).toBe('Kin da dos saltitos de alegría');
		expect(M.kin.gestos.musculos).toBe('Kin muestra los músculos con orgullo');
		expect(M.kin.gestos.contar).toBe('Kin cuenta los días de la semana con los dedos');
		expect(M.kin.gestos.animarse).toBe('Kin levanta los brazos y sonríe');
		expect(M.kin.triste).toBe('Kin, de pie, con la cabeza baja');
	});

	it('nombra la espera triste y la espera de pie con lo que se ve', () => {
		guardarAnimaciones('desactivadas');
		instancia = mount(KinVivo, {
			target: document.body,
			props: { postura: 'pie', espera: KIN_TRISTE_ID },
		});
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('aria-label'))
			.toBe('Kin, de pie, con la cabeza baja');
		unmount(instancia);
		instancia = undefined;

		instancia = mount(KinVivo, {
			target: document.body,
			props: { postura: 'pie', espera: KIN_PERDIDO_ID },
		});
		flushSync();
		expect(document.querySelector('[data-figura]')?.getAttribute('aria-label'))
			.toBe('Kin, de pie');
	});

	it('anuncia el gesto contento por la región cortés y espera entre anuncios', async () => {
		vi.useFakeTimers();
		cuadrosEspaciados();
		vi.spyOn(Math, 'random').mockReturnValue(0);
		anunciarPoliteMock.mockClear();
		const escena: EscenaKin = {
			clave: 'animo',
			texto: 'Hola',
			espera: KIN_TRISTE_ID,
			gestos: [idDeGesto('pie', 'saludar')],
			saludo: { tipo: 'gesto', id: idDeGesto('pie', 'saludar') },
			respuestas: [],
			voz: 'kin-triste',
			pila: 0,
		};
		instancia = mount(EscenarioKin, { target: document.body, props: { escena } });
		flushSync();
		expect(anunciarPoliteMock).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(8000);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledExactlyOnceWith('Kin saluda con una sonrisa');
		await vi.advanceTimersByTimeAsync(9400);
		flushSync();
		expect(anunciarPoliteMock).toHaveBeenCalledTimes(1);
		expect(anunciarPoliteMock).not.toHaveBeenCalledWith('Kin, de pie, con la cabeza baja');
	});

	it('sin animaciones la espera triste se ve quieta con las cintas caídas', () => {
		guardarAnimaciones('desactivadas');
		const f = POSICIONES_KIN[KIN_TRISTE_ID]!;
		const z = esqueleto(f, 1);
		const p = personaje(z, f);
		expect(p.cintas.every((c) => c.fin[1] > c.inicio[1])).toBe(true);
		expect(f.inicio).toEqual(f.llegada);
	});
});
