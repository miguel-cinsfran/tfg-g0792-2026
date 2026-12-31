import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Verificación matemática WCAG 2.2 de los tokens de color de app.css.
// El claro vive en el @theme; el oscuro y el contraste redefinen los
// MISMOS tokens bajo :root[data-tema]. Si un cambio de paleta rompe
// un par, este test falla ANTES de que llegue a una pantalla.

const css = readFileSync(new URL('../../app.css', import.meta.url), 'utf-8');

type Tema = 'claro' | 'oscuro' | 'contraste';

function bloqueDe(tema: Tema): string {
	if (tema === 'claro') {
		const m = css.match(/@theme\s*\{([\s\S]*?)\}/);
		if (!m) throw new Error('bloque @theme no encontrado en app.css');
		return m[1];
	}
	const m = css.match(new RegExp(`:root\\[data-tema="${tema}"\\]\\s*\\{([\\s\\S]*?)\\}`));
	if (!m) throw new Error(`bloque :root[data-tema="${tema}"] no encontrado en app.css`);
	return m[1];
}

const BLOQUES: Record<Tema, string> = {
	claro: bloqueDe('claro'),
	oscuro: bloqueDe('oscuro'),
	contraste: bloqueDe('contraste'),
};

function token(tema: Tema, nombre: string): string {
	const m = BLOQUES[tema].match(new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6}|transparent)`));
	if (!m) throw new Error(`token --color-${nombre} no encontrado en el tema ${tema} de app.css`);
	return m[1];
}

function luminancia(hex: string): number {
	const canal = (c: number): number => {
		const s = c / 255;
		return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

function contraste(a: string, b: string): number {
	const la = luminancia(a);
	const lb = luminancia(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const superficies = ['surface', 'surface-alt', 'surface-raised'] as const;
// Texto (1.4.3) en cada tema: mínimo 4.5:1 sobre cada superficie
const textos = ['text-primary', 'text-secondary', 'acento', 'error', 'success'];
// Sobre la tarima solo se usan estos tres: error y success nunca aparecen ahí.
const enTarima = ['text-primary', 'text-secondary', 'acento'] as const;

const TEMAS: Tema[] = ['claro', 'oscuro', 'contraste'];

describe('borde de bloque por tema', () => {
	it('claro y oscuro lo dejan invisible, contraste lo pinta blanco', () => {
		expect(token('claro', 'borde-bloque')).toBe('transparent');
		expect(token('oscuro', 'borde-bloque')).toBe('transparent');
		expect(token('contraste', 'borde-bloque').toLowerCase()).toBe('#ffffff');
	});
});

describe('naranja y warning ya no existen', () => {
	it('ningún tema define esos tokens', () => {
		expect(css).not.toMatch(/--color-(naranja|warning)\s*:/);
		expect(textos).not.toContain('naranja');
		expect(textos).not.toContain('warning');
	});
});

for (const tema of TEMAS) {
	describe(`contraste WCAG 2.2 AA del tema ${tema}`, () => {
		for (const fg of textos) {
			for (const bg of superficies) {
				it(`${fg} sobre ${bg} >= 4.5:1`, () => {
					expect(contraste(token(tema, fg), token(tema, bg))).toBeGreaterThanOrEqual(4.5);
				});
			}
		}

		// Botón primario: texto oscuro (sobre-accion) sobre acción y su hover
		it('sobre-accion sobre accion >= 4.5:1 (texto de boton primario)', () => {
			expect(contraste(token(tema, 'sobre-accion'), token(tema, 'accion'))).toBeGreaterThanOrEqual(4.5);
		});
		it('sobre-accion sobre accion-hover >= 4.5:1', () => {
			expect(contraste(token(tema, 'sobre-accion'), token(tema, 'accion-hover'))).toBeGreaterThanOrEqual(4.5);
		});

		// No-texto (1.4.11): mínimo 3:1 para límites de componentes
		// interactivos (border-strong) y para el anillo de foco (acento)
		for (const bg of superficies) {
			it(`border-strong sobre ${bg} >= 3:1 (limite interactivo)`, () => {
				expect(contraste(token(tema, 'border-strong'), token(tema, bg))).toBeGreaterThanOrEqual(3);
			});
			it(`acento sobre ${bg} >= 3:1 (anillo de foco)`, () => {
				expect(contraste(token(tema, 'acento'), token(tema, bg))).toBeGreaterThanOrEqual(3);
			});
			it(`accion-borde sobre ${bg} >= 3:1 (delimita el boton primario)`, () => {
				expect(contraste(token(tema, 'accion-borde'), token(tema, bg))).toBeGreaterThanOrEqual(3);
			});
			it(`accion sobre ${bg} >= 3:1 (relleno del boton primario)`, () => {
				expect(contraste(token(tema, 'accion'), token(tema, bg))).toBeGreaterThanOrEqual(3);
			});
		}
	});
}

for (const tema of TEMAS) {
	describe(`la tarima del tema ${tema}`, () => {
		for (const fg of enTarima) {
			it(`${fg} sobre tarima >= 4.5:1`, () => {
				expect(contraste(token(tema, fg), token(tema, 'tarima'))).toBeGreaterThanOrEqual(4.5);
			});
		}
		it('border-strong sobre tarima >= 3:1', () => {
			expect(contraste(token(tema, 'border-strong'), token(tema, 'tarima'))).toBeGreaterThanOrEqual(3);
		});
		it('logro-borde se despega de las superficies y de la tarima', () => {
			for (const fondo of [...superficies, 'tarima']) {
				expect(contraste(token(tema, 'logro-borde'), token(tema, fondo)), fondo)
					.toBeGreaterThanOrEqual(3);
			}
		});
		it('text-primary y kin-short se despegan de la cara de arriba de la tarima', () => {
			expect(contraste(token(tema, 'text-primary'), token(tema, 'tarima-piso')))
				.toBeGreaterThanOrEqual(3);
			expect(contraste(token(tema, 'kin-short'), token(tema, 'tarima-piso')))
				.toBeGreaterThanOrEqual(3);
		});
	});
}

// Alto contraste para baja visión severa: todo texto a 7:1 o más.
describe('contraste AAA del tema contraste (7:1)', () => {
	for (const fg of textos) {
		for (const bg of superficies) {
			it(`${fg} sobre ${bg} >= 7:1`, () => {
				expect(contraste(token('contraste', fg), token('contraste', bg))).toBeGreaterThanOrEqual(7);
			});
		}
	}

	it('sobre-accion sobre accion >= 7:1 (texto de boton primario)', () => {
		expect(contraste(token('contraste', 'sobre-accion'), token('contraste', 'accion'))).toBeGreaterThanOrEqual(7);
	});
	it('sobre-accion sobre accion-hover >= 7:1', () => {
		expect(contraste(token('contraste', 'sobre-accion'), token('contraste', 'accion-hover'))).toBeGreaterThanOrEqual(7);
	});
});

describe('mancha de los iconos en dos capas', () => {
	it('el trazo sigue legible sobre la mancha en claro y en oscuro', () => {
		expect(contraste(token('claro', 'text-primary'), token('claro', 'icono-fondo'))).toBeGreaterThanOrEqual(4.5);
		expect(contraste(token('claro', 'text-secondary'), token('claro', 'icono-fondo'))).toBeGreaterThanOrEqual(3);
		expect(contraste(token('oscuro', 'text-primary'), token('oscuro', 'icono-fondo'))).toBeGreaterThanOrEqual(4.5);
		expect(contraste(token('oscuro', 'text-secondary'), token('oscuro', 'icono-fondo'))).toBeGreaterThanOrEqual(3);
	});

	it('el color nuevo es el acordado y alto contraste lo apaga', () => {
		expect(token('claro', 'icono-fondo')).toBe('#e9e1d3');
		expect(token('oscuro', 'icono-fondo')).toBe('#57504a');
		expect(token('contraste', 'icono-fondo')).toBe('transparent');
	});

	it('dentro del boton primario la mancha no se ve', () => {
		expect(css).toMatch(/button\.bg-accion\s*\{[^}]*--color-icono-fondo:\s*transparent/);
	});
});

describe('anteojos del personaje', () => {
	it('el lente es ámbar en claro y oscuro en oscuro y contraste', () => {
		expect(token('claro', 'lente')).toBe('#ef8e2c');
		expect(token('oscuro', 'lente')).toBe('#141414');
		expect(token('contraste', 'lente')).toBe('#000000');
	});

	it('el lente se despega de la cabeza en los tres temas', () => {
		expect(contraste(token('claro', 'lente'), token('claro', 'text-primary'))).toBeGreaterThanOrEqual(3);
		expect(contraste(token('oscuro', 'lente'), token('oscuro', 'text-primary')))
			.toBeGreaterThanOrEqual(3);
		expect(contraste(token('contraste', 'lente'), token('contraste', 'text-primary')))
			.toBeGreaterThanOrEqual(3);
	});
});

describe('tilde sobre el logro en los tres temas', () => {
	for (const tema of TEMAS) {
		it(`sobre-logro sobre logro >= 4.5:1 en ${tema}`, () => {
			expect(token(tema, 'sobre-logro')).toBe('#141414');
			expect(contraste(token(tema, 'sobre-logro'), token(tema, 'logro')))
				.toBeGreaterThanOrEqual(4.5);
		});
	}
});

describe('bastón, hoja, puntos y dedo de Kin', () => {
	for (const tema of TEMAS) {
		it(`el bastón es blanco y se despega de la tarima en ${tema}`, () => {
			expect(token(tema, 'baston')).toBe('#ffffff');
			expect(Math.max(
				contraste(token(tema, 'baston'), token(tema, 'tarima')),
				contraste(token(tema, 'border-strong'), token(tema, 'tarima')),
			)).toBeGreaterThanOrEqual(3);
			expect(contraste(token(tema, 'text-primary'), token(tema, 'surface-alt')))
				.toBeGreaterThanOrEqual(3);
		});
	}
});

describe('la ropa de Kin', () => {
	for (const tema of TEMAS) {
		for (const prenda of ['kin-ropa', 'kin-short']) {
			it(`${prenda} se despega de la tarima y de las superficies en ${tema}`, () => {
				for (const fondo of ['tarima', ...superficies]) {
					expect(contraste(token(tema, prenda), token(tema, fondo)), `${fondo}`)
						.toBeGreaterThanOrEqual(3);
				}
			});
		}
	}

	for (const tema of TEMAS) {
		it(`en la tarima activa se leen el texto y la ropa de Kin en ${tema}`, () => {
			for (const fondo of ['tarima-activa', 'tarima-activa-piso']) {
				expect(contraste(token(tema, 'text-primary'), token(tema, fondo)), fondo).toBeGreaterThanOrEqual(4.5);
				for (const prenda of ['kin-ropa', 'kin-short']) {
					expect(contraste(token(tema, prenda), token(tema, fondo)), `${prenda} en ${fondo}`)
						.toBeGreaterThanOrEqual(fondo === 'tarima-activa' ? 3 : 2.5);
				}
			}
		});
	}

	it('el short se despega del cuerpo en los tres temas', () => {
		for (const tema of TEMAS) {
			expect(contraste(token(tema, 'kin-short'), token(tema, 'text-primary')), tema)
				.toBeGreaterThanOrEqual(1.7);
		}
	});

	it('los colores de la ropa de Kin y del logro son los acordados', () => {
		expect(token('claro', 'tarima-piso')).toBe('#e4ebe0');
		expect(token('oscuro', 'tarima-piso')).toBe('#46563f');
		expect(token('contraste', 'tarima-piso')).toBe('#2b2b2b');
		expect(token('claro', 'tarima-canto')).toBe('#93a98b');
		expect(token('oscuro', 'tarima-canto')).toBe('#33422c');
		expect(token('contraste', 'tarima-canto')).toBe('#000000');
		expect(token('claro', 'kin-ropa')).toBe('#b4532a');
		expect(token('oscuro', 'kin-ropa')).toBe('#e3865a');
		expect(token('contraste', 'kin-ropa')).toBe('#e07a3f');
		expect(token('claro', 'kin-short')).toBe('#46789a');
		expect(token('oscuro', 'kin-short')).toBe('#8fb3c4');
		expect(token('contraste', 'kin-short')).toBe('#5b9bd0');
		expect(token('claro', 'logro')).toBe('#f5c044');
		expect(token('oscuro', 'logro')).toBe('#f2b84b');
		expect(token('contraste', 'logro')).toBe('#f2f2f2');
		expect(token('claro', 'logro-borde')).toBe('#8a5600');
		expect(token('oscuro', 'logro-borde')).toBe('#f2b84b');
		expect(token('contraste', 'logro-borde')).toBe('#f2f2f2');
	});
});

describe('bloque de filas', () => {
	it('el contenedor recorta, lleva borde de bloque y separa las filas con una linea fina', () => {
		expect(css).toMatch(/\.grupo-filas\s*\{[^}]*background-color:\s*var\(--color-surface-alt\)[^}]*border:\s*2px solid var\(--color-borde-bloque\)[^}]*border-radius:\s*var\(--radius-lg\)[^}]*overflow:\s*hidden[^}]*\}/);
		expect(css).toMatch(/\.grupo-filas \.fila-configuracion\s*\{[^}]*border:\s*0[^}]*\}/);
		expect(css).toMatch(/\.grupo-filas li:not\(:last-child\) > \.fila-configuracion,\s*\.grupo-filas \.fila-configuracion:not\(:last-child\)\s*\{[^}]*border-bottom:\s*1px solid var\(--color-border\)[^}]*\}/);
		expect(css).toMatch(/\.grupo-filas \.fila-configuracion:focus-visible\s*\{[^}]*outline-offset:\s*-2px[^}]*\}/);
		expect(css).not.toMatch(/\.divide-y\s*>\s*li\s*>\s*button/);
	});

	it('el color al pasar el puntero solo existe en dispositivos con puntero', () => {
		const media = css.match(/@media\s*\(hover:\s*hover\)\s*\{([\s\S]*?)\}/);
		expect(media, 'existe @media (hover: hover)').not.toBeNull();
		expect(media![1]).toMatch(/\.fila-configuracion:hover/);
		const fuera = css.slice(0, media!.index) + css.slice((media!.index ?? 0) + media![0].length);
		expect(fuera).not.toMatch(/\.fila-configuracion:hover/);
	});
});
