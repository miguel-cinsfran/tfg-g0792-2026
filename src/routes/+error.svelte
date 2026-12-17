<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { sonar } from '$lib/sonido/reproducir';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';

	let heading = $state<HTMLElement>();
	const esNoEncontrada = $derived(page.status === 404);
	const titulo = $derived(
		esNoEncontrada ? M.navegacion.tituloNoEncontrada : M.navegacion.tituloErrorRuta
	);

	$effect(() => {
		enfocarPrincipal(heading);
	});

	$effect(() => {
		sonar('error');
	});

	function volverAlInicio() {
		goto(resolve('/'));
	}
</script>

<svelte:head><title>{titulo}</title></svelte:head>

<h1 tabindex="-1" bind:this={heading}>{titulo}</h1>
{#if !esNoEncontrada}
	<p>{M.navegacion.textoErrorRuta}</p>
{/if}
<Boton onclick={volverAlInicio}>{M.navegacion.botonVolverAlInicio}</Boton>
