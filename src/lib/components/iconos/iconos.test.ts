// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import Cronometro from './Cronometro.svelte';
import FlechaDerecha from './FlechaDerecha.svelte';
import Equis from './Equis.svelte';
import Bandera from './Bandera.svelte';
import BarraDominadas from './BarraDominadas.svelte';
import Casa from './Casa.svelte';
import GraficoBarras from './GraficoBarras.svelte';
import Alerta from './Alerta.svelte';
import Persona from './Persona.svelte';
import TramoGuia from './TramoGuia.svelte';
import Casilla from './Casilla.svelte';

describe.each([
	['Cronometro', Cronometro],
	['FlechaDerecha', FlechaDerecha],
	['Equis', Equis],
	['Bandera', Bandera],
	['BarraDominadas', BarraDominadas],
	['TramoGuia', TramoGuia],
])('icono %s', (_nombre, Componente) => {
	let instancia: ReturnType<typeof mount>;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) {
			unmount(instancia);
		}
	});

	it('renderiza svg con aria-hidden', () => {
		instancia = mount(Componente, { target: document.body });
		flushSync();
		const svg = document.body.querySelector('svg');
		expect(svg).not.toBeNull();
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
	});

	it('aplica tamano y clase personalizados', () => {
		instancia = mount(Componente, {
			target: document.body,
			props: { tamano: '2em', clase: 'mi-clase' },
		});
		flushSync();
		const svg = document.body.querySelector('svg')!;
		expect(svg.getAttribute('width')).toBe('2em');
		expect(svg.getAttribute('height')).toBe('2em');
		expect(svg.classList.contains('mi-clase')).toBe(true);
	});
});

// La pestaña activa se dibuja maciza: el layout pasa relleno según la
// ruta. Estos casos fijan que el dibujo con relleno es el "fill" del
// apendice y no el "bold".
const casosRelleno: Array<[string, typeof Casa, string, string]> = [
	[
		'Casa',
		Casa,
		'M222.14,105.85l-80-80a20,20,0,0,0-28.28,0l-80,80A19.86,19.86,0,0,0,28,120v96a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V164h24v52a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V120A19.86,19.86,0,0,0,222.14,105.85ZM204,204H164V152a12,12,0,0,0-12-12H104a12,12,0,0,0-12,12v52H52V121.65l76-76,76,76Z',
		'M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z',
	],
	[
		'GraficoBarras',
		GraficoBarras,
		'M224,196h-4V40a12,12,0,0,0-12-12H152a12,12,0,0,0-12,12V76H96A12,12,0,0,0,84,88v36H48a12,12,0,0,0-12,12v60H32a12,12,0,0,0,0,24H224a12,12,0,0,0,0-24ZM164,52h32V196H164Zm-56,48h32v96H108ZM60,148H84v48H60Z',
		'M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1,0-16h8V136a8,8,0,0,1,8-8H72a8,8,0,0,1,8,8v64H96V88a8,8,0,0,1,8-8h32a8,8,0,0,1,8,8V200h16V40a8,8,0,0,1,8-8h40a8,8,0,0,1,8,8V200h8A8,8,0,0,1,232,208Z',
	],
];

describe.each(casosRelleno)('icono con relleno %s', (_nombre, Componente, dibujoBold, dibujoFill) => {
	function dibujo(relleno: boolean): string | null {
		document.body.innerHTML = '';
		const instancia = mount(Componente, { target: document.body, props: { relleno } });
		flushSync();
		// La mancha va antes del contenido; el trazo que fija el peso
		// es el último path del svg.
		const d = [...document.body.querySelectorAll('svg path')].at(-1)?.getAttribute('d') ?? null;
		unmount(instancia);
		document.body.innerHTML = '';
		return d;
	}

	it('dibuja un path distinto con relleno que sin el, y cada uno es el del apendice', () => {
		const sinRelleno = dibujo(false);
		const conRelleno = dibujo(true);
		expect(sinRelleno).toBe(dibujoBold);
		expect(conRelleno).toBe(dibujoFill);
		expect(conRelleno).not.toBe(sinRelleno);
	});
});

const MANCHA_ALERTA = 'M215.46,216H40.54C27.92,216,20,202.79,26.13,192.09L113.59,40.22c6.3-11,22.52-11,28.82,0l87.46,151.87C236,202.79,228.08,216,215.46,216Z';
const MANCHA_CASA = 'M216,120v96H152V152H104v64H40V120a8,8,0,0,1,2.34-5.66l80-80a8,8,0,0,1,11.32,0l80,80A8,8,0,0,1,216,120Z';
const TRAZO_PERSONA = 'M128,84A36,36,0,1,0,92,48';
const PERSONA_LLENA = 'M96,48a32,32,0,1,1,32,32A32,32,0,0,1,96,48Z';

describe('iconos en dos capas', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	it('sin relleno pinta la mancha antes del trazo y el lector no la oye', () => {
		instancia = mount(Alerta, { target: document.body });
		flushSync();

		const svg = document.body.querySelector('svg');
		const paths = [...document.body.querySelectorAll('svg path')];
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(paths.length).toBe(2);
		expect(paths[0].getAttribute('d')).toBe(MANCHA_ALERTA);
		expect(paths[0].getAttribute('fill')).toBe('var(--color-icono-fondo)');
		expect(paths[1].getAttribute('d')).not.toBe(MANCHA_ALERTA);
	});

	it('con relleno, propio de la pestaña activa, no hay mancha', () => {
		instancia = mount(Casa, { target: document.body, props: { relleno: true } });
		flushSync();

		const paths = [...document.body.querySelectorAll('svg path')];
		expect(paths.length).toBe(1);
		expect(paths[0].getAttribute('d')).not.toBe(MANCHA_CASA);
		expect(paths[0].getAttribute('fill')).not.toBe('var(--color-icono-fondo)');
	});
});

describe('icono de la pestaña Ejercicios', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('Persona dibuja la persona en movimiento en los dos pesos', () => {
		instancia = mount(Persona, { target: document.body });
		flushSync();
		const paths = [...document.body.querySelectorAll('svg path')];
		expect(paths).toHaveLength(2);
		expect(paths.at(-1)?.getAttribute('d')).toContain(TRAZO_PERSONA);

		unmount(instancia);
		document.body.innerHTML = '';
		instancia = mount(Persona, { target: document.body, props: { relleno: true } });
		flushSync();
		const llenos = [...document.body.querySelectorAll('svg path')];
		expect(llenos).toHaveLength(1);
		expect(llenos[0].getAttribute('d')).toContain(PERSONA_LLENA);
	});
});

describe('tramo de la guía', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('dibuja tres píldoras anchas, centradas y con la misma separación', () => {
		instancia = mount(TramoGuia, { target: document.body });
		flushSync();

		const svg = document.body.querySelector('svg');
		expect(svg?.getAttribute('fill')).toBe('currentColor');
		const pildoras = [...document.body.querySelectorAll('svg rect')];
		expect(pildoras).toHaveLength(3);
		expect(pildoras.map((p) => p.getAttribute('height'))).toEqual(['26', '26', '26']);
		expect(pildoras.map((p) => p.getAttribute('y'))).toEqual(['115', '115', '115']);
		expect(pildoras.every((p) => p.getAttribute('rx') === '13')).toBe(true);
		expect(pildoras.every((p) => p.getAttribute('fill') === 'var(--color-logro)')).toBe(true);
		expect(pildoras.every((p) => Number(p.getAttribute('width')) > Number(p.getAttribute('height')))).toBe(true);
		const izquierdas = pildoras.map((p) => Number(p.getAttribute('x')) - 7);
		const anchos = pildoras.map((p) => Number(p.getAttribute('width')) + 14);
		expect(anchos).toEqual([72, 72, 72]);
		const huecos = izquierdas.slice(1).map((x, i) => x - (izquierdas[i] + anchos[i]));
		expect(huecos).toEqual([20, 20]);
		expect(izquierdas[0] + anchos[0] + huecos[0] + anchos[1] + huecos[1] + anchos[2]).toBe(256);
	});
});

describe('íconos de la ficha de datos', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('Bandera usa el trazo bold conservando su mancha', () => {
		instancia = mount(Bandera, { target: document.body });
		flushSync();
		const paths = [...document.body.querySelectorAll('svg path')];
		expect(paths[0].getAttribute('d')).toBe(
			'M224,56V176c-64,55.43-112-55.43-176,0V56C112,.57,160,111.43,224,56Z'
		);
		expect(paths[1].getAttribute('d')).toBe(
			'M40.14,46.88A12,12,0,0,0,36,56V224a12,12,0,0,0,24,0V181.72c22.84-17.12,42.1-9.12,70.68,5,16.23,8,34.74,17.2,54.8,17.2,14.72,0,30.28-4.94,46.38-18.88A12,12,0,0,0,236,176V56a12,12,0,0,0-19.86-9.07c-24.71,21.41-44.53,13.31-74.82-1.68C113.19,31.27,78.17,13.94,40.14,46.88ZM212,170.26c-22.84,17.13-42.1,9.11-70.68-5C118.16,153.76,90.33,140,60,153.87V61.69c22.84-17.12,42.1-9.12,70.68,5,16.23,8,34.74,17.2,54.8,17.2A63,63,0,0,0,212,78.08Z'
		);
	});

	it('BarraDominadas dibuja dos postes y una barra con el mismo grosor de trazo', () => {
		instancia = mount(BarraDominadas, { target: document.body });
		flushSync();
		const paths = [...document.body.querySelectorAll('svg path')];
		expect(paths[0].getAttribute('d')).toBe('M40,80H216V208H40Z');
		expect(paths[1].getAttribute('d')).toBe(
			'M40,36A12,12,0,0,1,52,48V68H204V48a12,12,0,0,1,24,0V208a12,12,0,0,1-24,0V92H52V208a12,12,0,0,1-24,0V48A12,12,0,0,1,40,36Z'
		);
	});
});

describe('ancho del dibujo del ícono', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('el svg lleva shrink-0 con clase recibida y sin ella', () => {
		instancia = mount(Equis, { target: document.body });
		flushSync();
		const sinClase = document.body.querySelector('svg');
		expect(sinClase?.classList.contains('shrink-0')).toBe(true);
		unmount(instancia);

		document.body.innerHTML = '';
		instancia = mount(Equis, { target: document.body, props: { clase: 'mi-clase' } });
		flushSync();
		const conClase = document.body.querySelector('svg');
		expect(conClase?.classList.contains('shrink-0')).toBe(true);
		expect(conClase?.classList.contains('mi-clase')).toBe(true);
	});
});

describe('casilla de las opciones combinables', () => {
	let instancia: ReturnType<typeof mount>;

	afterEach(() => {
		if (instancia) unmount(instancia);
		document.body.innerHTML = '';
	});

	it('sin marcar dibuja solo el contorno en border-strong y sin tilde', () => {
		instancia = mount(Casilla, { target: document.body });
		flushSync();
		const svg = document.body.querySelector('svg');
		const rect = svg?.querySelector('rect');
		expect(svg?.getAttribute('aria-hidden')).toBe('true');
		expect(svg?.getAttribute('width')).toBe('1.25em');
		expect(rect?.getAttribute('fill')).toBe('none');
		expect(rect?.getAttribute('stroke')).toBe('var(--color-border-strong)');
		expect(Number(rect?.getAttribute('rx'))).toBeLessThan(Number(rect?.getAttribute('width')) / 4);
		expect(svg?.querySelector('path')).toBeNull();
	});

	it('marcada rellena en acento y pone el tilde en el color de la superficie', () => {
		instancia = mount(Casilla, { target: document.body, props: { marcada: true } });
		flushSync();
		const rect = document.body.querySelector('svg rect');
		const tilde = document.body.querySelector('svg path');
		expect(rect?.getAttribute('fill')).toBe('var(--color-acento)');
		expect(tilde?.getAttribute('fill')).toBe('var(--color-surface)');
		expect(tilde?.getAttribute('d')).toContain('176.49,95.51');
	});
});
