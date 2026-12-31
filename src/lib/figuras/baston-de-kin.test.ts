// @vitest-environment jsdom

import { describe, it, expect } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import {
	bastonAcostado, bastonDe, direccionBaston, LARGO_BASTON, unionesBaston,
} from './objetos-kin';
import { agarreBaston, BASE_BASTON, type PosturaKin } from './bases-kin';
import {
	entradasDe, FICHAS, GESTOS_BALDOSAS, GESTOS_BASTON, GESTOS_CUERDA,
	GESTOS_LECTURA, GESTOS_PIE, GESTOS_PERDIDO, GESTOS_SEMANA, GESTOS_SENTADO, gestoDeId,
	idDeGesto,
} from './gestos-kin';
import { KIN_DEJA_ID, KIN_RECOGE_ID, POSICIONES_KIN } from './poses-kin';
import { esqueleto } from './esqueleto';
import { posturaDemostracion } from './reloj-figura';
import { M } from '$lib/mensajes/ui';
import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';

const PISO = 91;
const LISTAS: readonly (readonly string[])[] = [
	GESTOS_PIE, GESTOS_BASTON, GESTOS_SENTADO, GESTOS_LECTURA, GESTOS_BALDOSAS,
	GESTOS_SEMANA, GESTOS_PERDIDO, GESTOS_CUERDA,
];

function distancia(a: [number, number], b: [number, number]): number {
	return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

describe('el bastón mide 60 y no baja del piso', () => {
	it('conserva el largo y no baja del piso en la espera y en toques', () => {
		const mano = BASE_BASTON.inicio.manos[1]!;
		const [mango, punta] = bastonDe(mano, BASE_BASTON.inicio.baston!, PISO);
		expect(LARGO_BASTON).toBe(60);
		expect(distancia(mango, punta)).toBeCloseTo(60, 6);
		expect(punta[1]).toBeCloseTo(87.29, 1);
		expect(punta[1]).toBeLessThanOrEqual(PISO - 2);
		const subida = bastonDe([61, 41], FICHAS.baston.toques.medio!.baston!, PISO)[1];
		expect(subida[1]).toBeLessThan(punta[1] - 2);
		const bajada = bastonDe(mano, FICHAS.baston.toques.llegada.baston!, PISO)[1];
		expect(bajada[1]).toBeCloseTo(punta[1], 6);
	});

	it('en cada cuadro de todos los gestos con bastón la punta no traspasa el piso', () => {
		for (const id of GESTOS_BASTON) {
			const figura = POSICIONES_KIN[id]!;
			let previa: [number, number] | null = null;
			for (let i = 0; i <= 20; i += 1) {
				const k = i / 20;
				const z = esqueleto(figura, k);
				const [mango, punta] = bastonDe(z.brazos[1]![2]!, z.baston, PISO);
				expect(distancia(mango, punta), `${id} k=${k} largo`).toBeCloseTo(60, 5);
				expect(punta[1], `${id} k=${k} piso`).toBeLessThanOrEqual(PISO - 2);
				if (previa !== null) {
					expect(distancia(previa, punta), `${id} k=${k} salto`).toBeLessThan(3.3);
				}
				previa = punta;
			}
		}
	});

	it('el dibujo lleva contorno y mango grises más gruesos sobre el relleno blanco', () => {
		const instancia = mount(FiguraEjercicio, {
			target: document.body,
			props: { id: 'kin-baston', panel: true },
		});
		flushSync();
		const grupo = document.querySelector('svg g.baston')!;
		const lineas = [...grupo.querySelectorAll('line')];
		const [contorno, relleno, mango] = lineas as [SVGLineElement, SVGLineElement, SVGLineElement];
		expect(lineas).toHaveLength(unionesBaston(bastonDe([63, 42], 58.7, PISO)).length + 3);
		expect(contorno.style.strokeWidth).toBe('3.8');
		expect(relleno.style.strokeWidth).toBe('2.2');
		expect(mango.style.strokeWidth).toBe('3.8');
		expect(mango.classList.contains('mango')).toBe(true);
		expect(lineas.indexOf(mango)).toBeGreaterThan(lineas.indexOf(relleno));
		const dx = +contorno.getAttribute('x2')! - +contorno.getAttribute('x1')!;
		const dy = +contorno.getAttribute('y2')! - +contorno.getAttribute('y1')!;
		expect(+mango.getAttribute('x1')!).toBeCloseTo(+contorno.getAttribute('x1')!, 2);
		expect(+mango.getAttribute('x2')!).toBeCloseTo(+contorno.getAttribute('x1')! + dx * 0.2, 1);
		expect(+mango.getAttribute('y2')!).toBeCloseTo(+contorno.getAttribute('y1')! + dy * 0.2, 1);
		expect(direccionBaston(58.7)[1]).toBeGreaterThan(0);
		unmount(instancia);
	});
});

describe('dejar y recoger el bastón', () => {
	it('al llegar a dejar y al empezar a recoger, el bastón coincide con el acostado detrás', () => {
		const acostado = bastonAcostado(PISO, 'detras');
		for (const id of [KIN_DEJA_ID, KIN_RECOGE_ID]) {
			const f = POSICIONES_KIN[id]!;
			const postura = id === KIN_DEJA_ID ? f.llegada : f.inicio;
			const enMano = bastonDe(postura.manos[1]!, postura.baston!, PISO);
			for (const i of [0, 1]) {
				expect(distancia(enMano[i]!, acostado[i]!), `${id} extremo ${i}`).toBeLessThan(1);
			}
		}
	});

	it('el bastón acostado delante mide 60 y empieza por el mango', () => {
		const [mango, punta] = bastonAcostado(PISO, 'delante');
		expect(mango).toEqual([36, PISO - 2]);
		expect(punta).toEqual([96, PISO - 2]);
		expect(distancia(mango, punta)).toBe(60);
	});

	it('con ida la postura avanza sin retroceder y se queda en 1', () => {
		for (const id of [KIN_DEJA_ID, KIN_RECOGE_ID]) {
			const f = POSICIONES_KIN[id]!;
			expect(f.ida).toBe(true);
			expect(f.gesto).toBe(1);
			expect(f.msVuelta).toBe(900);
			let anterior = -1;
			for (let t = 0; t <= 6200; t += 25) {
				const paso = posturaDemostracion(t, f);
				expect(paso, `${id} t=${t}`).not.toBeNull();
				expect(paso!, `${id} t=${t} creciente`).toBeGreaterThanOrEqual(anterior);
				anterior = paso!;
			}
			expect(posturaDemostracion(0, f)).toBe(0);
			expect(posturaDemostracion(900, f)).toBe(1);
			expect(posturaDemostracion(5000, f)).toBe(1);
		}
	});
});

describe('el codo se voltea sin saltos', () => {
	it('en vincha y oreja el codo va hacia atrás y se interpola al volver', () => {
		for (const id of [
			idDeGesto('baston', 'vincha'), idDeGesto('baston', 'oreja'),
			idDeGesto('pie', 'vincha'), idDeGesto('pie', 'oreja'),
			idDeGesto('sentado', 'vincha'),
		]) {
			const f = POSICIONES_KIN[id]!;
			let anterior = esqueleto(f, 0).brazos[0]![1]!;
			for (let i = 1; i <= 100; i += 1) {
				const codo = esqueleto(f, i / 100).brazos[0]![1]!;
				expect(distancia(anterior, codo), `${id} k=${i / 100}`).toBeLessThan(3.3);
				anterior = codo;
			}
			const inicio = esqueleto(f, 0);
			const llegada = esqueleto(f, 1);
			expect(llegada.brazos[0]![1]![0], id).toBeLessThan(inicio.brazos[0]![1]![0]);
		}
	});

	it('en rascar y explorar el codo también cambia de lado sin saltos', () => {
		for (const f of [
			FICHAS.lectura.rascar, FICHAS.perdido.rascar, FICHAS.baston.explorar,
		]) {
			let anterior = esqueleto(f, 0).brazos[0]![1]!;
			for (let i = 1; i <= 100; i += 1) {
				const codo = esqueleto(f, i / 100).brazos[0]![1]!;
				expect(distancia(anterior, codo), `k=${i / 100}`).toBeLessThan(3.3);
				anterior = codo;
			}
		}
		expect(FICHAS.lectura.rascar.llegada.codo).toEqual([-1, 1]);
		expect(FICHAS.perdido.rascar.llegada.codo).toEqual([-1, 1]);
		expect(FICHAS.baston.explorar.medio?.codo).toEqual([1, 0.45]);
	});
});

describe('las listas y los textos de los movimientos de Kin', () => {
	it('en Inicio de pie hay doce gestos de espera, en el orden decidido', () => {
		expect(GESTOS_BASTON).toEqual([
			'kin-baston-toques', 'kin-baston-explorar', 'kin-baston-paso', 'kin-baston-apoyar',
			'kin-baston-saludar', 'kin-baston-musculo', 'kin-baston-anteojos', 'kin-baston-vincha',
			'kin-baston-oreja', 'kin-baston-respirar', 'kin-baston-cintura', 'kin-baston-saltitos',
		]);
		expect(agarreBaston).toEqual([63, 42]);
		expect(BASE_BASTON.inicio.baston).toBe(58.7);
		expect(GESTOS_PIE).toHaveLength(15);
		expect(GESTOS_BASTON).toHaveLength(12);
		expect(GESTOS_SENTADO).toHaveLength(13);
		expect(GESTOS_LECTURA).toHaveLength(6);
	});

	it('ninguna lista nombra un gesto que no existe ni uno suprimido', () => {
		for (const [postura, ids] of [
			['pie', GESTOS_PIE], ['baston', GESTOS_BASTON], ['sentado', GESTOS_SENTADO],
			['lectura', GESTOS_LECTURA], ['baldosas', GESTOS_BALDOSAS],
			['semana', GESTOS_SEMANA], ['perdido', GESTOS_PERDIDO], ['cuerda', GESTOS_CUERDA],
		] as [PosturaKin, readonly string[]][]) {
			for (const id of ids) {
				expect(POSICIONES_KIN[id], id).toBeDefined();
				expect(gestoDeId(id), id).not.toBeNull();
				expect(entradasDe(postura).map((e) => e.id), postura).toContain(id);
			}
		}
		for (const lista of LISTAS) {
			for (const borrado of ['mirar', 'peso', 'acomodar']) {
				expect(lista.some((id) => id.endsWith(`-${borrado}`)), borrado).toBe(false);
			}
		}
		expect(Object.keys(M.kin.gestos).some((k) => ['mirar', 'peso', 'acomodar'].includes(k))).toBe(false);
		expect(POSICIONES_KIN[KIN_DEJA_ID]?.ida).toBe(true);
		expect(POSICIONES_KIN[KIN_RECOGE_ID]?.ida).toBe(true);
	});

	it('el lector describe lo que se ve en cada movimiento', () => {
		const esperados: Record<string, string> = {
			explorar: 'Kin recorre el piso con el bastón',
			paso: 'Kin da un paso con el bastón por delante',
			apoyar: 'Kin descansa las dos manos en el bastón',
			musculo: 'Kin dobla un brazo y muestra el músculo',
			respirar: 'Kin respira hondo con una mano en el pecho',
			cintura: 'Kin posa con la mano en la cintura',
			oreja: 'Kin escucha con una mano en la oreja',
			lejos: 'Kin se lleva una mano a la oreja y escucha a lo lejos',
			ritmo: 'Kin sigue el ritmo',
			pensar: 'Kin piensa con la mano en el mentón',
			senalar: 'Kin da golpecitos en la ficha con el dedo',
			estirar: 'Kin estira los brazos hacia el techo',
			recorrer: 'Kin lee tu ficha en braille',
			asentir: 'Kin dice que sí con la cabeza',
			mostrar: 'Kin te muestra la ficha',
			buscar: 'Kin se agacha y busca en el piso',
			girar: 'Kin se da vuelta de un lado al otro',
			balancear: 'Kin se balancea con la cuerda',
			hombros: 'Kin sube y baja los hombros',
		};
		for (const [gesto, texto] of Object.entries(esperados)) {
			expect(M.kin.gestos[gesto as keyof typeof M.kin.gestos], gesto).toBe(texto);
		}
		expect(M.kin.demuestra).toBe('Kin deja el bastón y muestra el movimiento');
	});
});
