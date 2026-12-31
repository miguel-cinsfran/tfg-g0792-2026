<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { leerAspecto, etiquetaAspecto } from '$lib/aspecto/aspecto';
	import { leerAnimaciones, etiquetaAnimaciones } from '$lib/aspecto/movimiento';
	import { anunciosDeGestosActivados, establecerAnunciosDeGestos } from '$lib/kin/gestos';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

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
	<button
		type="button"
		onclick={() => goto(resolve('/config/aspecto'))}
		aria-label={`${M.configuracion.aspecto.titulo}: ${etiquetaAspecto(aspecto)}`}
		class="fila-configuracion"
	>
		<span>{M.configuracion.aspecto.titulo}</span>
		<span class="flex items-center gap-2 min-w-0">
			<span class="min-w-0 text-text-secondary">{etiquetaAspecto(aspecto)}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</span>
	</button>
	<button
		type="button"
		onclick={() => goto(resolve('/config/animaciones'))}
		aria-label={`${M.configuracion.animaciones.titulo}: ${etiquetaAnimaciones(animaciones)}`}
		class="fila-configuracion"
	>
		<span>{M.configuracion.animaciones.titulo}</span>
		<span class="flex items-center gap-2 min-w-0">
			<span class="min-w-0 text-text-secondary">{etiquetaAnimaciones(animaciones)}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</span>
	</button>
	<button
		type="button"
		onclick={alternarAnunciosGestos}
		aria-label={anunciosGestos
			? M.kin.ariaAnunciosGestos.activado
			: M.kin.ariaAnunciosGestos.desactivado}
		class="fila-configuracion"
	>
		<span>{M.kin.anunciosGestos}</span>
		<span class="flex items-center gap-2 min-w-0">
			<span class="text-text-secondary break-normal">{anunciosGestos
				? M.kin.estadoVisibleAnunciosGestos.activado
				: M.kin.estadoVisibleAnunciosGestos.desactivado}</span>
			<Interruptor activado={anunciosGestos} />
		</span>
	</button>
</div>
