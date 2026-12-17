// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import PostSerieSesion from './PostSerieSesion.svelte';
import { establecerCatalogo } from '$lib/catalogo/estado';
import { ejercicioBase } from '../../../tests/fixtures/ejercicio-base';
import type { SesionEnCurso } from '$lib/motor/schema';

type Unidad = 'segundos' | 'repeticiones';

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

function sesionCon(unidad: Unidad): SesionEnCurso {
	const id = `ej-${unidad}`;
	establecerCatalogo([ejercicioBase({ id, medido_en: unidad })]);
	return {
		tipo: 'FULL_BODY',
		fecha_inicio: Date.now(),
		plan: [
			{
				ejercicio_id: id,
				series: 2,
				reps_objetivo: unidad === 'segundos' ? 30 : 10,
				rir_objetivo: 2,
				descanso_segundos: 60,
			},
		],
		indice_ejercicio: 0,
		indice_serie: 0,
		ejecutados: [],
		cancelada_por_dolor: false,
	};
}

describe('PostSerieSesion - última opción de esfuerzo según la unidad', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
	});

	afterEach(() => {
		if (instancia) unmount(instancia);
	});

	function etiquetasOpciones(unidad: Unidad): string[] {
		instancia = mount(PostSerieSesion, {
			target: document.body,
			props: {
				sesion: sesionCon(unidad),
				mostrarPreguntaEsfuerzo: true,
				errorEsfuerzo: null,
				onVolverAlEjercicio: () => {},
				onContinuar: () => {},
			},
		});
		flushSync();
		return Array.from(document.body.querySelectorAll('label')).map(
			(etiqueta) => etiqueta.textContent?.trim() ?? '',
		);
	}

	it('en un ejercicio por tiempo dice Nada más y no Ninguna más', () => {
		const etiquetas = etiquetasOpciones('segundos');
		expect(etiquetas).toContain('Nada más');
		expect(etiquetas).not.toContain('Ninguna más');
	});

	it('en un ejercicio por repeticiones dice Ninguna más y no Nada más', () => {
		const etiquetas = etiquetasOpciones('repeticiones');
		expect(etiquetas).toContain('Ninguna más');
		expect(etiquetas).not.toContain('Nada más');
	});
});
