<script lang="ts">
	import { untrack } from 'svelte';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { CALI_ESTIRAMIENTO_ID, CALI_REPOSO_ID } from '$lib/figuras/poses-cali';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	let {
		restantes,
		id,
	}: {
		restantes: number;
		id: string;
	} = $props();

	// La cuenta llega de afuera: si el descanso se pausa, los estiramientos
	// se frenan con ella sin necesidad de un reloj propio.
	const inicio = untrack(() => restantes);
	let corridos = $derived(inicio - restantes);
	let estiramientos = $derived(Math.floor(corridos / 20));
	let estirandose = $derived(
		estiramientos > 0
		&& corridos < estiramientos * 20 + 5
		&& hayMovimiento()
	);
	let figura = $derived(
		restantes <= 5 ? id : estirandose ? CALI_ESTIRAMIENTO_ID : CALI_REPOSO_ID,
	);
</script>

<div data-figura={figura}>
	{#if restantes <= 5}
		<FiguraEjercicio id={figura} panel encuadrar clase="w-full h-auto" />
	{:else if estirandose}
		{#key estiramientos}
			<FiguraEjercicio id={CALI_ESTIRAMIENTO_ID} panel encuadrar animada clase="w-full h-auto" />
		{/key}
	{:else}
		<FiguraEjercicio id={CALI_REPOSO_ID} panel encuadrar clase="w-full h-auto" />
	{/if}
</div>
