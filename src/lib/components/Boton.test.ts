// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync, createRawSnippet } from 'svelte';
import Boton from './Boton.svelte';
import { sonar } from '$lib/sonido/reproducir';

vi.mock('$lib/sonido/reproducir', () => ({ sonar: vi.fn() }));

function snippetTexto(texto: string) {
	return createRawSnippet(() => ({ render: () => texto }));
}

describe('Boton', () => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	it('renderiza el texto del children', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Texto botón') },
		});
		flushSync();
		const boton = document.body.querySelector('button');
		expect(boton?.textContent).toBe('Texto botón');
	});

	it('click dispara onclick', () => {
		const fn = vi.fn();
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Click'), onclick: fn },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		boton.click();
		expect(fn).toHaveBeenCalledOnce();
	});

	it('deshabilitado no dispara onclick', () => {
		const fn = vi.fn();
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Off'), onclick: fn, deshabilitado: true },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		boton.click();
		expect(fn).not.toHaveBeenCalled();
	});

	it('deshabilitado sigue siendo enfocable', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Enfocar'), deshabilitado: true },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		boton.focus();
		expect(document.activeElement).toBe(boton);
	});

	it('deshabilitado expone aria-disabled="true"', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Off'), deshabilitado: true },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		expect(boton.getAttribute('aria-disabled')).toBe('true');
	});

	it('deshabilitado no llama onclick ni suena al pulsar', () => {
		const fn = vi.fn();
		vi.clearAllMocks();
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Off'), onclick: fn, deshabilitado: true },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		boton.click();
		expect(fn).not.toHaveBeenCalled();
		expect(sonar).not.toHaveBeenCalled();
	});

	it('deshabilitado type="submit" no envía el formulario', () => {
		const onSubmit = vi.fn((e: Event) => e.preventDefault());
		const form = document.createElement('form');
		document.body.appendChild(form);
		form.addEventListener('submit', onSubmit);
		instancia = mount(Boton, {
			target: form,
			props: { children: snippetTexto('Guardar'), type: 'submit', deshabilitado: true },
		});
		flushSync();
		const boton = form.querySelector('button') as HTMLButtonElement;
		boton.click();
		expect(onSubmit).not.toHaveBeenCalled();
		form.remove();
	});

	it('type="button" por defecto', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Tipo') },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		expect(boton.getAttribute('type')).toBe('button');
	});

	it('el atributo form asocia el botón con un formulario fuera de él', () => {
		const form = document.createElement('form');
		form.id = 'form-datos';
		document.body.appendChild(form);
		const onSubmit = vi.fn((e: Event) => e.preventDefault());
		form.addEventListener('submit', onSubmit);
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Guardar'), type: 'submit', form: 'form-datos' },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		expect(boton.getAttribute('form')).toBe('form-datos');
		expect(boton.form).toBe(form);
		boton.click();
		expect(onSubmit).toHaveBeenCalledOnce();
		form.remove();
	});

	it('con avance muestra flecha derecha envuelta en span', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Continuar'), avance: true },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		const span = boton.querySelector('span');
		expect(span).not.toBeNull();
		expect(span?.classList.contains('inline-flex')).toBe(true);
		expect(span?.classList.contains('items-center')).toBe(true);
		expect(span?.classList.contains('justify-center')).toBe(true);
		expect(span?.classList.contains('gap-2')).toBe(true);
		expect(span?.textContent).toContain('Continuar');
		const svg = boton.querySelector('svg');
		expect(svg).not.toBeNull();
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
	});

	it('sin avance no muestra flecha ni span wrapper', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Guardar') },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		const span = boton.querySelector('span.inline-flex');
		expect(span).toBeNull();
		const svg = boton.querySelector('svg');
		expect(svg).toBeNull();
	});

	it('click dispara sonar("seleccion") por defecto', () => {
		const fn = vi.fn();
		vi.clearAllMocks();
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Click'), onclick: fn },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		boton.click();
		expect(sonar).toHaveBeenCalledWith('seleccion');
		expect(fn).toHaveBeenCalledOnce();
	});

	it('con silencioso no llama sonar("seleccion")', () => {
		const fn = vi.fn();
		vi.clearAllMocks();
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Click'), onclick: fn, silencioso: true },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		boton.click();
		expect(sonar).not.toHaveBeenCalled();
		expect(fn).toHaveBeenCalledOnce();
	});

	it('el secundario usa surface-raised al pasar el puntero', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Atras'), variante: 'secundario' },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		expect(boton.className).toContain('hover:bg-surface-raised');
		expect(boton.className).not.toContain('hover:bg-border');
	});

	it.each([
		'Cómo hacer Remo invertido en suspensión',
		'Bajar a Flexión inclinada en superficie firme',
	])('reparte parejas el texto de dos líneas "%s" con text-balance', (texto) => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto(texto), variante: 'secundario' },
		});
		flushSync();
		const boton = document.body.querySelector('button');
		expect(boton?.classList.contains('text-balance')).toBe(true);
		expect(boton?.textContent).toBe(texto);
	});

	it('peligro pone el texto y el borde en error solo en el secundario', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Borrar'), variante: 'secundario', peligro: true },
		});
		flushSync();
		const secundario = document.body.querySelector('button') as HTMLButtonElement;
		expect(secundario.classList.contains('text-error')).toBe(true);
		expect(secundario.classList.contains('border-error')).toBe(true);
		expect(secundario.classList.contains('text-text-primary')).toBe(false);
		expect(secundario.classList.contains('border-border-strong')).toBe(false);
		unmount(instancia);

		document.body.innerHTML = '';
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Borrar'), variante: 'primario', peligro: true },
		});
		flushSync();
		const primario = document.body.querySelector('button') as HTMLButtonElement;
		expect(primario.classList.contains('text-sobre-accion')).toBe(true);
		expect(primario.classList.contains('border-accion-borde')).toBe(true);
		expect(primario.classList.contains('text-error')).toBe(false);
	});

	it('sin peligro el secundario conserva el texto y el borde comunes', () => {
		instancia = mount(Boton, {
			target: document.body,
			props: { children: snippetTexto('Conservar'), variante: 'secundario' },
		});
		flushSync();
		const boton = document.body.querySelector('button') as HTMLButtonElement;
		expect(boton.classList.contains('text-text-primary')).toBe(true);
		expect(boton.classList.contains('border-border-strong')).toBe(true);
		expect(boton.classList.contains('text-error')).toBe(false);
		expect(boton.classList.contains('border-error')).toBe(false);
	});
});