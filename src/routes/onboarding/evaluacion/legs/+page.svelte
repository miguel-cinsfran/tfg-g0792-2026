<script lang="ts">
	import { goto } from '$app/navigation';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { M } from '$lib/mensajes/ui';
	import { pasoPendiente, puedeVisitar, pasoAnterior } from '$lib/onboarding/estado';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import PruebaRepeticiones from '../PruebaRepeticiones.svelte';
	import { DESCRIPCION_SENTADILLAS } from '$lib/onboarding/descripciones-evaluacion';

	const RUTA = '/onboarding/evaluacion/legs';

	let heading = $state<HTMLElement>();

	$effect(() => {
		if (!puedeVisitar(RUTA)) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(pasoPendiente(), { replaceState: true });
		}
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	function atras() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoAnterior('/onboarding/evaluacion/legs') ?? '/onboarding/evaluacion/pull');
	}
</script>

<svelte:head><title>{M.onboarding.evaluacion.legs.titulo}</title></svelte:head>

<Cabecera onclick={atras}>
	<h1 tabindex="-1" bind:this={heading}>{M.onboarding.evaluacion.legs.titulo}</h1>
</Cabecera>

<PruebaRepeticiones
	ruta={RUTA}
	campo="reps_legs"
	tituloComoHacer={M.onboarding.evaluacion.legs.comoHacer}
	descripcion={DESCRIPCION_SENTADILLAS}
/>
