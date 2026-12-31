// La fuente que se guarda es scripts/MainActivity.java: android/ se
// regenera con Capacitor y no está en git. Esta guarda lee esa fuente para
// que el canal del lector no pierda el parámetro de espera al regenerar.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const java = readFileSync(new URL('../../../scripts/MainActivity.java', import.meta.url), 'utf-8');

function bloque(expresion: RegExp, nombre: string): string {
	const m = java.match(expresion);
	if (!m) throw new Error(`${nombre} no encontrado en scripts/MainActivity.java`);
	return m[1];
}

const anunciar = (): string =>
	bloque(/public void anunciar\(PluginCall call\)\s*\{([\s\S]*?)\n {8}\}/, 'método anunciar');

const activo = (): string =>
	bloque(/public void activo\(PluginCall call\)\s*\{([\s\S]*?)\n {8}\}/, 'método activo');

describe('anunciar en la fuente guardada del lector', () => {
	it('lee el parámetro espera del llamado', () => {
		expect(anunciar()).toMatch(/getBoolean\(\s*"espera"\s*,\s*false\s*\)/);
	});

	it('solo interrumpe la lectura cuando no hay espera', () => {
		expect(anunciar()).toMatch(/if\s*\(\s*!espera\s*\)\s*manager\.interrupt\(\)/);
	});
});

describe('activo en la fuente guardada del lector', () => {
	it('consulta la exploración táctil', () => {
		expect(activo()).toMatch(/isTouchExplorationEnabled\(\)/);
	});

	it('devuelve el resultado al puente', () => {
		expect(activo()).toMatch(/put\(\s*"activo"\s*,/);
	});
});
