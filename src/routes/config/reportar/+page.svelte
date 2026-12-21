<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { textoDeError } from '$lib/errores/texto';
	import { leerErrores } from '$lib/errores/registro';
	import { armarReporte } from '$lib/errores/reporte';
	import { manejarCompartirReporte } from '$lib/importar/compartir';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';

	const ahora = Date.now();
	const errores = leerErrores();

	let heading = $state<HTMLElement>();
	let descripcion = $state('');
	let compartiendo = $state(false);
	let texto = $derived(armarReporte(descripcion, errores, ahora, navigator.userAgent));

	$effect(() => {
		enfocarPrincipal(heading);
	});

	function volver() {
		goto(resolve('/config'));
	}

	async function compartir() {
		compartiendo = true;
		try {
			await manejarCompartirReporte(texto, ahora);
		} catch (e) {
			avisar(textoDeError(e, 'ERR-INESPERADO'), 'error');
		} finally {
			compartiendo = false;
		}
	}
</script>

<svelte:head><title>{M.configuracion.reportar.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.configuracion.reportar.titulo}</h1>
</Cabecera>
<p class="mt-2">{M.configuracion.reportar.explicacion}</p>
<div class="mt-4">
	<label id="etiqueta-reporte-campo" for="reporte-que-paso" aria-hidden="true" class="block mb-1.5">{M.configuracion.reportar.campo}</label>
	<textarea id="reporte-que-paso" rows="6" bind:value={descripcion} aria-labelledby="etiqueta-reporte-campo"></textarea>
</div>
<div class="mt-4">
	<Boton variante="primario" onclick={compartir} deshabilitado={compartiendo}>{M.configuracion.reportar.botonCompartir}</Boton>
</div>
<h2 class="mt-6 font-bold">{M.configuracion.reportar.encabezado}</h2>
{#each texto.split('\n') as linea, i (i)}
	<p class="whitespace-pre-wrap break-words">{linea}</p>
{/each}
