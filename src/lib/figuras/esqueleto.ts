// Cálculo puro de las articulaciones de una figura. Los huesos conservan su
// largo: la articulación intermedia se resuelve con dos circunferencias.

import type { Figura, Postura, Punto } from './figuras';
import { ESTILO_PERSONAJE } from './estilo-personaje';

export const LARGO = {
	tronco: 26,
	brazo: 14,
	antebrazo: 14,
	muslo: 17,
	pierna: 17,
	cabeza: 13.8,
	pie: 6,
} as const;

const r = (grados: number): number => (grados * Math.PI) / 180;
// Voltear el codo en el primer cuarto del paso conserva el largo de los huesos
// y reparte el cambio entre cuadros consecutivos.
const VUELTA_CODO = 0.25;

export function recta(pie: Punto, angulo: number, n: number): Punto {
	return [pie[0] + n * Math.cos(r(angulo)), pie[1] - n * Math.sin(r(angulo))];
}

export function mezcla<T extends number | readonly unknown[]>(a: T, b: T, k: number): T {
	if (Array.isArray(a)) {
		const otros = b as readonly unknown[];
		return a.map((v, i) => mezcla(v as T, otros[i] as T, k)) as unknown as T;
	}
	return ((a as number) + ((b as number) - (a as number)) * k) as T;
}

function doblez(
	p: Punto, q: Punto, l1: number, l2: number, lado: number,
): { medio: Punto; fin: Punto } {
	const dx = q[0] - p[0], dy = q[1] - p[1];
	const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01) || 0.01;
	const u: Punto = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
	const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
	const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
	return {
		medio: [p[0] + u[0] * x - u[1] * h * lado, p[1] + u[1] * x + u[0] * h * lado],
		fin: [p[0] + u[0] * d, p[1] + u[1] * d],
	};
}

const par = (x: number | Punto | undefined): Punto =>
	Array.isArray(x) ? x : [x ?? 0, x ?? 0];

const hombrosDe = (f: Figura, cadera: Punto, angulo: number, sube: number): Punto[] => {
	const h = recta(cadera, angulo, LARGO.tronco);
	return f.frente
		? [[h[0] + 7, h[1] - sube], [h[0] - 7, h[1] - sube]]
		: [h, h];
};

function caderaDe(f: Figura, inicio: Postura, llegada: Postura, paso: number): Punto {
	let cadera = mezcla(inicio.cadera, llegada.cadera, paso);
	if (f.pivote && paso > 0 && paso < 1) {
		const angA = Math.atan2(f.pivote[1] - inicio.cadera[1], inicio.cadera[0] - f.pivote[0]);
		const angB = Math.atan2(f.pivote[1] - llegada.cadera[1], llegada.cadera[0] - f.pivote[0]);
		const giro = ((angB - angA + Math.PI) % (2 * Math.PI) + 2 * Math.PI)
			% (2 * Math.PI) - Math.PI;
		const radio = mezcla(
			Math.hypot(inicio.cadera[0] - f.pivote[0], inicio.cadera[1] - f.pivote[1]),
			Math.hypot(llegada.cadera[0] - f.pivote[0], llegada.cadera[1] - f.pivote[1]),
			paso,
		);
		const ang = angA + giro * paso;
		cadera = [f.pivote[0] + radio * Math.cos(ang), f.pivote[1] - radio * Math.sin(ang)];
	}
	return cadera;
}

function manosDe(
	f: Figura, inicio: Postura, llegada: Postura, paso: number,
	hombros: Punto[], hombrosInicio: Punto[], hombrosLlegada: Punto[],
): Punto[] {
	return inicio.manos.map((ma, i) => {
		const mb = llegada.manos[i]!;
		if (!f.arco || (ma[0] === mb[0] && ma[1] === mb[1]) || paso === 0 || paso === 1) {
			return mezcla(ma, mb, paso);
		}
		const lado = f.arco === 'abierto' && i === 1 ? -1 : 1;
		const angA = Math.atan2(hombrosInicio[i]![1] - ma[1], (ma[0] - hombrosInicio[i]![0]) * lado);
		const angB = Math.atan2(hombrosLlegada[i]![1] - mb[1], (mb[0] - hombrosLlegada[i]![0]) * lado);
		const ang = angA + (angB - angA) * paso;
		const radio = mezcla(
			Math.hypot(ma[0] - hombrosInicio[i]![0], ma[1] - hombrosInicio[i]![1]),
			Math.hypot(mb[0] - hombrosLlegada[i]![0], mb[1] - hombrosLlegada[i]![1]),
			paso,
		);
		return [hombros[i]![0] + lado * radio * Math.cos(ang), hombros[i]![1] - radio * Math.sin(ang)];
	});
}

const acortamiento = (p: Postura, i: number): number => par(p.brazo ?? 1)[i]!;

export function tramoDe(f: Figura, k: number): { inicio: Postura; llegada: Postura; paso: number } {
	const inicio = f.medio && k > 0.5 ? f.medio : f.inicio;
	const llegada = f.medio && k <= 0.5 ? f.medio : f.llegada;
	const paso = f.medio ? (k <= 0.5 ? k * 2 : (k - 0.5) * 2) : k;
	return { inicio, llegada, paso };
}

const ladoCodoDe = (
	inicio: Postura, llegada: Postura, paso: number, lado: number, i: number,
): number => {
	const a = inicio.codo?.[i] ?? 1, b = llegada.codo?.[i] ?? 1;
	const factor = mezcla(a, b, Math.min(1, paso / VUELTA_CODO));
	return lado * (a * b < 0 ? factor : Math.sign(factor));
};

const brazosDe = (
	f: Figura, inicio: Postura, llegada: Postura, paso: number,
	hombros: Punto[], centroHombro: Punto, cadera: Punto,
	manos: Punto[], codos: number[],
): Punto[][] => {
	const antebrazo = LARGO.antebrazo * (f.escorzo?.antebrazo ?? 1);
	const brazos = hombros.map((h, i) => {
		const factor = mezcla(acortamiento(inicio, i), acortamiento(llegada, i), paso);
		const z = doblez(h, manos[i]!, LARGO.brazo * factor, antebrazo * factor,
			ladoCodoDe(inicio, llegada, paso, codos[i]!, i));
		return [h, z.medio, z.fin];
	});
	if (f.lateral) {
		const mano = mezcla(centroHombro, cadera, 0.6);
		const z = doblez(centroHombro, mano, LARGO.brazo, LARGO.antebrazo, 1);
		brazos[0] = [centroHombro, z.medio, z.fin];
	}
	return brazos;
};

const topePieDe = (f: Figura): number => {
	const alturas = f.entorno.flatMap((e) =>
		e.tipo === 'linea' && e.d.length >= 2 && e.d[0]![1] === e.d[1]![1] ? [e.d[0]![1]] : []);
	return (alturas.length === 0 ? Infinity : Math.max(...alturas))
		- ESTILO_PERSONAJE.miembro.zapatilla[1] - 0.5;
};

const piernasDe = (
	f: Figura, caderas: Punto[], pies: Punto[], puntas: Punto, rodillas: number[],
): Punto[][] => {
	const pierna = LARGO.pierna * (f.escorzo?.pierna ?? 1);
	const topePie = topePieDe(f);
	return caderas.map((h, i) => {
		const z = doblez(h, pies[i]!, LARGO.muslo, pierna, rodillas[i]!);
		const punta = recta(z.fin, puntas[i]!, LARGO.pie);
		return [
			h, z.medio, z.fin,
			f.frente ? ([z.fin[0], z.fin[1] + 2] as Punto) : ([punta[0], Math.min(punta[1], topePie)] as Punto),
		];
	});
};

export function esqueleto(f: Figura, k: number, otroLado = false) {
	const L = LARGO;
	const { inicio, llegada, paso } = tramoDe(f, k);
	const cadera = caderaDe(f, inicio, llegada, paso);
	const tronco = mezcla(inicio.tronco, llegada.tronco, paso);
	const cuello = mezcla(inicio.cuello ?? inicio.tronco, llegada.cuello ?? llegada.tronco, paso);
	const puntas = mezcla(par(inicio.puntas), par(llegada.puntas), paso);
	const pies = mezcla(inicio.pies, llegada.pies, paso);
	const sube = mezcla(inicio.hombros ?? 0, llegada.hombros ?? 0, paso);
	const baston = mezcla(inicio.baston ?? 0, llegada.baston ?? 0, paso);
	const hombros = hombrosDe(f, cadera, tronco, sube);
	const hombrosInicio = hombrosDe(f, inicio.cadera, inicio.tronco, inicio.hombros ?? 0);
	const hombrosLlegada = hombrosDe(f, llegada.cadera, llegada.tronco, llegada.hombros ?? 0);
	const manos = manosDe(f, inicio, llegada, paso, hombros, hombrosInicio, hombrosLlegada);
	const hombro = recta(cadera, tronco, L.tronco), cabeza = recta(hombro, cuello, L.cabeza);
	const caderas: Punto[] = f.frente
		? [[cadera[0] + 4, cadera[1]], [cadera[0] - 4, cadera[1]]]
		: [cadera, cadera];
	const rodillas = f.frente
		? (f.afuera ? [-1, 1] : [1, -1])
		: [f.rodillas ?? -1, f.rodillas ?? -1];
	const codos = f.frente
		? (f.afuera ? [-1, 1] : [1, -1])
		: Array.isArray(f.codos) ? f.codos : [f.codos, f.codos];
	const brazos = brazosDe(f, inicio, llegada, paso, hombros, hombro, cadera, manos, codos);
	const piernas = piernasDe(f, caderas, pies, puntas, rodillas);
	return {
		cadera, hombro, cabeza, hombros, baston,
		brazos: otroLado ? [brazos[1]!, brazos[0]!] : brazos,
		piernas: otroLado ? [piernas[1]!, piernas[0]!] : piernas,
	};
}
