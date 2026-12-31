<script module lang="ts">
	import { M } from '$lib/mensajes/ui';
	import type { Gesto } from '$lib/kin/gestos';

	export function descripcionGesto(gesto: Gesto): string {
		switch (gesto) {
			case 'anteojos': return M.kin.anteojos;
			case 'mirar': return M.kin.mirar;
			case 'estirar': return M.kin.estirar;
			case 'respirar': return M.kin.respirar;
			case 'peso': return M.kin.peso;
			case 'saludar': return M.kin.saluda;
			case 'musculos': return M.kin.musculos;
		}
	}
</script>

<script lang="ts">
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import {
		CALI_DE_PIE_ID, CALI_REPOSO_ID, GESTOS_PIE, GESTOS_SENTADO, POSICIONES_CALI,
	} from '$lib/figuras/poses-cali';
	import { gestoDeId } from '$lib/kin/gestos';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	type Id = ReturnType<typeof setTimeout>;

	let {
		postura,
		gestoInicial,
		azar = Math.random,
		agendar = (fn: () => void, ms: number) => setTimeout(fn, ms),
		cancelar = (id: Id) => clearTimeout(id),
		alGesto,
	}: {
		postura: 'pie' | 'sentado';
		gestoInicial?: string;
		azar?: () => number;
		agendar?: (fn: () => void, ms: number) => Id;
		cancelar?: (id: Id) => void;
		alGesto?: (gesto: Gesto | null) => void;
	} = $props();

	let gestoId = $state<string | null>(null);
	let ultimo: string | null = null;
	let proximo: Id | null = null;
	let finGesto: Id | null = null;
	let idEspera = $derived(postura === 'pie' ? CALI_DE_PIE_ID : CALI_REPOSO_ID);
	let idFigura = $derived(gestoId ?? idEspera);
	let gestoActual = $derived(gestoId === null ? null : gestoDeId(gestoId));
	let descripcion = $derived(
		gestoActual === null
			? postura === 'pie' ? M.kin.dePie : M.kin.sentado
			: descripcionGesto(gestoActual),
	);

	$effect(() => {
		const tipo = gestoActual;
		if (alGesto) alGesto(tipo);
	});

	function cancelarTodo(): void {
		if (proximo !== null) cancelar(proximo);
		if (finGesto !== null) cancelar(finGesto);
		proximo = null;
		finGesto = null;
	}

	function elegir(gestos: readonly string[]): string {
		const candidatos = gestos.filter((id) => id !== ultimo);
		return candidatos[Math.min(Math.floor(azar() * candidatos.length), candidatos.length - 1)]!;
	}

	function programar(gestos: readonly string[]): void {
		if (!hayMovimiento() || document.hidden) return;
		proximo = agendar(() => {
			proximo = null;
			gestoId = elegir(gestos);
			ultimo = gestoId;
			const vueltas = POSICIONES_CALI[gestoId]!.gesto ?? 1;
			finGesto = agendar(() => {
				finGesto = null;
				gestoId = null;
				programar(gestos);
			}, 1400 * vueltas);
		}, 8000 + azar() * 7000);
	}

	$effect(() => {
		const gestos = postura === 'pie' ? GESTOS_PIE : GESTOS_SENTADO;
		const alCambiar = () => {
			cancelarTodo();
			if (document.hidden) gestoId = null;
			else programar(gestos);
		};
		document.addEventListener('visibilitychange', alCambiar);
		cancelarTodo();
		gestoId = null;
		if (gestoInicial && hayMovimiento() && !document.hidden) {
			gestoId = gestoInicial;
			const vueltas = POSICIONES_CALI[gestoInicial]?.gesto ?? 1;
			finGesto = agendar(() => {
				finGesto = null;
				gestoId = null;
				programar(gestos);
			}, 1400 * vueltas);
		} else {
			programar(gestos);
		}
		return () => {
			document.removeEventListener('visibilitychange', alCambiar);
			cancelarTodo();
		};
	});
</script>

<div data-figura={idFigura} role="img" aria-label={descripcion}>
	{#key idFigura}
		<FiguraEjercicio
			id={idFigura}
			panel
			encuadrar
			animada={gestoId !== null}
			clase="w-full h-auto"
		/>
	{/key}
</div>
