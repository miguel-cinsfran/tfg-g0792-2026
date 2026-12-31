<script lang="ts">
	import type { Snippet } from 'svelte';
	import GloboKin from './GloboKin.svelte';
	import KinVivo from './KinVivo.svelte';

	let {
		texto,
		id,
		kin,
	}: {
		texto: string;
		id?: string;
		kin?: Snippet;
	} = $props();

	let figura = $state<HTMLDivElement>();
	let burbuja = $state<HTMLDivElement>();
	let apilado = $state(false);

	$effect(() => {
		const kinActual = figura;
		const globoActual = burbuja;
		if (!kinActual || !globoActual || typeof ResizeObserver === 'undefined') return;
		const medir = () => {
			apilado = globoActual.getBoundingClientRect().top >= kinActual.getBoundingClientRect().bottom - 2;
		};
		const observador = new ResizeObserver(medir);
		observador.observe(kinActual);
		observador.observe(globoActual);
		medir();
		return () => observador.disconnect();
	});
</script>

<div class="escena -my-1.5">
	<div class="figura" bind:this={figura}>
		{#if kin}
			{@render kin()}
		{:else}
			<KinVivo postura="pie" />
		{/if}
	</div>
	<div class="burbuja" bind:this={burbuja}>
		<GloboKin punta={apilado ? 'arriba' : 'izquierda'}>
			<p class="tabular-nums m-0 font-semibold text-text-primary break-words" {id}>{texto}</p>
		</GloboKin>
	</div>
</div>

<style>
	.escena {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: center;
		gap: 0.75rem;
	}
	.figura {
		flex: 0 1 50%;
		min-width: 3rem;
		min-height: 3rem;
	}
	.figura :global(svg) {
		width: 100%;
		height: auto;
	}
	.figura :global(button) {
		width: 100%;
	}
	.burbuja {
		flex: 1 1 calc(50% - 0.75rem);
		min-width: 12ch;
		max-width: 100%;
	}
</style>
