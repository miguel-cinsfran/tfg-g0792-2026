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

	it('solo muestra el botón de pausa aunque haya una cuenta en marcha', () => {
		piloto.estado = { accion: 'ritmo', repeticion: 1, total: 6, enPausa: false, ciclo: 1 };
		instancia = mount(ControlPiloto, { target: document.body });
		flushSync();

		expect(document.body.querySelectorAll('button')).toHaveLength(1);
		expect(document.querySelector('.repeticion-numero')).toBeNull();
		expect(document.querySelector('.anillo-tiempo')).toBeNull();
	});
});
