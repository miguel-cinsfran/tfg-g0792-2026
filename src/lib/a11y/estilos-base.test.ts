import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const css = readFileSync(new URL('../../app.css', import.meta.url), 'utf-8');
const raizSrc = new URL('../../', import.meta.url);

function archivosDe(directorio: URL): string[] {
	return readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
		const ruta = new URL(
			entrada.name + (entrada.isDirectory() ? '/' : ''),
			directorio,
		);
		return entrada.isDirectory() ? archivosDe(ruta) : [ruta.pathname];
	});
}

describe('medidas compartidas de app.css', () => {
	it('ningún archivo de app/src baja de 14 px con text-xs', () => {
		const aguja = 'text' + '-xs';
		const culpables = archivosDe(raizSrc).filter(
			(ruta) =>
				/\.(svelte|ts|css|js)$/.test(ruta) &&
				!ruta.endsWith('.test.ts') &&
				readFileSync(ruta, 'utf-8').includes(aguja),
		);
		expect(culpables).toEqual([]);
	});

	it('las esquinas usan --radius-lg, nunca 0.5 rem', () => {
		const radios = css.match(/border-radius:\s*[^;]+;/g) ?? [];
		expect(radios.some((radio) => radio.includes('0.5rem'))).toBe(false);
		expect(radios.filter((radio) => radio.includes('var(--radius-lg)')).length).toBeGreaterThanOrEqual(4);
	});

	it('alto contraste pone --text-sm en 1 rem y quita el peso de lo secundario en las filas', () => {
		const bloque = css.match(/:root\[data-tema="contraste"\]\s*\{([\s\S]*?)\}/)?.[1] ?? '';
		expect(bloque).toMatch(/--text-sm:\s*1rem/);
		expect(css).toMatch(/\.fila-configuracion\s+\.text-text-secondary[^}]*font-weight:\s*400/);
		expect(css).toMatch(/:root\[data-tema="contraste"\]\s+\.fila-configuracion\s+\.text-text-secondary[^}]*font-weight:\s*400/);
		expect(css).not.toMatch(/\.divide-y\s*>\s*li\s*>\s*button/);
	});

	it('los párrafos y los elementos de lista evitan la palabra sola al final', () => {
		const bloques = [...css.matchAll(/\b(p|li)\s*\{([^}]*)\}/g)];
		expect(bloques.some((b) => b[1] === 'p' && /text-wrap:\s*pretty/.test(b[2]))).toBe(true);
		expect(bloques.some((b) => b[1] === 'li' && /text-wrap:\s*pretty/.test(b[2]))).toBe(true);
	});
});
