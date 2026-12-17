<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { textoDeError } from '$lib/errores/texto';
	import { manejarExportar as manejarExportarArchivo } from '$lib/importar/compartir';
	import { exportarDatos } from '$lib/importar/importar';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

	let heading = $state<HTMLElement>();
	let guardando = $state(false);
	let errorEscritura = $state<string | null>(null);

	function volver() {
		goto(resolve('/config'));
	}

	$effect(() => {
		enfocarPrincipal(heading);
	});

	async function manejarExportar() {
		if (guardando) return;
		guardando = true;
		errorEscritura = null;
		try {
			const datos = await exportarDatos();
			const json = JSON.stringify(datos, null, 2);
			await manejarExportarArchivo(json, datos.perfil?.nombre ?? 'usuario', Date.now());
			avisar(M.configuracion.indice.copiaGuardada, 'exito');
		} catch (e) {
			const mensaje = textoDeError(e, 'ERR-DB-READ');
			errorEscritura = mensaje;
			anunciarAssertive(mensaje);
		} finally {
			guardando = false;
		}
	}
</script>

<svelte:head><title>{M.configuracion.indice.tusDatos.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.tusDatos.titulo}</h1>
</Cabecera>
<p class="mt-4">{M.configuracion.indice.tusDatos.datosLocales}</p>

<div class="mt-4 flex flex-col gap-2">
	<button
		type="button"
		onclick={manejarExportar}
		aria-disabled={guardando || undefined}
		class="fila-configuracion"
	>
		<span class="flex-1">{M.configuracion.indice.tusDatos.exportarTusDatos}</span>
		<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
	</button>
	<button
		type="button"
		onclick={() => goto(resolve('/config/importar'))}
		class="fila-configuracion"
	>
		<span class="flex-1">{M.configuracion.indice.tusDatos.importarDatos}</span>
		<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
	</button>
	<button
		type="button"
		onclick={() => goto(resolve('/config/borrar'))}
		class="fila-configuracion"
	>
		<span class="flex-1 text-error">{M.configuracion.indice.tusDatos.borrarTodo}</span>
		<ChevronDerecha tamano="1.25em" clase="text-error shrink-0" />
	</button>
</div>

{#if errorEscritura !== null}
	<p>{errorEscritura}</p>
{/if}
