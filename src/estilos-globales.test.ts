import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Tests estructurales de los estilos globales: leen app.css como texto
// y fijan reglas que el render no puede medir (jsdom no aplica CSS).

const css = readFileSync(new URL('./app.css', import.meta.url), 'utf-8');

function bloque(selector: string): string {
	const m = css.match(new RegExp(`(^|\\n)\\s*${selector}\\s*\\{([\\s\\S]*?)\\}`));
	if (!m) throw new Error(`selector ${selector} no encontrado en app.css`);
	return m[2];
}

describe('estilos globales (app.css)', () => {
	// A 2x en 360px el h1 de la sesión desbordaba en horizontal: la
	// palabra "entrenamiento" no tiene punto de quiebre. La propiedad
	// solo parte palabras cuando hace falta: a 1x no altera el layout.
	it.each(['h1', 'h2', 'h3', 'p'])('%s declara overflow-wrap: break-word', (selector) => {
		expect(bloque(selector)).toMatch(/overflow-wrap:\s*break-word/);
	});

	it.each(['h1', 'h2', 'h3'])('%s no parte palabras con guion (hyphens: manual)', (selector) => {
		expect(bloque(selector)).toMatch(/hyphens:\s*manual/);
		expect(bloque(selector)).not.toMatch(/hyphens:\s*auto/);
	});

	it('con la letra grande el texto y los títulos se parten por sílabas', () => {
		const regla = bloque(":root\\[data-letra='grande'\\] main,\\s*:root\\[data-letra='grande'\\] main :is\\(h1, h2, h3\\)");
		expect(regla).toMatch(/hyphens:\s*auto/);
		expect(regla).toMatch(/hyphenate-limit-chars:\s*10 4 4/);
	});

	it('los espacios dejan de crecer con la letra a partir de 5 px por unidad', () => {
		expect(bloque('@theme')).toMatch(/--spacing:\s*min\(0\.25rem, 5px\)/);
	});

	// Las view transitions de ruta están declaradas en CSS: sin estas
	// reglas, startViewTransition produce el fundido por defecto que se
	// lee como web. El desplazamiento lateral va en los keyframes.
	it('declara view transitions laterales para las rutas', () => {
		expect(css).toMatch(/::view-transition-old\(root\)/);
		expect(css).toMatch(/::view-transition-new\(root\)/);
		expect(css).toMatch(/translateX/);
	});

	it('sin movimiento desactiva las transiciones de ruta', () => {
		const bloqueReducido = css.match(
			/:root\[data-movimiento='quieto'\]::view-transition-old\(root\),\s*:root\[data-movimiento='quieto'\]::view-transition-new\(root\)\s*\{([\s\S]*?)\}\s*\}/,
		);
		expect(bloqueReducido).not.toBeNull();
		expect(bloqueReducido![1]).toMatch(/animation:\s*none/);
	});
});
