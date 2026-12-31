<script lang="ts">
	import type { Snippet } from 'svelte';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import type { Gesto } from '$lib/figuras/gestos-kin';
	import { preferenciaAnunciosGestos } from '$lib/kin/gestos';
	import { M } from '$lib/mensajes/ui';
	import GloboKin from './GloboKin.svelte';
	import KinVivo from './KinVivo.svelte';

	let {
		texto,
		id,
		kin,
		boton = false,
		nombreBoton,
		alTocar,
		textoVez = 0,
		reserva = [],
	}: {
		texto: string;
		id?: string;
		kin?: Snippet;
		boton?: boolean;
		nombreBoton?: string;
		alTocar?: () => void;
		textoVez?: number;
		reserva?: readonly string[];
	} = $props();

	let figura = $state<HTMLDivElement>();
	let burbuja = $state<HTMLDivElement>();
	let apilado = $state(false);
	let alturaCola = $state<number | null>(null);

	function alGesto(tipo: Gesto | null): void {
		if (tipo === null || preferenciaAnunciosGestos() !== 'todos') return;
		if (document.querySelector('[aria-modal="true"]') !== null) return;
		anunciarPolite(M.kin.gestos[tipo]);
	}

	$effect(() => {
		const kinActual = figura;
		const globoActual = burbuja;
		if (!kinActual || !globoActual || typeof ResizeObserver === 'undefined') return;
		const medir = () => {
			apilado = globoActual.getBoundingClientRect().bottom <= kinActual.getBoundingClientRect().top + 2;
			const cabeza = kinActual.querySelector('circle.cab')?.getBoundingClientRect();
			// La burbuja incluye la reserva invisible, que puede ser más alta.
			const globo = (globoActual.querySelector('.globo') ?? globoActual).getBoundingClientRect();
			alturaCola = cabeza
				? Math.min(globo.height - 24, Math.max(24, cabeza.top + cabeza.height / 2 - globo.top))
				: null;
		};
		const observador = new ResizeObserver(medir);
		observador.observe(kinActual);
		observador.observe(globoActual);
		medir();
		return () => observador.disconnect();
	});
</script>

{#snippet contenido()}
	<div class="figura" aria-hidden={boton ? 'true' : undefined} bind:this={figura}>
		{#if kin}
			{@render kin()}
		{:else}
			<KinVivo postura="pie" decorativo {alGesto} />
		{/if}
	</div>
	<div class="burbuja" aria-hidden={boton ? 'true' : undefined} bind:this={burbuja}>
		<GloboKin punta={apilado ? 'abajo' : 'izquierda'} altura={alturaCola}>
			{#if boton}
				{#key textoVez}
					<span
						class="tabular-nums m-0 block font-semibold text-text-primary break-words"
						class:figura-entra={textoVez > 0}
						class:sin-subida={textoVez > 0}
					>{texto}</span>
				{/key}
			{:else}
				<p {id} class="tabular-nums m-0 font-semibold text-text-primary break-words">{texto}</p>
			{/if}
		</GloboKin>
		{#each reserva as frase, i (i)}
			<div class="reserva" aria-hidden="true" style:visibility="hidden">
				<GloboKin punta={apilado ? 'abajo' : 'izquierda'}>
					<span class="tabular-nums m-0 block font-semibold text-text-primary break-words">{frase}</span>
				</GloboKin>
			</div>
		{/each}
	</div>
{/snippet}

{#if boton}
	<button
		type="button"
		class="escena -my-1.5 -mx-4 px-4 py-1.5 hundirse touch-manipulation text-left"
		aria-label={nombreBoton}
		onclick={alTocar}
	>
		{@render contenido()}
	</button>
{:else}
	<div class="escena -my-1.5">
		{@render contenido()}
	</div>
{/if}

<style>
	.escena {
		display: flex;
		flex-wrap: wrap-reverse;
		align-items: flex-start;
		justify-content: center;
		gap: 0.75rem;
	}
	button.escena {
		width: calc(100% + var(--spacing) * 8);
	}
	.figura {
		flex: 0 1 50%;
		min-width: 3rem;
		min-height: 3rem;
		line-height: 0;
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
		margin-bottom: 1.75rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
	}
	.burbuja > :global(*) {
		grid-area: 1 / 1;
	}
</style>
