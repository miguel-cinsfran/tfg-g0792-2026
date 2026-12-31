import { describe, it, expect, beforeEach, vi } from 'vitest';

const llamadas = vi.hoisted(() => ({
	orden: [] as string[],
	argumentosPonerAlDia: [] as unknown[][],
}));

vi.mock('$lib/sonido/musica', () => ({
	pausar: () => {
		llamadas.orden.push('pausarMusica');
	},
	reanudar: () => {
		llamadas.orden.push('reanudarMusica');
	},
}));

vi.mock('$lib/sonido/mesa', () => ({
	mesa: {
		dormir: () => {
			llamadas.orden.push('mesa.dormir');
		},
		despertar: () => {
			llamadas.orden.push('mesa.despertar');
		},
	},
}));

vi.mock('$lib/recordatorios/poner-al-dia', () => ({
	quitarEntregadas: () => {
		llamadas.orden.push('quitarEntregadas');
		return Promise.resolve();
	},
	ponerAlDia: (...args: unknown[]) => {
		llamadas.orden.push('ponerAlDia');
		llamadas.argumentosPonerAlDia.push(args);
		return Promise.resolve();
	},
}));

import { alCambiarDePlano } from './segundo-plano';

describe('alCambiarDePlano', () => {
	beforeEach(() => {
		llamadas.orden = [];
		llamadas.argumentosPonerAlDia = [];
	});

	it('al dejar la app calla la música, duerme la mesa y recalcula con si estaba en sesión', () => {
		alCambiarDePlano(false, true);
		expect(llamadas.orden).toEqual(['pausarMusica', 'mesa.dormir', 'ponerAlDia']);
		expect(llamadas.argumentosPonerAlDia).toEqual([[true]]);
	});

	it('al volver reanuda la música, despierta la mesa, quita entregadas y recalcula con si estaba en sesión', () => {
		alCambiarDePlano(true, false);
		expect(llamadas.orden).toEqual([
			'reanudarMusica',
			'mesa.despertar',
			'quitarEntregadas',
			'ponerAlDia',
		]);
		expect(llamadas.argumentosPonerAlDia).toEqual([[false]]);
	});
});
