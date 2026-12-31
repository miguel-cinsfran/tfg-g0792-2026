// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHISPAS, corona } from './corona';
import type { Chispa } from './celebracion';
import type { Punto } from './figuras';

function copiaCelebracion(chispa: Chispa, centro: Punto): string {
	let trazo = '';
	for (let i = 0; i < chispa.cantidad; i += 1) {
		const angulo = (i * 2 * Math.PI) / chispa.cantidad + chispa.giro;
		const cos = Math.cos(angulo);
		const sin = Math.sin(angulo);
		const cerca = [centro[0] + chispa.inicio * cos, centro[1] + chispa.inicio * sin];
		const lejos = [centro[0] + chispa.fin * cos, centro[1] + chispa.fin * sin];
		trazo += `M${cerca[0].toFixed(1)} ${cerca[1].toFixed(1)}L${lejos[0].toFixed(1)} ${lejos[1].toFixed(1)}`;
	}
	return trazo;
}

function copiaEstallido(
	cx: number, cy: number, distancia: number, largo: number, cantidad: number, desfase: number,
): string {
	let trazo = '';
	for (let i = 0; i < cantidad; i += 1) {
		const angulo = (i * 2 * Math.PI) / cantidad + desfase;
		const cos = Math.cos(angulo);
		const sin = Math.sin(angulo);
		const cerca = [cx + distancia * cos, cy + distancia * sin];
		const lejos = [cx + (distancia + largo) * cos, cy + (distancia + largo) * sin];
		trazo += `M${cerca[0].toFixed(1)} ${cerca[1].toFixed(1)}L${lejos[0].toFixed(1)} ${lejos[1].toFixed(1)}`;
	}
	return trazo;
}

describe('la corona de chispas compartida', () => {
	it('da el mismo trazo que daba la copia de la celebración', () => {
		const chispa: Chispa = {
			inicio: 34.6, fin: 75.2, giro: Math.PI / CHISPAS, cantidad: CHISPAS,
			anchoBorde: 10, anchoRelleno: 7,
		};
		const centro: Punto = [200, 412.3];
		expect(corona(centro, chispa.inicio, chispa.fin, chispa.cantidad, chispa.giro))
			.toBe(copiaCelebracion(chispa, centro));
	});

	it('da el mismo trazo que daba la copia del estallido, con un decimal', () => {
		expect(corona([140, 80], 60, 74, CHISPAS, 0))
			.toBe(copiaEstallido(140, 80, 60, 14, CHISPAS, 0));
	});

	it('dibuja una chispa por cantidad y usa doce chispas en las dos animaciones', () => {
		expect(CHISPAS).toBe(12);
		expect((corona([0, 0], 10, 20, 5, 0).match(/M/g) ?? []).length).toBe(5);
		const estallido = readFileSync('src/lib/components/EstallidoSerie.svelte', 'utf-8');
		const celebracion = readFileSync('src/lib/components/CelebracionKin.svelte', 'utf-8');
		expect(estallido).toContain("from '$lib/figuras/corona'");
		expect(celebracion).toContain("from '$lib/figuras/corona'");
	});
});
