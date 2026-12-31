// @vitest-environment jsdom
//
// Aspecto de la sesión: jerarquía, espacios parejos y botones con ícono.
// jsdom no mide píxeles: las clases se leen en la fuente y el nombre de
// los botones se comprueba en el árbol accesible.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { readFileSync } from 'node:fs';
import { M } from '$lib/mensajes/ui';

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

import ControlPiloto from '$lib/components/ControlPiloto.svelte';
import Pausa from '$lib/components/iconos/Pausa.svelte';
import Reproducir from '$lib/components/iconos/Reproducir.svelte';
import Lapiz from '$lib/components/iconos/Lapiz.svelte';

function fuente(ruta: string): string {
	return readFileSync(`src/${ruta}`, 'utf-8');
}

function textoAccesible(raiz: Node): string {
	const partes: string[] = [];
	function visitar(nodo: Node): void {
		if (
			nodo.nodeType === Node.ELEMENT_NODE &&
			(nodo as Element).getAttribute('aria-hidden') === 'true'
		) return;
		if (nodo.nodeType === Node.TEXT_NODE) partes.push(nodo.textContent ?? '');
		for (const hijo of Array.from(nodo.childNodes)) visitar(hijo);
	}
	visitar(raiz);
	return partes.join('').replace(/\s+/g, ' ').trim();
}

function botonCon(codigo: string, literal: string): string {
	const i = codigo.indexOf(literal);
	expect(i, `botón con ${literal}`).toBeGreaterThan(-1);
	const inicio = codigo.lastIndexOf('<Boton', i);
	const fin = codigo.indexOf('</Boton>', i);
	return codigo.slice(inicio, fin + '</Boton>'.length);
}

beforeEach(() => {
	document.body.innerHTML = '';
	piloto.estado = null;
});

describe('jerarquía de la serie', () => {
	const codigo = fuente('lib/components/EjercicioSesion.svelte');

	it('el progreso es lo más grande y oscuro, a 8 px del objetivo', () => {
		const lineas = codigo.split('\n');
		const i = lineas.findIndex((l) => l.includes('M.sesion.progresoEjercicio'));
		const clase = lineas[i - 1]?.match(/class="([^"]*)"/)?.[1] ?? '';
		expect(clase).toContain('text-xl');
		expect(clase).toContain('font-bold');
		expect(clase).toContain('text-text-primary');
		expect(clase).not.toContain('text-text-secondary');

		const objetivo = lineas.find((l) => l.includes('partesObjetivo.rotulo')) ?? '';
		expect(objetivo).toMatch(/<p class="[^"]*\bmt-2\b[^"]*">/);
	});

	it('la cantidad del objetivo se parte por sílabas', () => {
		expect(codigo).toMatch(
			/class="[^"]*\bcantidad-objetivo\b[^"]*"[^>]*>\{partesObjetivo\.valor\}/,
		);
		const estilo = codigo.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		expect(estilo).toMatch(/\.cantidad-objetivo\s*\{[^}]*hyphens:\s*auto/);
	});
});

describe('espacios del control de la sesión automática', () => {
	const codigo = fuente('lib/components/ControlPiloto.svelte');
	let instancia: ReturnType<typeof mount> | undefined;

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		document.body.innerHTML = '';
	});

	it('el lector oye lo mismo y el texto para el lector no ocupa lugar', () => {
		piloto.estado = { accion: 'preparar', restantes: 15, duracion: 15, enPausa: false, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();
		const accesible = textoAccesible(document.body);
		expect(accesible).toContain('Preparación: 15 segundos');
		expect(accesible).not.toContain('0:15');
		const parrafo = [...document.body.querySelectorAll('p')].find((p) =>
			p.textContent?.includes('Preparación: 15 segundos'),
		);
		expect(parrafo?.classList.contains('sr-only')).toBe(true);
	});

	it('deja 16 px entre el botón y la cuenta y 16 hasta la tarima', () => {
		const contenedor = codigo.match(/<div class="([^"]*\bmb-4\b[^"]*)"/)?.[1] ?? '';
		expect(contenedor).toContain('gap-4');
		expect(contenedor).not.toMatch(/\bgap-2\b/);
	});

	it('Pausar y Reanudar llevan ícono sin cambiar el nombre accesible', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 6, enPausa: false, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();
		const pausar = document.getElementById('piloto-pausa') as HTMLButtonElement;
		expect(pausar.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		expect(textoAccesible(pausar)).toBe(M.sesion.botonPausar);
		unmount(instancia);

		document.body.innerHTML = '';
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 6, enPausa: true, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body, props: { enPausa: true } });
		flushSync();
		const reanudar = document.getElementById('piloto-pausa') as HTMLButtonElement;
		expect(reanudar.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		expect(textoAccesible(reanudar)).toBe(M.sesion.botonReanudarPiloto);
	});
});

describe('íconos de la columna de herramientas', () => {
	it('el descanso y la serie ponen el ícono acordado sin tocar el texto', () => {
		const descanso = fuente('lib/components/DescansoSesion.svelte');
		const serie = fuente('lib/components/EjercicioSesion.svelte');
		expect(botonCon(descanso, 'M.sesion.tituloComoHacer(ejercicioSiguiente.nombre)')).toContain(
			'<Informacion tamano="1.25em" />',
		);
		expect(botonCon(descanso, 'M.sesion.botonSumarDescanso')).toContain(
			'<Cronometro tamano="1.25em" />',
		);
		expect(botonCon(descanso, 'M.sesion.botonAjustarReps')).toContain(
			'<Lapiz tamano="1.25em" />',
		);
		expect(botonCon(serie, 'M.sesion.botonComoHacer')).toContain('<Informacion tamano="1.25em" />');
		expect(botonCon(serie, 'M.sesion.botonReportarDolor')).toContain('<Alerta tamano="1.25em" />');
		expect(botonCon(serie, 'M.sesion.botonTerminarSesion')).toContain('<Bandera tamano="1.25em" />');
	});

	it('los íconos nuevos dibujan dos capas ocultas al lector', () => {
		for (const Icono of [Pausa, Reproducir, Lapiz]) {
			document.body.innerHTML = '';
			const montado = mount(Icono, { target: document.body });
			flushSync();
			const svg = document.body.querySelector('svg');
			expect(svg?.getAttribute('aria-hidden')).toBe('true');
			expect(document.body.querySelectorAll('svg path')).toHaveLength(2);
			unmount(montado);
		}
	});
});

describe('espacios del descanso', () => {
	it('el reloj no lleva margen arriba y la línea de después conserva el de abajo', () => {
		const codigo = fuente('lib/components/DescansoSesion.svelte');
		expect(codigo).toContain('<div class="text-center">');
		expect(codigo).not.toContain('<div class="text-center my-4">');
		expect(codigo).toContain(
			'<p class="m-0 mt-2 text-center text-text-secondary text-balance">{lineaDespuesTexto}</p>',
		);
	});

	it('el ícono de Cómo hacer queda junto al texto repartido en líneas parejas', () => {
		const codigo = fuente('lib/components/DescansoSesion.svelte');
		const boton = botonCon(codigo, 'M.sesion.tituloComoHacer(ejercicioSiguiente.nombre)');
		expect(boton).toContain('<span class="inline-flex items-center gap-2 text-left">');
		expect(boton).toContain('<Informacion tamano="1.25em" />');
		expect(boton).toContain(
			'<span class="text-balance">{M.sesion.tituloComoHacer(ejercicioSiguiente.nombre)}</span>',
		);
	});
});

describe('ancho del contador de cantidad', () => {
	it('el número reserva tres cifras y cuatro caracteres en porcentaje', () => {
		const codigo = fuente('lib/components/ContadorReps.svelte');
		const estilo = codigo.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const valor = estilo.match(/\.valor\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		const porcentaje = estilo.match(/\.valor-porcentaje\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(valor).toMatch(/min-width:\s*3ch/);
		expect(porcentaje).toMatch(/min-width:\s*4ch/);
		const claseValor = codigo.match(/<span data-valor class="([^"]*)"/)?.[1] ?? '';
		expect(claseValor).toContain("unidad === 'porcentaje' ? 'valor-porcentaje' : ''");
	});
});

describe('títulos dentro de una tarjeta', () => {
	it('Card fija el tamaño una sola vez para todo h2 de la tarjeta', () => {
		const estilo = fuente('lib/components/Card.svelte').match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
		const regla = estilo.match(/:global\(h2\)\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(regla).toMatch(/font-size:\s*1\.125rem/);
		expect(regla).toMatch(/font-weight:\s*600/);
	});

	it('Cierre, Dolor y PostSerie no repiten el tamaño del h2', () => {
		for (const ruta of [
			'lib/components/CierreSesion.svelte',
			'lib/components/DolorSesion.svelte',
			'lib/components/PostSerieSesion.svelte',
		]) {
			const h2s = fuente(ruta).split('\n').filter((l) => l.includes('<h2')).join('\n');
			expect(h2s, ruta).not.toMatch(/text-(?:lg|xl|2xl)|font-(?:bold|semibold)/);
		}
	});

	it('el primer elemento de la tarjeta del cierre no lleva margen arriba', () => {
		const lineas = fuente('lib/components/CierreSesion.svelte').split('\n');
		const i = lineas.findIndex((l) => l.includes('M.sesion.duracionCierre'));
		const clase = lineas[i - 1]?.match(/class="([^"]*)"/)?.[1] ?? '';
		expect(clase).not.toMatch(/\bmt-\d/);
	});
});
