import { describe, it, expect } from 'vitest';
import { FIGURAS } from './figuras';
import type { Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { nivelDetalle, personaje, type Personaje } from './personaje';

type Esqueleto = ReturnType<typeof esqueleto>;

const GIRO = (37 * Math.PI) / 180;
const HV = ESTILO_PERSONAJE.cabeza.alturaVincha;
const MEDIO_VINCHA = Math.sqrt(1 - HV ** 2) - ESTILO_PERSONAJE.vincha.margen;

function posturas(): { id: string; f: (typeof FIGURAS)[string]; k: number }[] {
	const salida: { id: string; f: (typeof FIGURAS)[string]; k: number }[] = [];
	for (const [id, f] of Object.entries(FIGURAS)) {
		for (const k of [0, 1]) salida.push({ id, f, k });
	}
	return salida;
}

function producto(a: Punto, b: Punto): number {
	return a[0] * b[0] + a[1] * b[1];
}

function girar(z: Esqueleto): Esqueleto {
	const g = (p: Punto): Punto => [
		z.cadera[0] + (p[0] - z.cadera[0]) * Math.cos(GIRO) - (p[1] - z.cadera[1]) * Math.sin(GIRO),
		z.cadera[1] + (p[0] - z.cadera[0]) * Math.sin(GIRO) + (p[1] - z.cadera[1]) * Math.cos(GIRO),
	];
	return {
		...z,
		hombro: g(z.hombro),
		cabeza: g(z.cabeza),
		brazos: z.brazos.map((brazo) => brazo.map(g)),
		piernas: z.piernas.map((pierna) => pierna.map(g)),
		hombros: z.hombros.map(g),
	};
}

function enMarco(p: Personaje, _z: Esqueleto, punto: Punto): Punto {
	const dx = punto[0] - p.centro[0];
	const dy = punto[1] - p.centro[1];
	return [
		dx * p.adelante[0] + dy * p.adelante[1],
		dx * p.arriba[0] + dy * p.arriba[1],
	];
}

function puntosDelLente(p: Personaje): Punto[] {
	if (p.lente.tipo === 'perfil') {
		return [...p.lente.contorno, ...p.lente.reflejo, ...p.lente.patilla];
	}
	return [
		...p.lente.contorno.flat(), ...p.lente.reflejos.flat(), ...p.lente.puente,
	];
}

function centrosDeFrente(p: Personaje): [Punto, Punto] {
	if (p.lente.tipo !== 'frente') throw new Error('la figura no es de frente');
	return p.lente.centros;
}

describe('el nivel de detalle del personaje', () => {
	it('los umbrales parten el ancho medido en tres niveles', () => {
		expect(ESTILO_PERSONAJE.detalle.umbralMediano).toBe(72);
		expect(ESTILO_PERSONAJE.detalle.umbralGrande).toBe(160);
		expect(nivelDetalle(71, false)).toBe('chico');
		expect(nivelDetalle(72, false)).toBe('mediano');
		expect(nivelDetalle(159, false)).toBe('mediano');
		expect(nivelDetalle(160, false)).toBe('grande');
	});

	it('sin ancho medido decide si la figura es un panel', () => {
		expect(nivelDetalle(null, false)).toBe('chico');
		expect(nivelDetalle(null, true)).toBe('grande');
	});
});

describe('el personaje de las figuras', () => {
	it('la mirada siempre vale 1 o -1', () => {
		for (const { id, f, k } of posturas()) {
			const mirada = personaje(esqueleto(f, k), f).mirada;
			expect([1, -1], `${id} postura ${k}`).toContain(mirada);
		}
	});

	it('la vincha cruza la cabeza perpendicular al cuello', () => {
		for (const { id, f, k } of posturas()) {
			const z = esqueleto(f, k);
			const { vincha } = personaje(z, f);
			const trazo: Punto = [
				vincha[1][0] - vincha[0][0],
				vincha[1][1] - vincha[0][1],
			];
			const cuello: Punto = [z.cabeza[0] - z.hombro[0], z.cabeza[1] - z.hombro[1]];
			expect(Math.abs(producto(trazo, cuello)), `${id} postura ${k}`).toBeLessThan(0.01);
		}
	});

	it('los extremos de la vincha quedan dentro de la cabeza', () => {
		const limite = ESTILO_PERSONAJE.radioCabeza + 0.2;
		for (const { id, f, k } of posturas()) {
			const p = personaje(esqueleto(f, k), f);
			for (const extremo of p.vincha) {
				const distancia = Math.hypot(extremo[0] - p.centro[0], extremo[1] - p.centro[1]);
				expect(distancia, `${id} postura ${k}`).toBeLessThanOrEqual(limite);
			}
		}
	});

	it('el personaje no tiene ojos', () => {
		for (const { id, f, k } of posturas()) {
			expect(Object.keys(personaje(esqueleto(f, k), f)), `${id} postura ${k}`)
				.not.toContain('ojos');
		}
	});

	it('la punta trasera es el extremo de la vincha del lado de menos adelante', () => {
		for (const { id, f, k } of posturas()) {
			const z = esqueleto(f, k);
			const p = personaje(z, f);
			const radio = ESTILO_PERSONAJE.radioCabeza;
			const local = enMarco(p, z, p.puntaTrasera);
			expect(local[0] / radio, `${id} postura ${k}`).toBeCloseTo(-MEDIO_VINCHA, 9);
			expect(local[1] / radio, `${id} postura ${k}`).toBeCloseTo(HV, 9);
		}
	});

	it('las de frente y las laterales no tienen cintas y las de perfil tienen dos', () => {
		for (const { id, f, k } of posturas()) {
			expect(personaje(esqueleto(f, k), f).cintas.length, `${id} postura ${k}`)
				.toBe(f.frente || f.lateral ? 0 : 2);
		}
	});

	it('la flexión de rodillas mira hacia atrás aunque la cabeza esté adelante', () => {
		const id = 'ej-003-push-h-flexion-rodillas';
		const f = FIGURAS[id]!;
		for (const k of [0, 1]) {
			expect(personaje(esqueleto(f, k), f).mirada, `postura ${k}`).toBe(-1);
		}
	});

	it('la mirada de una flexión conocida no cambia con la postura', () => {
		const id = 'ej-004-push-h-flexion-estandar';
		const f = FIGURAS[id]!;
		for (const k of [0, 1]) {
			expect(personaje(esqueleto(f, k), f).mirada, `postura ${k}`).toBe(1);
		}
	});

	it('las medidas del personaje salen del estilo', () => {
		const radio = ESTILO_PERSONAJE.radioCabeza;
		const perfil = FIGURAS['ej-001-push-h-flexion-pared']!;
		const zPerfil = esqueleto(perfil, 1);
		const p = personaje(zPerfil, perfil);
		expect(p.lente.tipo).toBe('perfil');
		if (p.lente.tipo !== 'perfil') return;
		const centroLente = enMarco(p, zPerfil, p.lente.centro);
		expect(centroLente[0] / radio).toBeCloseTo(ESTILO_PERSONAJE.lentePerfil.centro[0], 9);
		expect(centroLente[1] / radio).toBeCloseTo(ESTILO_PERSONAJE.lentePerfil.centro[1], 9);
		expect(p.lente.ancho).toBeCloseTo(ESTILO_PERSONAJE.lentePerfil.ancho * radio, 9);
		expect(p.lente.alto).toBeCloseTo(ESTILO_PERSONAJE.lentePerfil.alto * radio, 9);
		const [a, b] = p.vincha;
		expect(Math.hypot(b[0] - a[0], b[1] - a[1]) / radio).toBeCloseTo(2 * MEDIO_VINCHA, 5);
		const fin = p.cintas[0]!.fin;
		expect(Math.hypot(fin[0] - p.puntaTrasera[0], fin[1] - p.puntaTrasera[1])).toBeCloseTo(
			ESTILO_PERSONAJE.cintas.piezas[0].largo * radio,
			5,
		);

		const frente = FIGURAS['ej-030-pull-v-dead-hang']!;
		const zFrente = esqueleto(frente, 1);
		const pf = personaje(zFrente, frente);
		if (pf.lente.tipo !== 'frente') return;
		const centros = pf.lente.centros.map((q) => enMarco(pf, zFrente, q));
		const separacion = ESTILO_PERSONAJE.lenteFrente.centros;
		expect(centros[1]![0] - centros[0]![0]).toBeCloseTo(
			(separacion[1] - separacion[0]) * radio,
			9,
		);
		expect(centros[0]![1] / radio).toBeCloseTo(ESTILO_PERSONAJE.lenteFrente.altura, 9);
	});

	it('el lente, la patilla y la vincha no cambian en el marco de la cabeza al girar', () => {
		const claras = Object.entries(FIGURAS).filter(([, f]) => f.cara === 'adelante');
		expect(claras.length).toBeGreaterThanOrEqual(5);
		for (const [id, f] of claras.slice(0, 5)) {
			for (const k of [0, 1]) {
				const z = esqueleto(f, k);
				const zz = girar(z);
				const antes = personaje(z, f);
				const despues = personaje(zz, f);
				const puntosA = [...puntosDelLente(antes), ...antes.vincha];
				const puntosB = [...puntosDelLente(despues), ...despues.vincha];
				puntosA.forEach((q, i) => {
					const a = enMarco(antes, z, q);
					const b = enMarco(despues, zz, puntosB[i]!);
					expect(Math.abs(a[0] - b[0]), `${id} postura ${k} punto ${i} adelante`)
						.toBeLessThan(1e-9);
					expect(Math.abs(a[1] - b[1]), `${id} postura ${k} punto ${i} arriba`)
						.toBeLessThan(1e-9);
				});
			}
		}
	});

	it('de frente los lentes no giran con la postura', () => {
		const f = FIGURAS['ej-030-pull-v-dead-hang']!;
		const z = esqueleto(f, 1);
		const antes = personaje(z, f);
		const despues = personaje(girar(z), f);
		const centrosA = centrosDeFrente(antes);
		const centrosB = centrosDeFrente(despues);
		const distancia = (centros: [Punto, Punto]): Punto => [
			centros[1][0] - centros[0][0],
			centros[1][1] - centros[0][1],
		];
		expect(despues.adelante).toEqual([1, 0]);
		expect(despues.arriba).toEqual([0, -1]);
		expect(distancia(centrosA)[1]).toBeCloseTo(0, 9);
		expect(distancia(centrosB)[1]).toBeCloseTo(0, 9);
		expect(distancia(centrosB)[0]).toBeCloseTo(distancia(centrosA)[0], 9);
		if (antes.lente.tipo === 'frente' && despues.lente.tipo === 'frente') {
			expect(antes.lente.puente[1][1] - antes.lente.puente[0][1]).toBeCloseTo(0, 9);
			expect(despues.lente.puente[1][1] - despues.lente.puente[0][1]).toBeCloseTo(0, 9);
		}
	});

	it('toda figura de perfil dice hacia dónde mira la cara y las de frente no', () => {
		for (const [id, f] of Object.entries(FIGURAS)) {
			if (f.frente) expect(f.cara, id).toBeUndefined();
			else expect(['adelante', 'abajo', 'arriba'], id).toContain(f.cara);
		}
	});

	it('la cara decide el frente de la cabeza en cada postura', () => {
		for (const { id, f, k } of posturas()) {
			if (f.frente) continue;
			const p = personaje(esqueleto(f, k), f);
			if (f.cara === 'abajo') {
				expect(p.adelante[1], `${id} postura ${k}`).toBeGreaterThan(0);
			} else if (f.cara === 'arriba') {
				expect(p.adelante[1], `${id} postura ${k}`).toBeLessThan(0);
			} else {
				expect(Math.sign(p.adelante[0]), `${id} postura ${k}`).toBe(p.mirada);
			}
		}
	});

	it('los lentes no tocan la vincha ni su filete', () => {
		const limite = (ESTILO_PERSONAJE.cabeza.alturaVincha
			- ESTILO_PERSONAJE.vincha.banda - 0.02) * ESTILO_PERSONAJE.radioCabeza;
		for (const { id, f, k } of posturas()) {
			const z = esqueleto(f, k);
			const p = personaje(z, f);
			for (const q of puntosDelLente(p)) {
				expect(enMarco(p, z, q)[1], `${id} postura ${k}`).toBeLessThan(limite);
			}
		}
	});

	it('la cabeza no pasa el suelo en ninguna figura ni postura', () => {
		for (const { id, f, k } of posturas()) {
			const p = personaje(esqueleto(f, k), f);
			const suelos = f.entorno
				.filter((e) => e.tipo === 'linea' && e.d[0]?.[1] === e.d[1]?.[1])
				.map((e) => (e.tipo === 'linea' ? e.d[0]![1] : 0));
			if (suelos.length === 0) continue;
			expect(p.centro[1] + ESTILO_PERSONAJE.radioCabeza, `${id} postura ${k}`)
				.toBeLessThanOrEqual(Math.min(...suelos));
		}
	});

	it('el centro de la cabeza queda a la altura del cuello salvo cuando el suelo lo frena', () => {
		for (const { id, f, k } of posturas()) {
			const z = esqueleto(f, k);
			const p = personaje(z, f);
			const suelos = f.entorno
				.filter((e) => e.tipo === 'linea' && e.d[0]?.[1] === e.d[1]?.[1])
				.map((e) => (e.tipo === 'linea' ? e.d[0]![1] : 0));
			const tope = suelos.length === 0
				? Infinity
				: Math.min(...suelos) - ESTILO_PERSONAJE.cabeza.pisoMargen
					- ESTILO_PERSONAJE.radioCabeza;
			if (z.cabeza[1] <= tope) {
				expect(p.centro[1], `${id} postura ${k}`).toBeCloseTo(z.cabeza[1], 9);
			} else {
				expect(p.centro[1], `${id} postura ${k}`).toBeCloseTo(tope, 9);
			}
		}
	});
});
