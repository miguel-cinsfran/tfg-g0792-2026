<script lang="ts">
	import { anunciarPolite } from '$lib/a11y/live-region';
	import {
		anunciosDeGestosActivados, puedeAnunciarGesto, type Gesto,
	} from '$lib/kin/gestos';
	import { descripcionAlTocar } from '$lib/mensajes/saludos-kin';
	import { M } from '$lib/mensajes/ui';
	import { sonar } from '$lib/sonido/reproducir';
	import Tarima from './Tarima.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';
	import KinConGlobo from './KinConGlobo.svelte';
	import KinVivo, { descripcionGesto } from './KinVivo.svelte';

	type Estado = 'lista' | 'en_curso' | 'descansando';
	const MITAD_DEMOSTRACION = 2200;
	const DURACION_DEMOSTRACION = MITAD_DEMOSTRACION * 2;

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
	let segundoMovimiento: ReturnType<typeof setTimeout> | null = null;
	let postura = $derived<'pie' | 'sentado'>(estado === 'descansando' ? 'sentado' : 'pie');
	let cali = $state<HTMLButtonElement>();
	let ultimoAnuncio: number | null = null;
	let descripcion = $derived(descripcionAlTocar(estado, nombreEjercicio));

	function activar() {
		anunciarPolite(descripcion);
		demostrando = true;
		demostracion += 1;
		sonar('kin-doble-toque-1');
		if (temporizador !== null) clearTimeout(temporizador);
		if (segundoMovimiento !== null) clearTimeout(segundoMovimiento);
		segundoMovimiento = setTimeout(() => {
			sonar('kin-doble-toque-2');
			segundoMovimiento = null;
		}, MITAD_DEMOSTRACION);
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
		if (segundoMovimiento !== null) clearTimeout(segundoMovimiento);
	});
</script>

<Tarima>
	<KinConGlobo {texto}>
		{#snippet kin()}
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
		{/snippet}
	</KinConGlobo>
</Tarima>

<style>
	.cali {
		display: block;
		width: 100%;
		min-width: 3rem;
		min-height: 3rem;
	}
</style>
