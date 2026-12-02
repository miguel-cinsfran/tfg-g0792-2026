<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { M } from '$lib/mensajes/ui';
	import { obtener, pasoPendiente, puedeVisitar, pasoAnterior, gruposOmitidosPorDolor } from '$lib/onboarding/estado';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import PruebaRepeticiones from '../PruebaRepeticiones.svelte';
	import { DESCRIPCION_FLEXIONES } from '$lib/onboarding/descripciones-evaluacion';

	const RUTA = '/onboarding/evaluacion/push';

	// Pruebas que quedan en el orden efectivo: sin anclaje no hay
	// tracción, y el dolor declarado puede saltear más grupos.
	const omitidos = new Set(gruposOmitidosPorDolor());
	const tieneAnclaje = obtener().tiene_anclaje;
	const pruebasRestantes =
		(omitidos.has('PUSH') ? 0 : 1) +
		(tieneAnclaje !== false && !omitidos.has('PULL') ? 1 : 0) +
		(omitidos.has('LEGS') ? 0 : 1) +
		(omitidos.has('CORE') ? 0 : 1);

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
		goto(pasoAnterior('/onboarding/evaluacion/push') ?? resolve('/onboarding/disponibilidad'));
	}
</script>

<svelte:head><title>{M.onboarding.evaluacion.push.titulo}</title></svelte:head>

<Cabecera onclick={atras}>
	<h1 tabindex="-1" bind:this={heading}>{M.onboarding.evaluacion.push.titulo}</h1>
</Cabecera>

<p class="mt-2 text-text-secondary">
	{M.onboarding.evaluacion.push.introduccion(pruebasRestantes)}
</p>

<PruebaRepeticiones
	ruta={RUTA}
	campo="reps_push"
	tituloComoHacer={M.onboarding.evaluacion.push.comoHacer}
	descripcion={DESCRIPCION_FLEXIONES}
/>
