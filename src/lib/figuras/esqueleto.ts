// Cálculo puro de las articulaciones de una figura. Los huesos conservan su
// largo: la articulación intermedia se resuelve con dos circunferencias.

import { LARGO } from './figuras';
import type { Figura, Punto } from './figuras';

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

export function doblez(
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

export function esqueleto(f: Figura, k: number) {
	const { a, b } = f, L = LARGO;
	const c = mezcla(a.c, b.c, k);
	const t = mezcla(a.t, b.t, k);
	const n = mezcla(a.n ?? a.t, b.n ?? b.t, k);
	const par = (x: number | Punto | undefined): Punto =>
		Array.isArray(x) ? x : [x ?? 0, x ?? 0];
	const dp = mezcla(par(a.dp), par(b.dp), k);
	const m = mezcla(a.m, b.m, k);
	const p = mezcla(a.p, b.p, k);
	const hombro = recta(c, t, L.tronco), cabeza = recta(hombro, n, L.cabeza);
	const sube = mezcla(a.h ?? 0, b.h ?? 0, k);
	const s: Punto[] = f.frente
		? [[hombro[0] + 7, hombro[1] - sube], [hombro[0] - 7, hombro[1] - sube]]
		: [hombro, hombro];
	const g: Punto[] = f.frente
		? [[c[0] + 4, c[1]], [c[0] - 4, c[1]]]
		: [c, c];
	const cp = f.frente ? [1, -1] : [f.cp ?? -1, f.cp ?? -1];
	const cm = f.frente ? [1, -1] : Array.isArray(f.cm) ? f.cm : [f.cm, f.cm];
	const brazos = s.map((h, i) => {
		const z = doblez(h, m[i]!, L.brazo, L.antebrazo, cm[i]!);
		return [h, z.medio, z.fin];
	});
	if (f.lateral) {
		const mano = mezcla(hombro, c, 0.6);
		const z = doblez(hombro, mano, L.brazo, L.antebrazo, 1);
		brazos[0] = [hombro, z.medio, z.fin];
	}
	const piernas = g.map((h, i) => {
		const z = doblez(h, p[i]!, L.muslo, L.pierna, cp[i]!);
		return [
			h, z.medio, z.fin,
			f.frente ? ([z.fin[0], z.fin[1] + 2] as Punto) : recta(z.fin, dp[i]!, L.pie),
		];
	});
	return { c, hombro, cabeza, brazos, piernas, s };
}
