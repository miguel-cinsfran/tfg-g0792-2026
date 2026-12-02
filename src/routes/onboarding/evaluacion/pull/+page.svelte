<script lang="ts">
	import { goto } from '$app/navigation';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { M } from '$lib/mensajes/ui';
	import { obtener, pasoPendiente, puedeVisitar, pasoAnterior } from '$lib/onboarding/estado';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import PruebaRepeticiones from '../PruebaRepeticiones.svelte';
	import { DESCRIPCION_REMO_SUSPENSION } from '$lib/onboarding/descripciones-evaluacion';

	const RUTA = '/onboarding/evaluacion/pull';

	let heading = $state<HTMLElement>();

	$effect(() => {
		if (!puedeVisitar(RUTA)) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(pasoPendiente(), { replaceState: true });
		}
	});

	// Si no tiene anclaje, saltar a piernas.
	$effect(() => {
		if (puedeVisitar(RUTA) && obtener().tiene_anclaje === false) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto('/onboarding/evaluacion/legs');
		}
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	function atras() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoAnterior('/onboarding/evaluacion/pull') ?? '/onboarding/evaluacion/push');
	}
</script>

<svelte:head><title>{M.onboarding.evaluacion.pull.titulo}</title></svelte:head>

<Cabecera onclick={atras}>
	<h1 tabindex="-1" bind:this={heading}>{M.onboarding.evaluacion.pull.titulo}</h1>
</Cabecera>

<PruebaRepeticiones
	ruta={RUTA}
	campo="reps_pull"
	tituloComoHacer={M.onboarding.evaluacion.pull.comoHacer}
	descripcion={DESCRIPCION_REMO_SUSPENSION}
/>
