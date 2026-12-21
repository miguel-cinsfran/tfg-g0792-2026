<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import Tarima from './Tarima.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	type Estado = 'lista' | 'en_curso' | 'descansando';

	let {
		estado,
		id,
		texto,
		nombreEjercicio = '',
	}: {
		estado: Estado;
		id: string;
		texto: string;
		nombreEjercicio?: string;
	} = $props();

	let repeticion = $state(0);
	let animada = $derived(estado === 'lista' || (estado === 'en_curso' && repeticion > 0));
	let cali = $state<HTMLButtonElement>();
	let globo = $state<HTMLDivElement>();
	let apilado = $state(false);
	let descripcion = $derived.by(() => {
		switch (estado) {
			case 'lista': return M.inicio.descripcionCaliLista(nombreEjercicio);
			case 'en_curso': return M.inicio.descripcionCaliEnCurso(nombreEjercicio);
			case 'descansando': return M.inicio.descripcionCaliDescansando();
		}
	});

	function activar() {
		repeticion += 1;
		anunciarPolite(descripcion);
	}

	$effect(() => {
		const figura = cali;
		const globoActual = globo;
		if (!figura || !globoActual || typeof ResizeObserver === 'undefined') return;
		const medir = () => {
			apilado = globoActual.getBoundingClientRect().top >= figura.getBoundingClientRect().bottom - 2;
		};
		const observador = new ResizeObserver(medir);
		observador.observe(figura);
		observador.observe(globoActual);
		medir();
		return () => observador.disconnect();
	});
</script>

<Tarima>
	<div class="escena -my-1.5">
		<button
			type="button"
			class="cali touch-manipulation"
			aria-label={M.inicio.nombreBotonCali(nombreEjercicio)}
			onclick={activar}
			bind:this={cali}
		>
			{#key repeticion}
				<FiguraEjercicio {id} panel {animada} encuadrar clase="w-full h-auto" />
			{/key}
		</button>
		<div class="globo" class:apilado bind:this={globo}>
			<p class="tabular-nums m-0 font-semibold text-text-primary break-words">{texto}</p>
			<span class="cola" aria-hidden="true"></span>
		</div>
	</div>
</Tarima>

<style>
	.escena {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: center;
		gap: 0.75rem;
	}
	.cali {
		flex: 0 1 50%;
		min-width: 3rem;
		min-height: 3rem;
	}
	.globo {
		position: relative;
		flex: 1 1 calc(50% - 0.75rem);
		min-width: 12ch;
		max-width: 100%;
		padding: 0.75rem 1rem;
		border-radius: 0.5rem;
		background: var(--color-surface);
	}
	.cola {
		position: absolute;
		left: -7px;
		top: 1.25rem;
		width: 14px;
		height: 14px;
		background: var(--color-surface);
		transform: rotate(45deg);
	}
	.globo.apilado .cola {
		left: calc(50% - 7px);
		top: -7px;
	}
	:global(:root[data-tema="contraste"]) .globo,
	:global(:root[data-tema="contraste"]) .cola {
		border: 2px solid var(--color-borde-bloque);
	}
</style>
