<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { CODIGO_ESCRITURA_FALLIDA } from '$lib/errores/mensajes';
	import { textoDeError } from '$lib/errores/texto';
	import Boton from '$lib/components/Boton.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';

	let {
		titulo,
		explicacion,
		textoConservar,
		textoBorrar,
		volverA,
		conservarA,
		borrar,
		aviso,
	}: {
		titulo: string;
		explicacion: string;
		textoConservar: string;
		textoBorrar: string;
		volverA: ResolvedPathname;
		conservarA: ResolvedPathname;
		borrar: () => Promise<void>;
		aviso: () => void;
	} = $props();

	let guardando = $state(false);
	let errorEscritura = $state<string | null>(null);

	async function confirmar() {
		guardando = true;
		errorEscritura = null;
		try {
			await borrar();
			aviso();
			goto(resolve('/onboarding'));
		} catch (e) {
			errorEscritura = textoDeError(e, CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorEscritura);
		} finally {
			guardando = false;
		}
	}

	function conservar() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- la ruta ya viene resuelta
		goto(conservarA);
	}
</script>

<PantallaConfig {titulo} {volverA}>
	<p>{explicacion}</p>
	{#if errorEscritura !== null}
		<p>{errorEscritura}</p>
	{/if}
	<div class="mt-6 flex flex-col gap-2">
		<Boton variante="primario" onclick={conservar} deshabilitado={guardando}>{textoConservar}</Boton>
		<Boton variante="secundario" peligro onclick={confirmar} deshabilitado={guardando} silencioso>{textoBorrar}</Boton>
	</div>
</PantallaConfig>
