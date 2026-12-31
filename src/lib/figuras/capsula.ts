// Un miembro es un path cerrado: dos lados y una tapa redondeada en cada extremo.

import type { Punto } from './figuras';

function normal(p: Punto, q: Punto): Punto {
	const dx = q[0] - p[0];
	const dy = q[1] - p[1];
	const largo = Math.hypot(dx, dy);
	return largo === 0 ? [0, 1] : [-dy / largo, dx / largo];
}

function correr(p: Punto, n: Punto, radio: number): Punto {
	return [p[0] + n[0] * radio, p[1] + n[1] * radio];
}

function par(p: Punto): string {
	return `${+p[0].toFixed(1)} ${+p[1].toFixed(1)}`;
}

export function capsula(p: Punto, q: Punto, r1: number, r2: number): string {
	const n = normal(p, q);
	const a = correr(p, n, r1);
	const b = correr(q, n, r2);
	const c = correr(q, n, -r2);
	const d = correr(p, n, -r1);
	return `M${par(p)}L${par(a)}L${par(b)}A${r2} ${r2} 0 0 0 ${par(c)}L${par(d)}A${r1} ${r1} 0 0 0 ${par(a)}Z`;
}
