// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import type { Perfil } from '$lib/motor/schema';
import { perfilBase } from '../../../../tests/fixtures/perfil-base';
import { M } from '$lib/mensajes/ui';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

const doble = vi.hoisted(() => ({
	perfil: null as Perfil | null,
	permiso: true,
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
	avisar: vi.fn(),
	ponerAlDia: vi.fn(),
	armarAvisos: vi.fn(),
	avisos: [] as { id: number; cuando: Date; titulo: string; cuerpo: string; clase: string }[],
	pedirPermiso: vi.fn(),
	enviarPrueba: vi.fn(),
	abrirAjuste: vi.fn(),
	sonar: vi.fn(),
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));

vi.mock('$lib/db/consultas', () => ({
	suscribirPerfil: (alRecibir: (p: Perfil | null) => void) => {
		alRecibir(doble.perfil);
		return () => {};
	},
	suscribirHistorial: (alRecibir: (h: unknown[]) => void) => {
		alRecibir([]);
		return () => {};
	},
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => doble.anunciarPolite(...args),
	anunciarAssertive: (...args: unknown[]) => doble.anunciarAssertive(...args),
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => doble.avisar(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: (...args: unknown[]) => doble.sonar(...args) }));

vi.mock('$lib/recordatorios/avisos-android', () => ({
	permisoConcedido: async () => doble.permiso,
	pedirPermiso: async () => {
		if (doble.permiso) doble.pedirPermiso();
		return doble.permiso;
	},
	enviarPrueba: async () => { doble.enviarPrueba(); },
	abrirAjuste: async (canal?: string) => { doble.abrirAjuste(canal); },
	canalActivo: () => 'recordatorios-kin',
}));

vi.mock('$lib/recordatorios/poner-al-dia', () => ({
	ponerAlDia: (...args: unknown[]) => doble.ponerAlDia(...args),
	armarAvisos: async () => {
		doble.armarAvisos();
		return doble.avisos;
	},
}));

import Pagina from './+page.svelte';

function porTexto(texto: string): HTMLButtonElement | undefined {
	return [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(
		(b) => (b.textContent ?? '').replace(/\s+/g, ' ').trim() === texto
	);
}

function interruptor(nombre: string): HTMLButtonElement | undefined {
	return [...document.body.querySelectorAll<HTMLButtonElement>('button[role="switch"]')].find((b) =>
		(b.textContent ?? '').includes(nombre)
	);
}

async function esperar(fn: () => void) {
	fn();
	flushSync();
	await new Promise((resolver) => setTimeout(resolver, 0));
	flushSync();
}

describe('Pantalla de recordatorios', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		doble.perfil = perfilBase({ dias_semana: 3 });
		doble.permiso = true;
		doble.anunciarPolite.mockClear();
		doble.anunciarAssertive.mockClear();
		doble.avisar.mockClear();
		doble.ponerAlDia.mockClear();
		doble.armarAvisos.mockClear();
		doble.avisos = [{
			id: 101,
			cuando: new Date(2026, 11, 28, 18, 0),
			titulo: 'Hoy toca entrenar',
			cuerpo: 'Ya tengo la vincha puesta. ¿Vamos?',
			clase: 'dia',
		}];
		doble.pedirPermiso.mockClear();
		doble.enviarPrueba.mockClear();
		doble.abrirAjuste.mockClear();
		vi.spyOn(Date, 'now').mockReturnValue(new Date(2026, 11, 27, 12, 0).getTime());
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		vi.restoreAllMocks();
	});

	it('de fábrica solo muestra el interruptor desactivado y su texto, con foco en el h1', () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();

		expect(document.body.querySelector('h1')?.textContent).toBe('Recordatorios');
		expect(document.activeElement).toBe(document.body.querySelector('h1'));
		const principal = interruptor('Recordatorios');
		expect(principal?.getAttribute('aria-checked')).toBe('false');
		expect(document.body.textContent).toContain(M.recordatorios.pantalla.desactivados);
		expect(document.body.querySelectorAll('input[type="checkbox"]').length).toBe(0);
		expect(document.body.querySelector('input[type="time"]')).toBeNull();
		expect(porTexto('Probar recordatorio')).toBeUndefined();
	});

	it('al activar con permiso aparecen todos los controles en el orden pedido y se anuncia una vez', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		const h1 = document.body.querySelector('h1');

		await esperar(() => { interruptor('Recordatorios')?.click(); });

		expect(localStorage.getItem('recordatorios-activados')).toBe('1');
		expect(doble.pedirPermiso).toHaveBeenCalledOnce();
		expect(doble.avisar).toHaveBeenCalledOnce();
		expect(doble.avisar).toHaveBeenCalledWith(M.recordatorios.pantalla.avisoActivados);
		expect(doble.ponerAlDia).toHaveBeenCalled();
		expect(document.activeElement).toBe(h1);

		const controles = [...document.body.querySelectorAll('button, label, input[type="time"], p')]
			.map((el) => (el.getAttribute('aria-label') ?? el.textContent ?? '').replace(/\s+/g, ' ').trim())
			.filter((s) => s.length > 0);
		const pos = (texto: string) => controles.findIndex((s) => s.includes(texto));
		expect(pos('Recordatorios')).toBeLessThan(pos('Lunes'));
		expect(pos('Lunes')).toBeLessThan(pos('Hora'));
		expect(pos('Hora')).toBeLessThan(pos('Próximo recordatorio'));
		expect(pos('Próximo recordatorio')).toBeLessThan(pos('Avisar sobre la racha'));
		expect(pos('Avisar sobre la racha')).toBeLessThan(pos('Probar recordatorio'));
		expect(pos('Probar recordatorio')).toBeLessThan(pos('Cambiar sonido en Android'));
		expect(document.body.textContent).toContain(M.recordatorios.pantalla.notaFinal);
		expect(document.body.querySelectorAll('input[type="checkbox"]').length).toBe(7);
	});

	it('los dos interruptores quedan sueltos, sin borde de grupo', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });

		const principal = interruptor('Recordatorios')!;
		const racha = interruptor('Avisar sobre la racha')!;
		expect(principal.closest('.grupo-filas')).toBeNull();
		expect(racha.closest('.grupo-filas')).toBeNull();
		expect(racha.parentElement?.className).toBe('mt-6');
	});

	it('sin permiso no queda activado, anuncia el motivo, ofrece Permitir en Android y no mueve el foco', async () => {
		doble.permiso = false;
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		const h1 = document.body.querySelector('h1');

		await esperar(() => { interruptor('Recordatorios')?.click(); });

		expect(localStorage.getItem('recordatorios-activados')).not.toBe('1');
		expect(interruptor('Recordatorios')?.getAttribute('aria-checked')).toBe('false');
		expect(doble.anunciarAssertive).toHaveBeenCalledWith(M.recordatorios.pantalla.sinPermiso);
		expect(document.body.textContent).toContain(M.recordatorios.pantalla.sinPermiso);
		expect(porTexto('Permitir en Android')).toBeDefined();
		expect(document.activeElement).toBe(h1);
		await esperar(() => { porTexto('Permitir en Android')?.click(); });
		expect(doble.abrirAjuste).toHaveBeenCalledWith(undefined);
	});

	it('si el permiso se quita más tarde la pantalla lo dice igual', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });
		expect(porTexto('Permitir en Android')).toBeUndefined();

		doble.permiso = false;
		await esperar(() => { document.dispatchEvent(new Event('visibilitychange')); });
		expect(document.body.textContent).toContain(M.recordatorios.pantalla.sinPermiso);
		expect(porTexto('Permitir en Android')).toBeDefined();
	});

	it('los días propuestos vienen del plan y marcar uno no anuncia aparte', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });

		const casillas = [...document.body.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
		expect(casillas.map((c) => c.checked)).toEqual([true, false, true, false, true, false, false]);
		expect(localStorage.getItem('recordatorios-dias')).toBeNull();

		doble.avisar.mockClear();
		await esperar(() => { casillas[1].click(); });
		expect(localStorage.getItem('recordatorios-dias')).toBe('1,2,3,5');
		expect(doble.avisar).not.toHaveBeenCalled();
		expect(doble.ponerAlDia).toHaveBeenCalled();
	});

	it('la hora tiene rótulo visible, área táctil de 48 px y avisa al cambiar; vacía vuelve atrás', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });

		const input = document.body.querySelector<HTMLInputElement>('input[type="time"]');
		const label = document.body.querySelector<HTMLLabelElement>('label[for="hora-recordatorios"]');
		expect(input?.id).toBe('hora-recordatorios');
		expect(label?.textContent?.trim()).toBe('Hora');
		expect(input?.className).toContain('min-h-12');
		expect(input?.value).toBe('18:00');

		doble.avisar.mockClear();
		await esperar(() => {
			if (input) { input.value = '20:15'; input.dispatchEvent(new Event('change', { bubbles: true })); }
		});
		expect(localStorage.getItem('recordatorios-hora')).toBe('20:15');
		expect(doble.avisar).toHaveBeenCalledWith('Hora: 20:15');

		doble.avisar.mockClear();
		await esperar(() => {
			if (input) { input.value = ''; input.dispatchEvent(new Event('change', { bubbles: true })); }
		});
		expect(input?.value).toBe('20:15');
		expect(localStorage.getItem('recordatorios-hora')).toBe('20:15');
		expect(doble.avisar).not.toHaveBeenCalled();
	});

	it('el texto del próximo dice la fecha y la hora elegidas', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });
		expect(document.body.textContent).toContain('Próximo recordatorio: lunes 28 de diciembre, 18:00.');
	});

	it('el interruptor de racha, la prueba y el botón del sonido avisan y llaman a su módulo', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });
		doble.avisar.mockClear();

		await esperar(() => { interruptor('Avisar sobre la racha')?.click(); });
		expect(localStorage.getItem('recordatorios-avisar-racha')).toBe('0');
		expect(doble.avisar).toHaveBeenCalledWith(M.recordatorios.pantalla.avisoRachaDesactivado);

		await esperar(() => { porTexto('Probar recordatorio')?.click(); });
		expect(doble.enviarPrueba).toHaveBeenCalledOnce();
		expect(doble.avisar).toHaveBeenCalledWith(M.recordatorios.pantalla.avisoPrueba);

		await esperar(() => { porTexto('Cambiar sonido en Android')?.click(); });
		expect(doble.abrirAjuste).toHaveBeenCalledWith('recordatorios-kin');
	});

	it('al desactivar avisa y deja solo el interruptor y su texto', async () => {
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });
		doble.avisar.mockClear();

		await esperar(() => { interruptor('Recordatorios')?.click(); });
		expect(localStorage.getItem('recordatorios-activados')).toBe('0');
		expect(doble.avisar).toHaveBeenCalledWith(M.recordatorios.pantalla.avisoDesactivados);
		expect(document.body.querySelectorAll('input[type="checkbox"]').length).toBe(0);
		expect(document.body.querySelector('input[type="time"]')).toBeNull();
	});

	it('sin permiso al entrar y desactivados muestra el texto normal, y el aviso solo tras intentar activar', async () => {
		doble.permiso = false;
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => {});

		expect(document.body.textContent).toContain(M.recordatorios.pantalla.desactivados);
		expect(document.body.textContent).not.toContain(M.recordatorios.pantalla.sinPermiso);
		expect(porTexto('Permitir en Android')).toBeUndefined();

		await esperar(() => { interruptor('Recordatorios')?.click(); });
		expect(document.body.textContent).toContain(M.recordatorios.pantalla.sinPermiso);
		expect(porTexto('Permitir en Android')).toBeDefined();
		expect(document.body.textContent).not.toContain('Próximo recordatorio:');

		doble.permiso = true;
		await esperar(() => { document.dispatchEvent(new Event('visibilitychange')); });
		expect(document.body.textContent).not.toContain(M.recordatorios.pantalla.sinPermiso);
		expect(porTexto('Permitir en Android')).toBeUndefined();
	});

	it('el próximo usa el primer aviso programado, aunque sea de racha, y la página no importa planificar', async () => {
		const codigo = readFileSync('src/routes/config/recordatorios/+page.svelte', 'utf-8');
		expect(codigo).not.toContain('planificar');

		doble.avisos = [
			{
				id: 100,
				cuando: new Date(2026, 11, 28, 18, 0),
				titulo: 'Racha de 3 semanas',
				cuerpo: 'Nos faltan 2 sesiones y hay 2 días, contando hoy. ¡Llegamos!',
				clase: 'racha',
			},
			{
				id: 101,
				cuando: new Date(2026, 11, 30, 18, 0),
				titulo: 'Hoy toca entrenar',
				cuerpo: 'Ya tengo la vincha puesta. ¿Vamos?',
				clase: 'dia',
			},
		];
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });

		expect(doble.armarAvisos).toHaveBeenCalled();
		expect(document.body.textContent).toContain('Próximo recordatorio: lunes 28 de diciembre, 18:00.');
	});

	it('con una sesión sin terminar el próximo dice la fecha del primer aviso, no la de hoy', async () => {
		doble.avisos = [
			{
				id: 101,
				cuando: new Date(2026, 11, 28, 18, 0),
				titulo: 'Hoy toca entrenar',
				cuerpo: 'Ya tengo la vincha puesta. ¿Vamos?',
				clase: 'dia',
			},
		];
		instancia = mount(Pagina, { target: document.body });
		flushSync();
		await esperar(() => { interruptor('Recordatorios')?.click(); });

		expect(document.body.textContent).toContain('Próximo recordatorio: lunes 28 de diciembre, 18:00.');
	});
});
