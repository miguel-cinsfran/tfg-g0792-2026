<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { leerAspecto, etiquetaAspecto } from '$lib/aspecto/aspecto';
	import { leerAnimaciones, etiquetaAnimaciones } from '$lib/aspecto/movimiento';
	import { anunciosDeGestosActivados, establecerAnunciosDeGestos } from '$lib/kin/gestos';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';

	let heading = $state<HTMLElement>();

	// Aspecto y animaciones son preferencias de dispositivo en localStorage:
	// la fila muestra la etiqueta de la opción guardada, como los ajustes de Android.
	let aspecto = $state(leerAspecto());
	let animaciones = $state(leerAnimaciones());
	let anunciosGestos = $state(anunciosDeGestosActivados());

	function alternarAnunciosGestos() {
		anunciosGestos = !anunciosGestos;
		establecerAnunciosDeGestos(anunciosGestos);
	}

	function volver() {
		goto(resolve('/config'));
	}

	$effect(() => {
		enfocarPrincipal(heading);
	});
</script>

<svelte:head><title>{M.configuracion.indice.pantalla.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.pantalla.titulo}</h1>
</Cabecera>

<div class="mt-4 grupo-filas">
	<FilaEnlace
		titulo={M.configuracion.aspecto.titulo}
		etiqueta={`${M.configuracion.aspecto.titulo}: ${etiquetaAspecto(aspecto)}`}
		valor={etiquetaAspecto(aspecto)}
		onclick={() => goto(resolve('/config/aspecto'))}
	/>
	<FilaEnlace
		titulo={M.configuracion.animaciones.titulo}
		etiqueta={`${M.configuracion.animaciones.titulo}: ${etiquetaAnimaciones(animaciones)}`}
		valor={etiquetaAnimaciones(animaciones)}
		onclick={() => goto(resolve('/config/animaciones'))}
	/>
	<FilaInterruptor
		nombre={M.kin.anunciosGestos}
		etiqueta={anunciosGestos
			? M.kin.ariaAnunciosGestos.activado
			: M.kin.ariaAnunciosGestos.desactivado}
		estado={anunciosGestos
			? M.kin.estadoVisibleAnunciosGestos.activado
			: M.kin.estadoVisibleAnunciosGestos.desactivado}
		activado={anunciosGestos}
		onclick={alternarAnunciosGestos}
	/>
</div>
