// @vitest-environment jsdom
//
// Contenido de la pantalla de Voz de la sesión: el párrafo, el interruptor,
// el volumen y las tres velocidades. Cambiar velocidad o volumen dice una
// muestra, salvo que haya un lector activo.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import AjustesVoz from './AjustesVoz.svelte';
import { M } from '$lib/mensajes/ui';

const estado = vi.hoisted(() => ({
	conLector: false,
	speak: vi.fn(),
	stop: vi.fn(),
	avisar: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
	registerPlugin: () => ({ activo: () => Promise.resolve({ activo: estado.conLector }) }),
}));

vi.mock('@capacitor-community/text-to-speech', () => ({
	TextToSpeech: {
		speak: (opciones: unknown) => estado.speak(opciones),
		stop: () => estado.stop(),
		getSupportedLanguages: () => Promise.resolve({ languages: ['es-ES'] }),
	},
	QueueStrategy: { Flush: 0, Add: 1 },
}));

vi.mock('$lib/sonido/reproducir', () => ({ sonar: () => {} }));
vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estado.avisar(...args),
}));

function radio(valor: string): HTMLInputElement {
	const input = document.querySelector(`input[value="${valor}"]`);
	expect(input, `existe el radio ${valor}`).not.toBeNull();
	return input as HTMLInputElement;
}

function deslizador(): HTMLInputElement {
	const input = document.querySelector('input[type="range"]');
	expect(input, 'existe el deslizador de volumen').not.toBeNull();
	return input as HTMLInputElement;
}

async function esperarMuestra(): Promise<void> {
	await vi.waitFor(() => expect(estado.speak).toHaveBeenCalled());
}

describe('AjustesVoz', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estado.conLector = false;
		for (const fn of [estado.speak, estado.stop, estado.avisar]) fn.mockReset();
		estado.speak.mockResolvedValue(undefined);
		estado.stop.mockResolvedValue(undefined);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('muestra la línea, el interruptor, el volumen y las tres velocidades de fábrica', () => {
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		expect(document.querySelector('h2')).toBeNull();
		expect(document.body.textContent).toContain(M.configuracion.audio.voz.descripcion);
		const interruptor = document.querySelector('button.fila-configuracion');
		expect(interruptor?.getAttribute('role')).toBe('switch');
		expect(interruptor?.getAttribute('aria-checked')).toBe('true');
		expect(interruptor?.textContent).toContain(M.configuracion.audio.voz.titulo);
		const etiquetas = [...document.querySelectorAll('label')].map((l) => l.textContent?.trim());
		expect(etiquetas).toContain(M.configuracion.audio.voz.velocidadNormal);
		expect(etiquetas).toContain(M.configuracion.audio.voz.velocidadRapida);
		expect(etiquetas).toContain(M.configuracion.audio.voz.velocidadMuyRapida);
		expect(radio('1').checked).toBe(true);
		expect(deslizador().getAttribute('aria-label')).toBe(M.configuracion.audio.voz.volumen);
		expect(deslizador().getAttribute('aria-valuetext')).toBe('100 %');
	});

	it('el recorrido va de la línea al interruptor, el volumen y las velocidades sin mover el foco', () => {
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		const linea = [...document.querySelectorAll('p')].find((p) => p.textContent === M.configuracion.audio.voz.descripcion)!;
		const interruptor = document.querySelector('button.fila-configuracion') as HTMLButtonElement;
		const deslizadorControl = deslizador();
		const grupo = document.querySelector('fieldset')!;
		expect(linea.compareDocumentPosition(interruptor) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(interruptor.compareDocumentPosition(deslizadorControl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(deslizadorControl.compareDocumentPosition(grupo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

		interruptor.focus();
		interruptor.click();
		flushSync();
		expect(document.activeElement).toBe(interruptor);
	});

	it('apagar y encender la voz guarda y avisa el estado', () => {
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		const interruptor = document.querySelector('button.fila-configuracion') as HTMLButtonElement;
		interruptor.click();
		flushSync();

		expect(localStorage.getItem('voz-activada')).toBe('0');
		expect(interruptor.getAttribute('aria-checked')).toBe('false');
		expect(estado.avisar).toHaveBeenCalledWith(M.configuracion.audio.voz.avisoDesactivada, 'exito');
		expect(estado.speak).not.toHaveBeenCalled();
	});

	it('cambiar la velocidad guarda y dice la muestra', async () => {
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		radio('1.3').click();
		flushSync();
		await esperarMuestra();

		expect(localStorage.getItem('voz-velocidad')).toBe('1.3');
		expect(estado.speak).toHaveBeenCalledWith(expect.objectContaining({
			text: M.configuracion.audio.voz.muestra,
			rate: 1.3,
		}));
	});

	it('soltar el volumen guarda, actualiza lo que dice el lector y dice la muestra', async () => {
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		const control = deslizador();
		control.value = '40';
		control.dispatchEvent(new Event('input', { bubbles: true }));
		control.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		await esperarMuestra();

		expect(localStorage.getItem('voz-volumen')).toBe('0.4');
		expect(control.getAttribute('aria-valuetext')).toBe('40 %');
		expect(estado.speak).toHaveBeenCalledWith(expect.objectContaining({
			text: M.configuracion.audio.voz.muestra,
			volume: 0.4,
		}));
	});

	it('la muestra no suena con un lector activo', async () => {
		estado.conLector = true;
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		radio('1.6').click();
		flushSync();
		await Promise.resolve();
		await Promise.resolve();

		expect(localStorage.getItem('voz-velocidad')).toBe('1.6');
		expect(estado.speak).not.toHaveBeenCalled();
	});

	it('el rótulo y el valor visibles quedan fuera del árbol accesible', () => {
		instancia = mount(AjustesVoz, { target: document.body });
		flushSync();

		const visibles = [...(deslizador().previousElementSibling?.querySelectorAll('span') ?? [])];
		expect(visibles).toHaveLength(2);
		for (const visible of visibles) expect(visible.getAttribute('aria-hidden')).toBe('true');
		expect(visibles[0]?.textContent).toBe(M.configuracion.audio.voz.volumen);
		expect(visibles[1]?.textContent?.trim()).toBe('100 %');
	});
});
