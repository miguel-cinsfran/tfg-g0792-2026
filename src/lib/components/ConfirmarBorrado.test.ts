// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import ConfirmarBorrado from './ConfirmarBorrado.svelte';

const estado = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	sonarMock: vi.fn(),
	anunciarAssertiveMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: (...args: unknown[]) => estado.sonarMock(...args),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: vi.fn(),
	anunciarAssertive: (...args: unknown[]) => estado.anunciarAssertiveMock(...args),
}));

describe('ConfirmarBorrado', () => {
	let instancia: ReturnType<typeof mount> | undefined;
	const propsBase = {
		titulo: 'Borrar todo',
		explicacion: 'Se borran tus datos',
		textoConservar: 'Conservar mis datos',
		textoBorrar: 'Borrar todo',
		volverA: '/config/borrar' as const,
		conservarA: '/config' as const,
		borrar: vi.fn(async () => {}),
		aviso: vi.fn(),
	};

	beforeEach(() => {
		document.body.innerHTML = '';
		estado.gotoMock.mockReset();
		estado.sonarMock.mockReset();
		propsBase.borrar.mockReset();
		propsBase.aviso.mockReset();
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
		instancia = undefined;
	});

	it('conservar va primero y es primario; borrar va después en rojo', () => {
		instancia = mount(ConfirmarBorrado, { target: document.body, props: propsBase });
		flushSync();
		const botones = [...document.body.querySelectorAll('button')];
		const conservar = botones.find((b) => b.textContent === 'Conservar mis datos') as HTMLButtonElement;
		const borrar = botones.find((b) => b.textContent === 'Borrar todo') as HTMLButtonElement;
		expect(botones.indexOf(conservar)).toBeLessThan(botones.indexOf(borrar));
		expect(conservar.classList.contains('bg-accion')).toBe(true);
		expect(borrar.classList.contains('bg-accion')).toBe(false);
		expect(borrar.classList.contains('text-error')).toBe(true);
		expect(borrar.classList.contains('border-error')).toBe(true);
	});

	it('conservar vuelve sin llamar a borrar', () => {
		instancia = mount(ConfirmarBorrado, { target: document.body, props: propsBase });
		flushSync();
		const conservar = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent === 'Conservar mis datos',
		) as HTMLButtonElement;
		conservar.click();
		expect(estado.gotoMock).toHaveBeenCalledWith('/config');
		expect(propsBase.borrar).not.toHaveBeenCalled();
	});

	it('borrar ejecuta el borrado, avisa y vuelve al inicio', async () => {
		propsBase.borrar.mockImplementation(async () => {});
		instancia = mount(ConfirmarBorrado, { target: document.body, props: propsBase });
		flushSync();
		const borrar = [...document.body.querySelectorAll('button')].find(
			(b) => b.textContent === 'Borrar todo',
		) as HTMLButtonElement;
		borrar.click();
		await Promise.resolve();
		await Promise.resolve();
		expect(propsBase.borrar).toHaveBeenCalledOnce();
		expect(propsBase.aviso).toHaveBeenCalledOnce();
		expect(estado.gotoMock).toHaveBeenCalledWith('/onboarding');
	});
});
