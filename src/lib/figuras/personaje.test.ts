import { describe, it, expect } from 'vitest';
import { FIGURAS } from './figuras';
import type { Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { nivelDetalle, personaje, type Personaje } from './personaje';

type Esqueleto = ReturnType<typeof esqueleto>;

const GIRO = (37 * Math.PI) / 180;
const MEDIO_VINCHA = Math.sqrt(
	ESTILO_PERSONAJE.radioCabeza ** 2 - ESTILO_PERSONAJE.vincha.subida ** 2,
) - ESTILO_PERSONAJE.vincha.grosor / 2 + ESTILO_PERSONAJE.vincha.margenBorde;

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
		z.c[0] + (p[0] - z.c[0]) * Math.cos(GIRO) - (p[1] - z.c[1]) * Math.sin(GIRO),
		z.c[1] + (p[0] - z.c[0]) * Math.sin(GIRO) + (p[1] - z.c[1]) * Math.cos(GIRO),
	];
	return {
		...z,
		hombro: g(z.hombro),
		cabeza: g(z.cabeza),
		brazos: z.brazos.map((brazo) => brazo.map(g)),
		piernas: z.piernas.map((pierna) => pierna.map(g)),
		s: z.s.map(g),
	};
}

function enMarco(p: Personaje, z: Esqueleto, punto: Punto): Punto {
	const dx = punto[0] - z.cabeza[0];
	const dy = punto[1] - z.cabeza[1];
	return [
		dx * p.adelante[0] + dy * p.adelante[1],
		dx * p.arriba[0] + dy * p.arriba[1],
	];
}

function puntosDelLente(p: Personaje): Punto[] {
	if (p.lente.tipo === 'perfil') {
		return [...p.lente.contorno, ...p.lente.reflejo, ...p.lente.patilla];
	}
	const radio = ESTILO_PERSONAJE.lenteFrente.radio;
	const bordes = p.lente.centros.flatMap(([x, y]): Punto[] => [
		[x, y - radio], [x, y + radio], [x - radio, y], [x + radio, y],
	]);
	return [...bordes, ...p.lente.reflejos.flat(), ...p.lente.puente];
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
			const z = esqueleto(f, k);
			for (const extremo of personaje(z, f).vincha) {
				const distancia = Math.hypot(extremo[0] - z.cabeza[0], extremo[1] - z.cabeza[1]);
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
			const local = enMarco(p, z, p.puntaTrasera);
			expect(local[0], `${id} postura ${k}`).toBeCloseTo(-MEDIO_VINCHA, 9);
			expect(local[1], `${id} postura ${k}`).toBeCloseTo(ESTILO_PERSONAJE.vincha.subida, 9);
		}
	});

	it('las de frente no tienen cintas y las de perfil tienen dos', () => {
		for (const { id, f, k } of posturas()) {
			expect(personaje(esqueleto(f, k), f).cintas.length, `${id} postura ${k}`)
				.toBe(f.frente ? 0 : 2);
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
		const perfil = FIGURAS['ej-001-push-h-flexion-pared']!;
		const zPerfil = esqueleto(perfil, 1);
		const p = personaje(zPerfil, perfil);
		expect(p.lente.tipo).toBe('perfil');
		const contorno = p.lente.tipo === 'perfil'
			? p.lente.contorno.map((q) => enMarco(p, zPerfil, q))
			: [];
		ESTILO_PERSONAJE.lentePerfil.contorno.forEach((q, i) => {
			expect(contorno[i]![0], `contorno ${i} adelante`).toBeCloseTo(q[0], 9);
			expect(contorno[i]![1], `contorno ${i} arriba`).toBeCloseTo(q[1], 9);
		});
		const [a, b] = p.vincha;
		expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(2 * MEDIO_VINCHA, 5);
		const fin = p.cintas[0]!.fin;
		expect(Math.hypot(fin[0] - p.puntaTrasera[0], fin[1] - p.puntaTrasera[1])).toBeCloseTo(
			ESTILO_PERSONAJE.cintas.piezas[0].largo,
			5,
		);

		const frente = FIGURAS['ej-030-pull-v-dead-hang']!;
		const zFrente = esqueleto(frente, 1);
		const pf = personaje(zFrente, frente);
		const centros = centrosDeFrente(pf).map((q) => enMarco(pf, zFrente, q));
		expect(centros[1]![0] - centros[0]![0]).toBeCloseTo(
			2 * ESTILO_PERSONAJE.lenteFrente.separacion,
			9,
		);
		expect(centros[0]![1]).toBeCloseTo(ESTILO_PERSONAJE.lenteFrente.alto, 9);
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
		const limite = ESTILO_PERSONAJE.vincha.subida
			- ESTILO_PERSONAJE.vincha.grosorFilete / 2 - 0.2;
		for (const { id, f, k } of posturas()) {
			const z = esqueleto(f, k);
			const p = personaje(z, f);
			for (const q of puntosDelLente(p)) {
				expect(enMarco(p, z, q)[1], `${id} postura ${k}`).toBeLessThan(limite);
			}
		}
	});
});
