// Cálculo puro de las articulaciones de una figura. Los huesos conservan su
// largo: la articulación intermedia se resuelve con dos circunferencias.

import { LARGO } from './figuras';
import type { Figura, Postura, Punto } from './figuras';

const r = (grados: number): number => (grados * Math.PI) / 180;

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

function caderaDe(f: Figura, a: Postura, b: Postura, paso: number): Punto {
	let c = mezcla(a.c, b.c, paso);
	if (f.pivote && paso > 0 && paso < 1) {
		const angA = Math.atan2(f.pivote[1] - a.c[1], a.c[0] - f.pivote[0]);
		const angB = Math.atan2(f.pivote[1] - b.c[1], b.c[0] - f.pivote[0]);
		const giro = ((angB - angA + Math.PI) % (2 * Math.PI) + 2 * Math.PI)
			% (2 * Math.PI) - Math.PI;
		const radio = mezcla(
			Math.hypot(a.c[0] - f.pivote[0], a.c[1] - f.pivote[1]),
			Math.hypot(b.c[0] - f.pivote[0], b.c[1] - f.pivote[1]),
			paso,
		);
		const ang = angA + giro * paso;
		c = [f.pivote[0] + radio * Math.cos(ang), f.pivote[1] - radio * Math.sin(ang)];
	}
	return c;
}

function manosDe(
	f: Figura, a: Postura, b: Postura, paso: number,
	s: Punto[], sa: Punto[], sb: Punto[],
): Punto[] {
	return a.m.map((ma, i) => {
		const mb = b.m[i]!;
		if (!f.arco || (ma[0] === mb[0] && ma[1] === mb[1]) || paso === 0 || paso === 1) {
			return mezcla(ma, mb, paso);
		}
		const lado = f.arco === 'abierto' && i === 1 ? -1 : 1;
		const angA = Math.atan2(sa[i]![1] - ma[1], (ma[0] - sa[i]![0]) * lado);
		const angB = Math.atan2(sb[i]![1] - mb[1], (mb[0] - sb[i]![0]) * lado);
		const ang = angA + (angB - angA) * paso;
		const radio = mezcla(
			Math.hypot(ma[0] - sa[i]![0], ma[1] - sa[i]![1]),
			Math.hypot(mb[0] - sb[i]![0], mb[1] - sb[i]![1]),
			paso,
		);
		return [s[i]![0] + lado * radio * Math.cos(ang), s[i]![1] - radio * Math.sin(ang)];
	});
}

const acortamiento = (p: Postura, i: number): number => par(p.brazo ?? 1)[i]!;

export function esqueleto(f: Figura, k: number, otroLado = false) {
	const L = LARGO;
	const a = f.medio && k > 0.5 ? f.medio : f.a;
	const b = f.medio && k <= 0.5 ? f.medio : f.b;
	const paso = f.medio ? (k <= 0.5 ? k * 2 : (k - 0.5) * 2) : k;
	const c = caderaDe(f, a, b, paso);
	const t = mezcla(a.t, b.t, paso);
	const n = mezcla(a.n ?? a.t, b.n ?? b.t, paso);
	const dp = mezcla(par(a.dp), par(b.dp), paso);
	const p = mezcla(a.p, b.p, paso);
	const sube = mezcla(a.h ?? 0, b.h ?? 0, paso);
	const s = hombrosDe(f, c, t, sube);
	const sa = hombrosDe(f, a.c, a.t, a.h ?? 0);
	const sb = hombrosDe(f, b.c, b.t, b.h ?? 0);
	const m = manosDe(f, a, b, paso, s, sa, sb);
	const hombro = recta(c, t, L.tronco), cabeza = recta(hombro, n, L.cabeza);
	const g: Punto[] = f.frente
		? [[c[0] + 4, c[1]], [c[0] - 4, c[1]]]
		: [c, c];
	const cp = f.frente ? [1, -1] : [f.cp ?? -1, f.cp ?? -1];
	const cm = f.frente ? [1, -1] : Array.isArray(f.cm) ? f.cm : [f.cm, f.cm];
	const antebrazo = L.antebrazo * (f.escorzo?.antebrazo ?? 1);
	const brazos = s.map((h, i) => {
		const factor = mezcla(acortamiento(a, i), acortamiento(b, i), paso);
		const z = doblez(h, m[i]!, L.brazo * factor, antebrazo * factor, cm[i]!);
		return [h, z.medio, z.fin];
	});
	if (f.lateral) {
		const mano = mezcla(hombro, c, 0.6);
		const z = doblez(hombro, mano, L.brazo, L.antebrazo, 1);
		brazos[0] = [hombro, z.medio, z.fin];
	}
	const pierna = L.pierna * (f.escorzo?.pierna ?? 1);
	const piernas = g.map((h, i) => {
		const z = doblez(h, p[i]!, L.muslo, pierna, cp[i]!);
		return [
			h, z.medio, z.fin,
			f.frente ? ([z.fin[0], z.fin[1] + 2] as Punto) : recta(z.fin, dp[i]!, L.pie),
		];
	});
	return {
		c, hombro, cabeza, s,
		brazos: otroLado ? [brazos[1]!, brazos[0]!] : brazos,
		piernas: otroLado ? [piernas[1]!, piernas[0]!] : piernas,
	};
}
