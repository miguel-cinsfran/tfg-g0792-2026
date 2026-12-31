// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { readFileSync } from 'node:fs';
import ContadorReps from './ContadorReps.svelte';
import { frenarToqueRepetido } from '$lib/navegacion/toque-repetido';

const codigo = readFileSync('src/lib/components/ContadorReps.svelte', 'utf-8');

// `anunciarPolite` se mockea aquí para que el test no dependa de la
// región live global ni del orden de imports del módulo real.
vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn()
}));

describe('ContadorReps', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	// Los signos van en spans decorativos: el valor se distingue dentro
	// del bloque que agrupa los tres controles.
	function valorVisible(): string {
		return document.body.querySelector('[role="group"] [data-valor]')?.textContent?.trim() ?? '';
	}

	function textoAccesible(raiz: HTMLElement): string {
		let texto = '';
		function visitar(nodo: Node): void {
			if (nodo.nodeType === Node.ELEMENT_NODE && (nodo as Element).getAttribute('aria-hidden') === 'true') return;
			if (nodo.nodeType === Node.TEXT_NODE) texto += nodo.textContent ?? '';
			for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
		}
		visitar(raiz);
		return texto;
	}

	// TalkBack para en cada nodo de texto con contenido. El valor visible
	// del porcentaje se parte en dos: el lector tiene que oír uno solo.
	function nodosDelLector(raiz: HTMLElement): string[] {
		const nodos: string[] = [];
		function visitar(nodo: Node): void {
			if (nodo.nodeType === Node.ELEMENT_NODE && (nodo as Element).getAttribute('aria-hidden') === 'true') return;
			if (nodo.nodeType === Node.TEXT_NODE) {
				const textoNodo = nodo.textContent ?? '';
				if (textoNodo.trim() !== '') nodos.push(textoNodo);
			}
			for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
		}
		visitar(raiz);
		return nodos;
	}

	it('incrementa de 0 a 1', () => {
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 0 },
		});
		flushSync();
		const botonAgregar = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
		botonAgregar.click();
		flushSync();
		expect(valorVisible()).toBe('1');
	});

	it('decrementa de 1 a 0', () => {
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 1 },
		});
		flushSync();
		const botonQuitar = document.body.querySelector('[aria-label="Quitar una repetición"]') as HTMLButtonElement;
		botonQuitar.click();
		flushSync();
		expect(valorVisible()).toBe('0');
	});

	it('en el mínimo, el menos lleva aria-disabled sin disabled y no baja', () => {
		const onCambiar = vi.fn();
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 0, min: 0, onCambiar },
		});
		flushSync();
		const botonQuitar = document.body.querySelector('[aria-label="Quitar una repetición"]') as HTMLButtonElement;
		const botonAgregar = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
		expect(botonQuitar.getAttribute('aria-disabled')).toBe('true');
		expect(botonQuitar.hasAttribute('disabled')).toBe(false);
		expect(botonAgregar.hasAttribute('aria-disabled')).toBe(false);
		botonQuitar.click();
		flushSync();
		expect(valorVisible()).toBe('0');
		expect(onCambiar).not.toHaveBeenCalled();
	});

	it('en el máximo, el más lleva aria-disabled sin disabled y no sube', () => {
		const onCambiar = vi.fn();
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 99, max: 99, onCambiar },
		});
		flushSync();
		const botonAgregar = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
		const botonQuitar = document.body.querySelector('[aria-label="Quitar una repetición"]') as HTMLButtonElement;
		expect(botonAgregar.getAttribute('aria-disabled')).toBe('true');
		expect(botonAgregar.hasAttribute('disabled')).toBe(false);
		expect(botonQuitar.hasAttribute('aria-disabled')).toBe(false);
		botonAgregar.click();
		flushSync();
		expect(valorVisible()).toBe('99');
		expect(onCambiar).not.toHaveBeenCalled();
	});

	it('en valor intermedio ningún botón lleva aria-disabled', () => {
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 50, min: 0, max: 99 },
		});
		flushSync();
		const botonQuitar = document.body.querySelector('[aria-label="Quitar una repetición"]') as HTMLButtonElement;
		const botonAgregar = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
		expect(botonQuitar.hasAttribute('aria-disabled')).toBe(false);
		expect(botonAgregar.hasAttribute('aria-disabled')).toBe(false);
		expect(botonQuitar.hasAttribute('disabled')).toBe(false);
		expect(botonAgregar.hasAttribute('disabled')).toBe(false);
	});

	it('aria-labels presentes y correctos', () => {
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 0 },
		});
		flushSync();
		const quitar = document.body.querySelector('[aria-label="Quitar una repetición"]');
		const agregar = document.body.querySelector('[aria-label="Agregar una repetición"]');
		expect(quitar).not.toBeNull();
		expect(agregar).not.toBeNull();
	});

	it('el rótulo visible se ve pero no entra en el texto accesible', () => {
		instancia = mount(ContadorReps, {
			target: document.body,
			props: {
				valor: 50,
				min: 0,
				max: 100,
				paso: 5,
				unidad: 'porcentaje',
				etiquetaGrupo: 'Volumen de efectos',
				rotulo: 'Efectos sonoros',
			},
		});
		flushSync();
		const grupo = document.body.querySelector('[role="group"]') as HTMLElement;
		expect(grupo.textContent).toContain('Efectos sonoros');
		const rotulo = Array.from(grupo.querySelectorAll('*')).find(
			(n) => n.textContent?.trim() === 'Efectos sonoros'
		);
		expect(rotulo?.getAttribute('aria-hidden')).toBe('true');
		expect(textoAccesible(grupo)).not.toContain('Efectos sonoros');
		expect(grupo.getAttribute('aria-label')).toBe('Volumen de efectos');
	});

	describe('paso configurable', () => {
		it('paso=5: de 50 a 55 con el boton mas, de 50 a 45 con el menos', () => {
			instancia = mount(ContadorReps, {
				target: document.body,
				props: { valor: 50, paso: 5 },
			});
			flushSync();
			const mas = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
			mas.click();
			flushSync();
			expect(valorVisible()).toBe('55');

			const menos = document.body.querySelector('[aria-label="Quitar una repetición"]') as HTMLButtonElement;
			menos.click();
			flushSync();
			expect(valorVisible()).toBe('50');
			menos.click();
			flushSync();
			expect(valorVisible()).toBe('45');
		});

		it('default sigue siendo paso=1 (compatibilidad con usos de sesion)', () => {
			instancia = mount(ContadorReps, {
				target: document.body,
				props: { valor: 0 },
			});
			flushSync();
			const mas = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
			mas.click();
			flushSync();
			expect(valorVisible()).toBe('1');
		});
	});

	describe('unidad="porcentaje" (stepper de volumen)', () => {
		it('visible muestra "N%" y el grupo lleva aria-label customizable', () => {
			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 50,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaGrupo: 'Volumen de efectos',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos'
				},
			});
			flushSync();
			const grupo = document.body.querySelector('[role="group"]');
			expect(grupo?.getAttribute('aria-label')).toBe('Volumen de efectos');
			expect(valorVisible()).toBe('50%');
		});

		it('solo el porcentaje se lee en una parada; las repeticiones siguen igual', () => {
			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 100,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaGrupo: 'Volumen de efectos',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos',
				},
			});
			flushSync();
			const grupo = document.body.querySelector('[role="group"]') as HTMLElement;
			expect(nodosDelLector(grupo)).toEqual(['100%']);

			unmount(instancia);
			document.body.innerHTML = '';
			instancia = mount(ContadorReps, {
				target: document.body,
				props: { valor: 5 },
			});
			flushSync();
			const grupoReps = document.body.querySelector('[role="group"]') as HTMLElement;
			expect(nodosDelLector(grupoReps)).toEqual(['5']);
		});

		it('boton menos con aria-disabled en 0; boton mas con aria-disabled en 100', () => {
			// valor=0: el menos no debe hacer nada.
			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 0,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos'
				},
			});
			flushSync();
			const menos0 = document.body.querySelector('[aria-label="Bajar volumen de efectos"]') as HTMLButtonElement;
			const mas0 = document.body.querySelector('[aria-label="Subir volumen de efectos"]') as HTMLButtonElement;
			expect(menos0.getAttribute('aria-disabled')).toBe('true');
			expect(menos0.hasAttribute('disabled')).toBe(false);
			expect(mas0.hasAttribute('aria-disabled')).toBe(false);
			unmount(instancia);
			instancia = undefined as unknown as ReturnType<typeof mount>;
			document.body.innerHTML = '';

			// valor=100: el más no debe hacer nada.
			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 100,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos'
				},
			});
			flushSync();
			const menos100 = document.body.querySelector('[aria-label="Bajar volumen de efectos"]') as HTMLButtonElement;
			const mas100 = document.body.querySelector('[aria-label="Subir volumen de efectos"]') as HTMLButtonElement;
			expect(menos100.hasAttribute('aria-disabled')).toBe(false);
			expect(mas100.getAttribute('aria-disabled')).toBe('true');
			expect(mas100.hasAttribute('disabled')).toBe(false);
		});

		it('clampa arriba: 95 + paso 5 -> 100 (visible "100%")', () => {
			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 95,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos'
				},
			});
			flushSync();
			const mas = document.body.querySelector('[aria-label="Subir volumen de efectos"]') as HTMLButtonElement;
			mas.click();
			flushSync();
			expect(valorVisible()).toBe('100%');
		});

		it('clampa abajo: 5 - paso 5 -> 0 (visible "0%")', () => {
			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 5,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos'
				},
			});
			flushSync();
			const menos = document.body.querySelector('[aria-label="Bajar volumen de efectos"]') as HTMLButtonElement;
			menos.click();
			flushSync();
			expect(valorVisible()).toBe('0%');
		});

		it('onCambiar se invoca solo cuando el valor efectivo cambia', async () => {
			const onCambiar = vi.fn();
			const { anunciarPolite } = await import('$lib/a11y/live-region');
			(anunciarPolite as ReturnType<typeof vi.fn>).mockClear();

			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 50,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos',
					onCambiar
				},
			});
			flushSync();
			const mas = document.body.querySelector('[aria-label="Subir volumen de efectos"]') as HTMLButtonElement;
			mas.click();
			flushSync();
			expect(onCambiar).toHaveBeenCalledTimes(1);
			expect(onCambiar).toHaveBeenCalledWith(55);
		});

		it('con frenarToqueRepetido en la ventana, cinco toques a 100 ms en «más» suman cinco', () => {
		instancia = mount(ContadorReps, {
			target: document.body,
			props: { valor: 0 },
		});
		flushSync();
		const mas = document.body.querySelector('[aria-label="Agregar una repetición"]') as HTMLButtonElement;
		window.addEventListener('click', frenarToqueRepetido, true);
		try {
			for (let i = 0; i < 5; i += 1) {
				const evento = new MouseEvent('click', {
					bubbles: true,
					cancelable: true,
					detail: 1,
					clientX: 20,
					clientY: 20,
				});
				Object.defineProperty(evento, 'timeStamp', { value: 500_000 + i * 100 });
				mas.dispatchEvent(evento);
				flushSync();
			}
		} finally {
			window.removeEventListener('click', frenarToqueRepetido, true);
		}
		expect(valorVisible()).toBe('5');
	});

	it('anuncia por la region global al cambiar ("N por ciento")', async () => {
			const { anunciarPolite } = await import('$lib/a11y/live-region');
			(anunciarPolite as ReturnType<typeof vi.fn>).mockClear();

			instancia = mount(ContadorReps, {
				target: document.body,
				props: {
					valor: 30,
					min: 0,
					max: 100,
					paso: 5,
					unidad: 'porcentaje',
					etiquetaMenos: 'Bajar volumen de efectos',
					etiquetaMas: 'Subir volumen de efectos'
				},
			});
			flushSync();
			const mas = document.body.querySelector('[aria-label="Subir volumen de efectos"]') as HTMLButtonElement;
			mas.click();
			flushSync();
			expect(anunciarPolite).toHaveBeenCalledWith('35 por ciento');
		});
	});
});

// jsdom no mide anchos: el grupo y el tamaño del valor se fijan leyendo el
// componente, como en estilos-globales.test.ts. El valor "100%" solo se
// puede partir entre el número y el signo.
describe('ContadorReps - ancho del control con rótulo', () => {
	it('el grupo cede sin shrink-0 y el porcentaje lleva un wbr antes del signo', () => {
		const grupo = codigo.match(/<span class="([^"]*inline-flex[^"]*)"/)?.[1] ?? '';
		expect(grupo).not.toMatch(/shrink-0/);
		expect(grupo).toMatch(/min-w-0/);
		expect(grupo).toMatch(/max-w-full/);
		expect(grupo).toMatch(/gap-\[min\(0\.75rem,\s*2vw\)\]/);

		const estilo = codigo.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const valor = estilo.match(/\.valor\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(valor).toMatch(/font-size:\s*min\(1\.875rem,\s*12vw\)/);
		expect(valor).toMatch(/line-height:\s*2rem/);
		expect(codigo).toMatch(/\[overflow-wrap:anywhere\]/);

		const claseValor = codigo.match(/<span data-valor class="([^"]*)"/)?.[1] ?? '';
		expect(claseValor).toMatch(/\bvalor\b/);
		expect(claseValor).not.toMatch(/text-3xl/);

		document.body.innerHTML = '';
		const montado = mount(ContadorReps, {
			target: document.body,
			props: {
				valor: 100,
				min: 0,
				max: 100,
				paso: 5,
				unidad: 'porcentaje',
				etiquetaMenos: 'Bajar volumen de efectos',
				etiquetaMas: 'Subir volumen de efectos'
			},
		});
		flushSync();

		const elemento = document.body.querySelector('[data-valor]') as HTMLElement;
		expect(elemento.textContent).toBe('100%');
		const nodos = Array.from(elemento.childNodes);
		const indice = nodos.findIndex((n) => n.nodeName === 'WBR');
		expect(indice).toBeGreaterThan(-1);
		expect(nodos.slice(0, indice).map((n) => n.textContent).join('')).toBe('100');
		expect(nodos.slice(indice + 1).map((n) => n.textContent).join('')).toBe('%');
		unmount(montado);
	});
});