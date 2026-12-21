// @vitest-environment jsdom
//
// Las tres operaciones que reemplazan los datos de la persona tienen que
// soltar también la sesión a medias: memoria del store y respaldo en la
// tabla. Si la operación falla, la sesión se conserva.

import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount, unmount, flushSync } from 'svelte';
import { db } from '$lib/db/db';
import {
	comenzar,
	obtenerSesion,
	descartar,
} from '$lib/stores/sesion.svelte';
import type { EjercicioPlanificado, TipoSesion } from '$lib/motor/schema';
import { AHORA } from '../../../tests/fixtures/ahora';
import { M } from '$lib/mensajes/ui';
import BorrarConfirmar from './borrar/confirmar/+page.svelte';
import RehacerConfirmar from './rehacer/confirmar/+page.svelte';
import ImportarRespaldo from '$lib/components/ImportarRespaldo.svelte';

const estado = vi.hoisted(() => ({
	gotoMock: vi.fn(),
	avisarMock: vi.fn(),
	anunciarMock: vi.fn(),
	borrarPerfilMock: vi.fn(),
	importarDatosMock: vi.fn(),
}));

vi.mock('$app/navigation', () => ({
	goto: (...args: unknown[]) => estado.gotoMock(...args),
}));

vi.mock('$app/paths', () => ({
	resolve: (ruta: string) => ruta,
}));

vi.mock('$lib/a11y/avisar.svelte', () => ({
	avisar: (...args: unknown[]) => estado.avisarMock(...args),
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: () => {},
	anunciarAssertive: (...args: unknown[]) => estado.anunciarMock(...args),
}));

vi.mock('$lib/sonido/reproducir', () => ({
	sonar: () => {},
}));

vi.mock('$lib/db/perfil', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/db/perfil')>();
	return {
		...real,
		borrarPerfil: (...args: unknown[]) => estado.borrarPerfilMock(...args),
	};
});

vi.mock('$lib/importar/importar', async (importOriginal) => {
	const real = await importOriginal<typeof import('$lib/importar/importar')>();
	return {
		...real,
		importarDatos: (...args: unknown[]) => estado.importarDatosMock(...args),
	};
});

const plan: EjercicioPlanificado[] = [
	{
		ejercicio_id: 'ej-a',
		series: 2,
		reps_objetivo: 8,
		rir_objetivo: 2,
		descanso_segundos: 90,
	},
];

async function empezarSesion(): Promise<void> {
	await Promise.all(db.tables.map((t) => t.clear()));
	descartar();
	await db.sesion_en_curso.clear();
	comenzar(plan, 'FULL_BODY' as TipoSesion, AHORA);
	await vi.waitFor(async () => {
		expect(await db.sesion_en_curso.get(1)).toBeDefined();
	});
}

function botonCon(texto: string): HTMLButtonElement | undefined {
	return Array.from(document.body.querySelectorAll<HTMLButtonElement>('button')).find(
		(b) => (b.textContent ?? '').includes(texto),
	);
}

async function esperarDescartada(): Promise<void> {
	await vi.waitFor(() => {
		expect(obtenerSesion()).toBeNull();
	});
	await vi.waitFor(async () => {
		expect(await db.sesion_en_curso.get(1)).toBeUndefined();
	});
}

describe('Descartar la sesión a medias al reemplazar los datos', () => {
	let instancia: ReturnType<typeof mount> | undefined;

	beforeEach(() => {
		document.body.innerHTML = '';
		localStorage.clear();
		estado.gotoMock.mockReset();
		estado.avisarMock.mockReset();
		estado.anunciarMock.mockReset();
		estado.borrarPerfilMock.mockReset();
		estado.importarDatosMock.mockReset();
	});

	afterEach(async () => {
		if (instancia) unmount(instancia);
		instancia = undefined;
		await Promise.all(db.tables.map((t) => t.clear()));
		descartar();
	});

	it('borrar todo descarta la memoria y la tabla antes de avisar y navegar', async () => {
		await empezarSesion();
		instancia = mount(BorrarConfirmar, { target: document.body });
		flushSync();

		botonCon(M.configuracion.borrarConfirmar.botonConfirmar)?.click();

		await esperarDescartada();
		await vi.waitFor(() => {
			expect(estado.gotoMock).toHaveBeenCalledWith('/onboarding');
		});
		expect(estado.avisarMock).toHaveBeenCalledOnce();
	});

	it('rehacer la evaluación descarta la memoria y la tabla antes de avisar y navegar', async () => {
		estado.borrarPerfilMock.mockResolvedValue(undefined);
		await empezarSesion();
		instancia = mount(RehacerConfirmar, { target: document.body });
		flushSync();

		botonCon(M.configuracion.rehacerConfirmar.botonConfirmar)?.click();

		await esperarDescartada();
		await vi.waitFor(() => {
			expect(estado.gotoMock).toHaveBeenCalledWith('/onboarding');
		});
		expect(estado.borrarPerfilMock).toHaveBeenCalledOnce();
		expect(estado.avisarMock).toHaveBeenCalledOnce();
	});

	it('importar una copia descarta la memoria y la tabla antes de avisar y salir', async () => {
		estado.importarDatosMock.mockResolvedValue(undefined);
		await empezarSesion();
		const onImportado = vi.fn();
		instancia = mount(ImportarRespaldo, {
			target: document.body,
			props: { onImportado },
		});
		flushSync();

		const input = document.body.querySelector('input[type="file"]') as HTMLInputElement;
		let archivo: File[] | null = null;
		Object.defineProperty(input, 'files', {
			get: () => archivo,
			set: (v: FileList | File[] | null) => {
				archivo = v === null ? null : Array.from(v as ArrayLike<File>);
			},
			configurable: true,
		});
		const json = JSON.stringify({
			version: 1,
			perfil: null,
			estado_ejercicios: [],
			sesiones: [],
			historial_dolor: [],
		});
		archivo = [new File([json], 'respaldo.json', { type: 'application/json' })];
		input.dispatchEvent(new Event('change', { bubbles: true }));
		flushSync();
		botonCon(M.componentes.importarRespaldo.etiquetaBoton)?.click();

		await esperarDescartada();
		await vi.waitFor(() => {
			expect(onImportado).toHaveBeenCalledOnce();
		});
		expect(estado.importarDatosMock).toHaveBeenCalledOnce();
		expect(estado.avisarMock).toHaveBeenCalledOnce();
	});

	it('si rehacer falla, la sesión a medias sigue en memoria y en la tabla', async () => {
		estado.borrarPerfilMock.mockRejectedValue(new Error('disco lleno'));
		await empezarSesion();
		instancia = mount(RehacerConfirmar, { target: document.body });
		flushSync();

		botonCon(M.configuracion.rehacerConfirmar.botonConfirmar)?.click();

		await vi.waitFor(() => {
			expect(estado.anunciarMock).toHaveBeenCalledOnce();
		});
		expect(obtenerSesion()).not.toBeNull();
		expect(await db.sesion_en_curso.get(1)).toBeDefined();
		expect(estado.gotoMock).not.toHaveBeenCalled();
		expect(estado.avisarMock).not.toHaveBeenCalled();
	});
});
