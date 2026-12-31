// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';

const piloto = vi.hoisted(() => ({
	estado: null as unknown,
}));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({
	piloto: {
		obtenerEstado: () => piloto.estado,
	},
}));

import CuentaSesion from './CuentaSesion.svelte';

function textoAccesible(): string {
	const partes: string[] = [];
	const visitar = (nodo: Node): void => {
		if (nodo.nodeType === Node.ELEMENT_NODE) {
			const elemento = nodo as Element;
			if (elemento.getAttribute('aria-hidden') === 'true') return;
			for (const hijo of elemento.childNodes) visitar(hijo);
		} else if (nodo.nodeType === Node.TEXT_NODE) {
			partes.push(nodo.textContent ?? '');
		}
	};
	visitar(document.body);
	return partes.join('').replace(/\s+/g, ' ').trim();
}

describe('CuentaSesion', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		piloto.estado = { accion: 'preparar', restantes: 15, duracion: 15, enPausa: false, ciclo: 1 };
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('sin cuenta en marcha no dibuja nada, ni un hueco', () => {
		piloto.estado = null;
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();

		expect(document.body.querySelector('*')).toBeNull();
		expect(document.body.textContent).toBe('');
	});

	it('el lector oye lo mismo en preparar, sostener y ritmo, en marcha y en pausa', () => {
		const casos = [
			{
				nombre: 'preparar en marcha',
				estado: { accion: 'preparar', restantes: 15, duracion: 15, enPausa: false, ciclo: 1 },
				enPausa: false,
				esperado: 'Preparación: 15 segundos',
				oculto: '0:15',
			},
			{
				nombre: 'sostener en marcha',
				estado: { accion: 'sostener', restantes: 45, duracion: 45, enPausa: false, ciclo: 1 },
				enPausa: false,
				esperado: 'Sosteniendo: 45 segundos',
				oculto: '0:45',
			},
			{
				nombre: 'preparar en pausa',
				estado: { accion: 'preparar', restantes: 7, duracion: 15, enPausa: true, ciclo: 1 },
				enPausa: true,
				esperado: 'Preparación: 7 segundos',
				oculto: '0:07',
			},
			{
				nombre: 'sostener en pausa',
				estado: { accion: 'sostener', restantes: 30, duracion: 45, enPausa: true, ciclo: 1 },
				enPausa: true,
				esperado: 'Sosteniendo: 30 segundos',
				oculto: '0:30',
			},
		];
		for (const caso of casos) {
			document.body.innerHTML = '';
			piloto.estado = caso.estado;
			const montado = mount(CuentaSesion, {
				target: document.body,
				props: { enPausa: caso.enPausa },
			});
			flushSync();
			const accesible = textoAccesible();
			expect(accesible, caso.nombre).toContain(caso.esperado);
			expect(accesible, caso.nombre).not.toContain(caso.oculto);
			unmount(montado);
		}
	});

	it('con total 45 el texto oculto no cambia en los segundos de aviso', () => {
		const casos: [number, string][] = [
			[30, 'menos de 40 segundos'],
			[29, 'menos de 30 segundos'],
			[20, 'menos de 30 segundos'],
			[10, 'menos de 30 segundos'],
			[5, 'menos de 30 segundos'],
		];
		for (const accion of ['preparar', 'sostener']) {
			const etiqueta = accion === 'preparar' ? 'Preparación' : 'Sosteniendo';
			for (const [restantes, menos] of casos) {
				document.body.innerHTML = '';
				piloto.estado = { accion, restantes, duracion: 45, enPausa: false, ciclo: 1 };
				const montado = mount(CuentaSesion, { target: document.body });
				flushSync();
				expect(textoAccesible(), `${etiqueta} faltan ${restantes}`)
					.toContain(`${etiqueta}: ${menos}`);
				unmount(montado);
			}
		}
	});

	it('en ritmo el lector calla en marcha y oye la repetición al pausar', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 10, enPausa: false, ciclo: 1 };
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();
		expect(textoAccesible()).toBe('');
		unmount(instancia);

		document.body.innerHTML = '';
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 10, enPausa: true, ciclo: 1 };
		instancia = mount(CuentaSesion, { target: document.body, props: { enPausa: true } });
		flushSync();
		expect(textoAccesible()).toBe('Repetición 1 de 10');
	});

	it('en ritmo el número es grande, el total va a su lado y el lector oye lo mismo', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 3, total: 6, enPausa: false, ciclo: 1 };
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();

		const numero = document.querySelector('.repeticion-numero') as HTMLElement;
		expect(numero.textContent?.trim()).toBe('3');
		expect(numero.className).toContain('text-[min(11rem,45vw)]');
		const visible = numero.closest('[aria-hidden="true"]') as HTMLElement;
		expect(visible.textContent?.replace(/\s+/g, ' ').trim()).toBe('Repetición 3 de 6');
		expect(document.querySelector('.sr-only')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Repetición 3 de 6');
		expect(textoAccesible()).toBe('');
	});

	it('con menos de un minuto el reloj muestra solo los segundos y con uno o más minutos y segundos', () => {
		const casos: [number, string, boolean][] = [
			[125, '2:05', false],
			[60, '1:00', false],
			[59, '59', true],
			[5, '5', true],
		];
		for (const [restantes, esperado, corto] of casos) {
			document.body.innerHTML = '';
			piloto.estado = {
				accion: 'sostener', restantes, duracion: 125, enPausa: false, ciclo: 1,
			};
			const montado = mount(CuentaSesion, { target: document.body });
			flushSync();
			const numero = document.querySelector('.anillo-tiempo .numeros') as HTMLElement;
			expect(numero.textContent, `faltan ${restantes}`).toBe(esperado);
			expect(numero.classList.contains('corto'), `faltan ${restantes}`).toBe(corto);
			unmount(montado);
		}
	});

	it('el anillo muestra la etiqueta sobre el reloj', () => {
		piloto.estado = { accion: 'preparar', restantes: 15, duracion: 15, enPausa: false, ciclo: 1 };
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();

		const anillo = document.querySelector('.anillo-tiempo');
		expect(anillo?.getAttribute('aria-hidden')).toBe('true');
		expect(anillo?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Preparación 15');
	});

	it('el cambio de lado muestra y dice su rótulo', () => {
		piloto.estado = { accion: 'cambio', restantes: 5, duracion: 5, enPausa: false, ciclo: 2 };
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();

		expect(document.querySelector('.anillo-tiempo')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Cambia de lado 5');
		expect(textoAccesible()).toBe('Cambia de lado: 5 segundos');
	});

	it('en las planchas el rótulo dice en qué lado se sostiene', () => {
		piloto.estado = {
			accion: 'sostener', restantes: 15, duracion: 15, enPausa: false, ciclo: 2, lado: 'primero',
		};
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();

		expect(document.querySelector('.anillo-tiempo')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Sosteniendo, primer lado 15');
		expect(textoAccesible()).toBe('Sosteniendo, primer lado: 15 segundos');
	});

	it('en el ritmo el lector y la vista dicen en qué lado va la repetición', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 3, total: 8, enPausa: true, ciclo: 2, lado: 'primero' };
		instancia = mount(CuentaSesion, { target: document.body, props: { enPausa: true } });
		flushSync();

		expect(document.querySelector('.sr-only')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Repetición 3 de 8, primer lado');
		expect(textoAccesible()).toBe('Repetición 3 de 8, primer lado');
		unmount(instancia);
		instancia = undefined;

		document.body.innerHTML = '';
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 8, enPausa: false, ciclo: 2, lado: 'segundo' };
		instancia = mount(CuentaSesion, { target: document.body });
		flushSync();
		const visible = document.querySelector('.repeticion-numero')?.closest('[aria-hidden="true"]') as HTMLElement;
		expect(visible.textContent?.replace(/\s+/g, ' ').trim()).toBe('Repetición 1 de 8, segundo lado');
		expect(textoAccesible()).toBe('');
	});
});
