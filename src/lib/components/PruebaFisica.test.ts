// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PruebaFisica from './PruebaFisica.svelte';
import { popularCatalogo } from '$lib/catalogo/cargar';
import { establecerCatalogo } from '$lib/catalogo/estado';
import catalogoRaw from '../../../static/data/catalogo.json' with { type: 'json' };
import { M } from '$lib/mensajes/ui';

const estado = vi.hoisted(() => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: vi.fn(),
	sonar: vi.fn(),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: (...args: unknown[]) => estado.anunciarPolite(...args),
	anunciarAssertive: (...args: unknown[]) => estado.anunciarAssertive(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonar(...args),
}));

const propsBase = {
	idFigura: 'ej-004-push-h-flexion-estandar',
	idCampo: 'reps-input',
	idEtiqueta: 'etiqueta-reps',
	idError: 'error-reps',
	pregunta: M.onboarding.evaluacion.comun.preguntaRepeticiones,
	mensajeInvalido: M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones,
	textoNoPuedo: M.onboarding.evaluacion.comun.noPuedoNinguna,
	anuncioNoPuedo: M.configuracion.evaluacion.anotadoNinguna,
	idBotonEnfoque: 'guardar-prueba',
	alAnotarCero: () => {},
};

describe('PruebaFisica', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
		estado.anunciarPolite.mockReset();
		estado.anunciarAssertive.mockReset();
		popularCatalogo(catalogoRaw);
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		establecerCatalogo([]);
	});

	it('con repeticiones no hay medición y con segundos sí', () => {
		instancia = mount(PruebaFisica, {
			target: document.body,
			props: { ...propsBase, valor: '12' },
		});
		flushSync();

		expect(document.body.textContent).not.toContain(M.onboarding.evaluacion.core.medicion);
		expect(document.body.querySelector('ol')?.querySelectorAll('li').length).toBeGreaterThan(0);
		unmount(instancia);

		document.body.innerHTML = '';
		instancia = mount(PruebaFisica, {
			target: document.body,
			props: {
				...propsBase,
				idFigura: 'ej-070-core-plancha',
				idCampo: 'segundos-input',
				idEtiqueta: 'etiqueta-segundos',
				idError: 'error-segundos',
				pregunta: M.onboarding.evaluacion.core.preguntaSegundos,
				mensajeInvalido: M.onboarding.evaluacion.core.mensajeInvalidoSegundos,
				textoNoPuedo: M.onboarding.evaluacion.core.noPuedoSostenerla,
				segundos: true,
				valor: '45',
			},
		});
		flushSync();

		expect(document.body.textContent).toContain(M.onboarding.evaluacion.core.medicion);
		expect((document.getElementById('segundos-input') as HTMLInputElement).value).toBe('45');
	});

	it('«No puedo» deja el campo en 0, avisa y enfoca el botón destino', () => {
		const guardar = document.createElement('button');
		guardar.id = 'guardar-prueba';
		document.body.append(guardar);
		const alAnotarCero = vi.fn();
		instancia = mount(PruebaFisica, {
			target: document.body,
			props: { ...propsBase, valor: '12', alAnotarCero },
		});
		flushSync();

		const boton = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent?.trim() === M.onboarding.evaluacion.comun.noPuedoNinguna,
		) as HTMLButtonElement;
		boton.click();
		flushSync();

		expect((document.getElementById('reps-input') as HTMLInputElement).value).toBe('0');
		expect(alAnotarCero).toHaveBeenCalledOnce();
		expect(estado.anunciarPolite).toHaveBeenCalledWith(M.configuracion.evaluacion.anotadoNinguna);
		expect(document.activeElement).toBe(guardar);
	});

	it('el error queda unido al campo', () => {
		const alAnotarCero = vi.fn();
		instancia = mount(PruebaFisica, {
			target: document.body,
			props: { ...propsBase, valor: 'abc', alAnotarCero },
		});
		flushSync();

		const componente = instancia as unknown as { validar: () => boolean; numero: () => number };
		expect(componente.validar()).toBe(false);
		flushSync();

		const input = document.getElementById('reps-input');
		expect(input?.getAttribute('aria-invalid')).toBe('true');
		expect(input?.getAttribute('aria-describedby')).toBe('error-reps');
		expect(document.getElementById('error-reps')?.textContent).toBe(
			M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones,
		);
		expect(estado.anunciarAssertive).toHaveBeenCalledWith(
			M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones,
		);
		expect(document.activeElement).toBe(input);
	});
});
