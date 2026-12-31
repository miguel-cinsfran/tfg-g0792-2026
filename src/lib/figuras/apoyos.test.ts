// Las figuras se apoyan solo donde se apoya una persona, en todo instante del
// movimiento, y los apoyos no resbalan.

import { describe, expect, it } from 'vitest';
import { FIGURAS, type Figura, type Punto } from './figuras';
import { esqueleto } from './esqueleto';
import { ESTILO_PERSONAJE } from './estilo-personaje';
import { personaje } from './personaje';
import { POSICIONES_KIN } from './poses-kin';

const PASOS = Array.from({ length: 21 }, (_, i) => Number((i * 0.05).toFixed(2)));
const TOLERANCIA = 0.8;

function pisoDe(f: Figura): number | null {
	const alturas: number[] = [];
	for (const e of f.entorno) {
		if (e.tipo === 'linea' && e.d.length >= 2 && e.d[0]![1] === e.d[1]![1]) {
			alturas.push(e.d[0]![1]);
		}
	}
	return alturas.length === 0 ? null : Math.min(...alturas) - 1.25;
}

function angulo(a: Punto, b: Punto, c: Punto): number {
	const u: Punto = [a[0] - b[0], a[1] - b[1]];
	const v: Punto = [c[0] - b[0], c[1] - b[1]];
	const coseno = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
	return (Math.acos(Math.max(-1, Math.min(1, coseno))) * 180) / Math.PI;
}

function iguales(a: Punto | undefined, b: Punto | undefined): boolean {
	return a !== undefined && b !== undefined && a[0] === b[0] && a[1] === b[1];
}

const TODAS = { ...FIGURAS, ...POSICIONES_KIN };

describe('los apoyos de las figuras a lo largo del movimiento', () => {
	it('ninguna parte baja del piso y la cabeza solo lo toca boca arriba', () => {
		const fallos: string[] = [];
		for (const [id, f] of Object.entries(TODAS)) {
			const piso = pisoDe(f);
			if (piso === null) continue;
			for (const k of PASOS) {
				const z = esqueleto(f, k);
				const partes: [string, number][] = [];
				for (const [i, pierna] of z.piernas.entries()) {
					partes.push([`rodilla ${i}`, pierna[1]![1] + 2.9]);
					partes.push([`tobillo ${i}`, pierna[2]![1] + 2.1]);
					partes.push([`punta ${i}`, pierna[3]![1] + 1.9]);
				}
				for (const [i, brazo] of z.brazos.entries()) {
					partes.push([`codo ${i}`, brazo[1]![1] + 2.4]);
					partes.push([`mano ${i}`, brazo[2]![1] + 2.3]);
				}
				partes.push(['cadera', z.cadera[1] + 4.6]);
				partes.push(['hombro', z.hombro[1] + 5.4]);
				for (const [parte, y] of partes) {
					if (y > piso + TOLERANCIA) {
						fallos.push(`${id} ${parte} k=${k}: ${y.toFixed(2)} > ${(piso + TOLERANCIA).toFixed(2)}`);
					}
				}
				if (f.cara !== 'arriba') {
					const cabeza = personaje(z, f).centro[1] + ESTILO_PERSONAJE.radioCabeza;
					if (cabeza > piso - 0.5) {
						fallos.push(`${id} cabeza k=${k}: ${cabeza.toFixed(2)} > ${(piso - 0.5).toFixed(2)}`);
					}
				}
			}
		}
		expect(fallos, fallos.join('\n')).toEqual([]);
	});

	it('los pies y las manos apoyados no se deslizan', () => {
		const fallos: string[] = [];
		for (const [id, f] of Object.entries(TODAS)) {
			for (const k of PASOS) {
				const z = esqueleto(f, k);
				for (let i = 0; i < 2; i++) {
					const pie = f.inicio.pies[i];
					if (iguales(pie, f.llegada.pies[i]) && iguales(pie, f.medio?.pies[i])) {
						const d = Math.hypot(
							z.piernas[i]![2]![0] - pie![0], z.piernas[i]![2]![1] - pie![1],
						);
						if (d > 0.3) fallos.push(`${id} pie ${i} k=${k}: ${d.toFixed(2)}`);
					}
					if (f.lateral && i === 0) continue;
					const mano = f.inicio.manos[i];
					if (iguales(mano, f.llegada.manos[i]) && iguales(mano, f.medio?.manos[i])) {
						const d = Math.hypot(
							z.brazos[i]![2]![0] - mano![0], z.brazos[i]![2]![1] - mano![1],
						);
						if (d > 0.5) fallos.push(`${id} mano ${i} k=${k}: ${d.toFixed(2)}`);
					}
				}
			}
		}
		expect(fallos, fallos.join('\n')).toEqual([]);
	});

	it('las flexiones y los remos mantienen el cuerpo recto en todo el recorrido', () => {
		const fallos: string[] = [];
		for (const prefijo of ['001', '002', '004', '020', '022']) {
			const entrada = Object.entries(FIGURAS).find(([id]) => id.startsWith(`ej-${prefijo}-`))!;
			const [id, f] = entrada;
			for (const k of PASOS) {
				const z = esqueleto(f, k);
				const anguloMenor = Math.min(...z.piernas.map((p) => angulo(z.hombro, z.cadera, p[1]!)));
				if (anguloMenor < 172) {
					fallos.push(`${id} cuerpo k=${k}: ${anguloMenor.toFixed(1)}`);
				}
			}
		}
		expect(fallos, fallos.join('\n')).toEqual([]);
	});
});
