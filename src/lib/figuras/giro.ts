// Cómo se proyecta una figura de perfil al dar vuelta sobre su eje vertical,
// pasando de espaldas. Los miembros y la cabeza conservan su grosor: solo
// cambia dónde caen los puntos, no el ancho del dibujo.

import type { esqueleto } from './esqueleto';
import type { Cinta, Personaje } from './personaje';
import type { Punto } from './figuras';
import { ESTILO_PERSONAJE } from './estilo-personaje';

type Esqueleto = ReturnType<typeof esqueleto>;

export type Vuelta = { cos: number; sen: number };

export function vueltaDe(grados: number): Vuelta {
	const r = (grados * Math.PI) / 180;
	return { cos: Math.cos(r), sen: Math.sin(r) };
}

const G = ESTILO_PERSONAJE.giro;

/** Lo que falta para que un miembro sea el lejano: 0 de este lado, 1 del otro. */
export function lejania(v: Vuelta, miembro: number): number {
	return Math.max(0, miembro === 0 ? -v.cos : v.cos);
}

export function esqueletoGirado(z: Esqueleto, v: Vuelta): Esqueleto {
	const eje = z.piernas[0]![2]![0];
	const punto = (p: Punto, costado: number, sube = 0): Punto =>
		[eje + (p[0] - eje) * v.cos + costado * v.sen, p[1] - sube];
	const lado = (i: number): number => (i === 0 ? 1 : -1);
	const paso = (i: number): number => G.paso * Math.max(0, lado(i) * 2 * v.sen * v.cos);
	return {
		...z,
		cadera: punto(z.cadera, 0),
		hombro: punto(z.hombro, 0),
		cabeza: punto(z.cabeza, 0),
		hombros: z.hombros.map((h, i) => punto(h, lado(i) * G.hombros)),
		brazos: z.brazos.map((b, i) => b.map((p, j) => punto(p, lado(i) * G.brazo[j]!))),
		piernas: z.piernas.map((pierna, i) => {
			const [cadera, rodilla, tobillo, punta] = pierna as [Punto, Punto, Punto, Punto];
			const fin = punto(tobillo, lado(i) * G.pierna, paso(i));
			const pie = punto(punta, lado(i) * G.pierna, paso(i));
			return [
				punto(cadera, lado(i) * G.pierna),
				punto(rodilla, lado(i) * G.pierna, paso(i) / 2),
				fin,
				pie,
			];
		}),
	};
}

export type CabezaGirada = Personaje & {
	/** Cuánto se corrió la cara hacia el borde, en radios; null si no se ve. */
	cara: number | null;
	/** El nudo de la vincha, cuando queda de este lado de la cabeza. */
	nudo: Punto | null;
};

export function personajeGirado(p: Personaje, z: Esqueleto, v: Vuelta): CabezaGirada {
	const eje = z.piernas[0]![2]![0];
	const radio = ESTILO_PERSONAJE.radioCabeza;
	const sentido = v.cos < 0 ? -1 : 1;
	const centro: Punto = [eje + (p.centro[0] - eje) * v.cos, p.centro[1]];
	const crudo: Punto = [p.arriba[0] * v.cos, p.arriba[1]];
	const largo = Math.hypot(crudo[0], crudo[1]) || 1;
	const arriba: Punto = [crudo[0] / largo, crudo[1] / largo];
	const adelante: Punto = [-arriba[1] * sentido, arriba[0] * sentido];
	const punto = (a: number, b: number): Punto => [
		centro[0] + (a * adelante[0] + b * arriba[0]) * radio,
		centro[1] + (a * adelante[1] + b * arriba[1]) * radio,
	];
	const hv = ESTILO_PERSONAJE.cabeza.alturaVincha;
	const mitad = Math.sqrt(1 - hv ** 2) - ESTILO_PERSONAJE.vincha.margen;
	const nudo = punto(-mitad * Math.abs(v.cos), hv);
	const cintas = p.cintas.map((c, i): Cinta => {
		const abre = (i === 0 ? 1 : -1) * G.abreCinta * v.sen;
		const mover = (q: Punto): Punto => [
			nudo[0] + (q[0] - c.inicio[0]) * v.cos + abre * Math.min(1, (q[1] - c.inicio[1]) / 8),
			nudo[1] + (q[1] - c.inicio[1]),
		];
		return { inicio: nudo, control: mover(c.control), fin: mover(c.fin) };
	});
	const corrida = (v.sen / G.caraHasta) ** 2;
	return {
		...p,
		centro, arriba, adelante, cintas,
		vincha: [punto(-mitad, hv), punto(mitad, hv)],
		puntaTrasera: nudo,
		cara: corrida < 1 ? corrida * G.corrimientoCara : null,
		nudo: v.sen > G.nudoDesde ? nudo : null,
	};
}
