// @vitest-environment jsdom
//
// La voz propia solo habla en la sesión automática y sin lector. Ante un
// fallo del motor calla, pero no lanza ni detiene el reloj de la sesión.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { abrirVoz, callarVoz, cerrarVoz, decirConVoz } from './voz-propia';

const estado = vi.hoisted(() => ({
	conLector: false,
	idiomas: ['es-ES'] as string[],
	fallaIdiomas: false,
	consultasIdioma: 0,
	speak: vi.fn(),
	stop: vi.fn(),
	activo: (() => Promise.resolve({ activo: false })) as () => Promise<{ activo: boolean }>,
}));

vi.mock('@capacitor/core', () => ({
	registerPlugin: () => ({ activo: () => estado.activo() }),
}));

vi.mock('@capacitor-community/text-to-speech', () => ({
	TextToSpeech: {
		speak: (opciones: unknown) => estado.speak(opciones),
		stop: () => estado.stop(),
		getSupportedLanguages: () => {
			estado.consultasIdioma += 1;
			return estado.fallaIdiomas
				? Promise.reject(new Error('motor no disponible'))
				: Promise.resolve({ languages: estado.idiomas });
		},
	},
	QueueStrategy: { Flush: 0, Add: 1 },
}));

beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('modo-sesion', 'automatico');
	estado.conLector = false;
	estado.idiomas = ['es-ES'];
	estado.fallaIdiomas = false;
	estado.consultasIdioma = 0;
	estado.speak.mockReset();
	estado.stop.mockReset();
	estado.speak.mockResolvedValue(undefined);
	estado.stop.mockResolvedValue(undefined);
	estado.activo = () => Promise.resolve({ activo: estado.conLector });
	cerrarVoz();
});

afterEach(() => {
	cerrarVoz();
});

describe('voz propia de la sesión', () => {
	it('habla sin lector en automático y encola lo que pide espera', async () => {
		abrirVoz();

		await decirConVoz('1', false);
		await decirConVoz('Faltan 10 segundos', true);

		expect(estado.speak).toHaveBeenCalledWith({
			text: '1',
			lang: 'es-ES',
			rate: 1,
			volume: 1,
			queueStrategy: 0,
		});
		expect(estado.speak).toHaveBeenCalledWith({
			text: 'Faltan 10 segundos',
			lang: 'es-ES',
			rate: 1,
			volume: 1,
			queueStrategy: 1,
		});
	});

	it('calla con lector activo', async () => {
		estado.conLector = true;
		abrirVoz();

		await decirConVoz('1', false);

		expect(estado.speak).not.toHaveBeenCalled();
	});

	it('calla en modo manual y cuando la voz está apagada', async () => {
		localStorage.setItem('modo-sesion', 'manual');
		abrirVoz();
		await decirConVoz('1', false);

		localStorage.setItem('modo-sesion', 'automatico');
		localStorage.setItem('voz-activada', '0');
		await decirConVoz('2', false);

		expect(estado.speak).not.toHaveBeenCalled();
	});

	it('calla mientras la sesión está cerrada', async () => {
		await decirConVoz('1', false);

		cerrarVoz();
		await decirConVoz('2', false);

		expect(estado.speak).not.toHaveBeenCalled();
		expect(estado.stop).toHaveBeenCalled();
	});

	it('una frase que corta descarta la anterior que aún esperaba la consulta', async () => {
		const respuestas: ((valor: { activo: boolean }) => void)[] = [];
		estado.activo = () => new Promise((resuelve) => { respuestas.push(resuelve); });
		abrirVoz();

		const primera = decirConVoz('Uno', false);
		const segunda = decirConVoz('Dos', false);
		for (const responder of respuestas) responder({ activo: false });
		await Promise.all([primera, segunda]);

		expect(estado.speak).toHaveBeenCalledTimes(1);
		expect(estado.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'Dos' }));
	});

	it('una frase que vuelve de la consulta después de callar no se dice', async () => {
		let responder: (valor: { activo: boolean }) => void = () => {};
		estado.activo = () => new Promise((resuelve) => { responder = resuelve; });
		abrirVoz();

		const frase = decirConVoz('Uno', false);
		callarVoz();
		responder({ activo: false });
		await frase;

		expect(estado.speak).not.toHaveBeenCalled();
		expect(estado.stop).toHaveBeenCalled();
	});

	it('un fallo del motor no lanza y la sesión sigue', async () => {
		estado.fallaIdiomas = true;
		estado.speak.mockRejectedValue(new Error('fallo del motor'));
		abrirVoz();

		await expect(decirConVoz('1', false)).resolves.toBeUndefined();
		expect(estado.speak).not.toHaveBeenCalled();
	});

	it('dos frases seguidas consultan el idioma una sola vez', async () => {
		abrirVoz();

		await decirConVoz('1', true);
		await decirConVoz('2', true);

		expect(estado.consultasIdioma).toBe(1);
		expect(estado.speak).toHaveBeenCalledTimes(2);
	});

	it('el idioma se busca al abrir y se vuelve a buscar tras un nulo', async () => {
		estado.idiomas = [];
		abrirVoz();
		await Promise.resolve();
		expect(estado.consultasIdioma).toBe(1);

		await decirConVoz('1', true);
		expect(estado.consultasIdioma).toBe(1);
		expect(estado.speak).not.toHaveBeenCalled();

		estado.idiomas = ['es-MX'];
		await decirConVoz('2', true);

		expect(estado.consultasIdioma).toBe(2);
		expect(estado.speak).toHaveBeenCalledWith(expect.objectContaining({ text: '2', lang: 'es-MX' }));
	});
});
