// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';

const piloto = vi.hoisted(() => ({
	estado: null as unknown,
	pausar: vi.fn(),
	reanudar: vi.fn(),
}));

vi.mock('$lib/sesion/cableado-piloto.svelte', () => ({
	piloto: {
		obtenerEstado: () => piloto.estado,
		pausar: () => piloto.pausar(),
		reanudar: () => piloto.reanudar(),
	},
}));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn() }));

import ControlPiloto from './ControlPiloto.svelte';
import { M } from '$lib/mensajes/ui';

describe('ControlPiloto', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		piloto.estado = { accion: 'preparar', restantes: 15, duracion: 15, enPausa: false, ciclo: 1 };
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	it('Pausar usa la variante secundaria, no la principal', () => {
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		const boton = document.getElementById('piloto-pausa') as HTMLButtonElement;
		expect(boton.textContent?.trim()).toBe(M.sesion.botonPausar);
		expect(boton.classList.contains('bg-accion')).toBe(false);
		expect(boton.classList.contains('border-border-strong')).toBe(true);
	});

	it('Pausar es el primero del control y no toma el foco al montarse', () => {
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		const botones = document.body.querySelectorAll('button');
		expect(botones[0]?.id).toBe('piloto-pausa');
		expect(document.activeElement?.id).not.toBe('piloto-pausa');
	});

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
			const montado = mount(ControlPiloto, {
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
				const montado = mount(ControlPiloto, { target: document.body });
				flushSync();
				expect(textoAccesible(), `${etiqueta} faltan ${restantes}`)
					.toContain(`${M.sesion.botonPausar} ${etiqueta}: ${menos}`);
				unmount(montado);
			}
		}
	});

	it('en ritmo el lector calla en marcha y oye la repetición al pausar', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 10, enPausa: false, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();
		expect(textoAccesible()).toBe(M.sesion.botonPausar);
		unmount(instancia);

		document.body.innerHTML = '';
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 10, enPausa: true, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body, props: { enPausa: true } });
		flushSync();
		expect(textoAccesible()).toBe(`${M.sesion.botonReanudarPiloto} Repetición 1 de 10`);
	});

	it('en ritmo el número es grande, el total va a su lado y el lector oye lo mismo', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 3, total: 6, enPausa: false, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		const numero = document.querySelector('.repeticion-numero') as HTMLElement;
		expect(numero.textContent?.trim()).toBe('3');
		expect(numero.className).toContain('text-[5.5rem]');
		const visible = numero.closest('[aria-hidden="true"]') as HTMLElement;
		expect(visible.textContent?.replace(/\s+/g, ' ').trim()).toBe('Repetición 3 de 6');
		expect(document.querySelector('.sr-only')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Repetición 3 de 6');
		expect(textoAccesible()).toBe(M.sesion.botonPausar);
	});

	it('el anillo muestra la etiqueta sobre el reloj en minutos y segundos', () => {
		piloto.estado = { accion: 'preparar', restantes: 15, duracion: 15, enPausa: false, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		const anillo = document.querySelector('.anillo-tiempo');
		expect(anillo?.getAttribute('aria-hidden')).toBe('true');
		expect(anillo?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Preparación 0:15');
	});

	it('el cambio de lado muestra y dice su rótulo sin mover el botón', () => {
		piloto.estado = { accion: 'cambio', restantes: 5, duracion: 5, enPausa: false, ciclo: 2 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		expect(document.getElementById('piloto-pausa')).not.toBeNull();
		expect(document.querySelector('.anillo-tiempo')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Cambia de lado 0:05');
		expect(textoAccesible()).toBe(`${M.sesion.botonPausar} Cambia de lado: 5 segundos`);
	});

	it('en las planchas el rótulo dice en qué lado se sostiene', () => {
		piloto.estado = {
			accion: 'sostener', restantes: 15, duracion: 15, enPausa: false, ciclo: 2, lado: 'primero',
		};
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		expect(document.querySelector('.anillo-tiempo')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Sosteniendo, primer lado 0:15');
		expect(textoAccesible()).toBe(`${M.sesion.botonPausar} Sosteniendo, primer lado: 15 segundos`);
	});

	it('en el ritmo el lector y la vista dicen en qué lado va la repetición', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 3, total: 8, enPausa: true, ciclo: 2, lado: 'primero' };
		instancia = mount(ControlPiloto, { target: document.body, props: { enPausa: true } });
		flushSync();

		expect(document.querySelector('.sr-only')?.textContent?.replace(/\s+/g, ' ').trim())
			.toBe('Repetición 3 de 8, primer lado');
		expect(textoAccesible()).toBe(`${M.sesion.botonReanudarPiloto} Repetición 3 de 8, primer lado`);
		unmount(instancia);

		document.body.innerHTML = '';
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 8, enPausa: false, ciclo: 2, lado: 'segundo' };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();
		const visible = document.querySelector('.repeticion-numero')?.closest('[aria-hidden="true"]') as HTMLElement;
		expect(visible.textContent?.replace(/\s+/g, ' ').trim()).toBe('Repetición 1 de 8, segundo lado');
	});
});
