import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Las listas de contenido se leen con lector de pantalla: la viñeta
// nativa se anuncia como parada propia («Viñeta» y despues el texto),
// asi que va dibujada con ::before con texto alternativo vacio y cada
// punto es una sola parada. jsdom no aplica CSS, por eso se lee app.css
// como texto.

const css = readFileSync(new URL('../../app.css', import.meta.url), 'utf-8');

function bloque(expresion: RegExp, nombre: string): string {
	const m = css.match(expresion);
	if (!m) throw new Error(`${nombre} no encontrado en app.css`);
	return m[1];
}

const reglaUl = (): string =>
	bloque(/ul:where\(:not\(\[class\]\)\)\s*\{([\s\S]*?)\}/, 'regla ul sin clase');

const reglaVineta = (): string =>
	bloque(
		/ul:where\(:not\(\[class\]\)\)\s*>\s*li::before\s*\{([\s\S]*?)\}/,
		'regla ::before de la viñeta',
	);

const reglaOl = (): string =>
	bloque(/ol:where\(:not\(\[class\]\)\)\s*\{([\s\S]*?)\}/, 'regla ol sin clase');

const reglaNumero = (): string =>
	bloque(
		/ol:where\(:not\(\[class\]\)\)\s*>\s*li::before\s*\{([\s\S]*?)\}/,
		'regla ::before del número',
	);

describe('listas sin clase (app.css)', () => {
	it('quita la viñeta nativa de las listas sin clase', () => {
		expect(reglaUl()).toMatch(/list-style:\s*none/);
		expect(reglaUl()).not.toMatch(/list-style:\s*disc/);
	});

	it('dibuja la viñeta con texto alternativo vacío', () => {
		expect(reglaVineta()).toMatch(/content:\s*"•"\s*\/\s*""/);
	});

	it('dibuja el número con texto alternativo vacío y sin marca nativa', () => {
		expect(reglaOl()).toMatch(/list-style:\s*none/);
		expect(reglaOl()).toMatch(/counter-reset:/);
		expect(reglaNumero()).toMatch(/counter-increment:/);
		expect(reglaNumero()).toMatch(/content:\s*counter\([^)]*\)(\s+"[^"]*")?\s*\/\s*""/);
	});
});
