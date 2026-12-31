<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import {
		anunciosDeGestosActivados, puedeAnunciarGesto, type Gesto,
	} from '$lib/kin/gestos';
	import { M } from '$lib/mensajes/ui';
	import Tarima from './Tarima.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';
	import KinVivo, { descripcionGesto } from './KinVivo.svelte';

	type Estado = 'lista' | 'en_curso' | 'descansando';
	const DURACION_DEMOSTRACION = 4400;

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

	let demostracion = $state(0);
	let demostrando = $state(false);
	let temporizador: ReturnType<typeof setTimeout> | null = null;
	let postura = $derived<'pie' | 'sentado'>(estado === 'descansando' ? 'sentado' : 'pie');
	let cali = $state<HTMLButtonElement>();
	let globo = $state<HTMLDivElement>();
	let apilado = $state(false);
	let ultimoAnuncio: number | null = null;
	let descripcion = $derived.by(() => {
		switch (estado) {
			case 'lista': return M.inicio.descripcionCaliLista(nombreEjercicio);
			case 'en_curso': return M.inicio.descripcionCaliEnCurso(nombreEjercicio);
			case 'descansando': return M.inicio.descripcionCaliDescansando();
		}
	});

	function activar() {
		anunciarPolite(descripcion);
		demostrando = true;
		demostracion += 1;
		if (temporizador !== null) clearTimeout(temporizador);
		temporizador = setTimeout(() => {
			demostrando = false;
			temporizador = null;
		}, DURACION_DEMOSTRACION);
	}

	function alGesto(tipo: Gesto | null): void {
		if (tipo === null) return;
		if (!anunciosDeGestosActivados()) return;
		const ahora = Date.now();
		if (!puedeAnunciarGesto(ahora, ultimoAnuncio)) return;
		if (document.querySelector('[aria-modal="true"]') !== null) return;
		ultimoAnuncio = ahora;
		anunciarPolite(descripcionGesto(tipo));
	}

	$effect(() => () => {
		if (temporizador !== null) clearTimeout(temporizador);
	});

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
			aria-label={M.inicio.nombreBotonCali()}
			onclick={activar}
			bind:this={cali}
		>
			{#if demostrando}
				{#key demostracion}
					<FiguraEjercicio {id} panel animada encuadrar clase="w-full h-auto" />
				{/key}
			{:else}
				<KinVivo {postura} {alGesto} />
			{/if}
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
