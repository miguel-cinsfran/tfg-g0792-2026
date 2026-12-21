// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import type { DescripcionPropioceptiva } from '$lib/motor/schema';
import { M } from '$lib/mensajes/ui';
import DescripcionEjercicio from './DescripcionEjercicio.svelte';

// Datos mínimos: solo importa la FORMA (cuantas listas/secciones), no el
// copy. El total de items (9) sirve para confirmar que toda sección
// renderiza, sin fijar texto de los datos.
const descripcion: DescripcionPropioceptiva = {
	posicion_inicial: ['p1', 'p2'],
	ejecucion: ['e1', 'e2', 'e3'],
	referencias_propioceptivas: ['r1', 'r2'],
	errores_comunes: ['x1', 'x2'],
};

describe('DescripcionEjercicio', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function montar(): void {
		instancia = mount(DescripcionEjercicio, {
			target: document.body,
			props: { descripcion },
		});
		flushSync();
	}

	it('las cuatro secciones son encabezados y listas, sin desplegables', () => {
		montar();

		expect(document.querySelector('details')).toBeNull();
		expect([...document.querySelectorAll('h3')].map((h) => h.textContent?.trim())).toEqual([
			M.componentes.descripcionEjercicio.posicionInicial,
			M.componentes.descripcionEjercicio.ejecucion,
			M.componentes.descripcionEjercicio.referenciasPropioceptivas,
			M.componentes.descripcionEjercicio.erroresComunes,
		]);
		expect(document.querySelectorAll('ol')).toHaveLength(2);
		expect(document.querySelectorAll('li')).toHaveLength(9);
	});

	it('las referencias y los errores se leen sin abrir nada', () => {
		montar();

		const listas = [...document.querySelectorAll('ul')];
		expect(listas).toHaveLength(2);
		expect([...listas[0].querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual([
			'r1',
			'r2',
		]);
		expect([...listas[1].querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual([
			'x1',
			'x2',
		]);
	});
});
