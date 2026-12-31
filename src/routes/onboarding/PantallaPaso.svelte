<script module lang="ts">
	export type RutaPaso =
		| '/onboarding/datos'
		| '/onboarding/objetivo'
		| '/onboarding/equipamiento'
		| '/onboarding/dolor-preexistente'
		| '/onboarding/disponibilidad'
		| '/onboarding/evaluacion/push'
		| '/onboarding/evaluacion/pull'
		| '/onboarding/evaluacion/legs'
		| '/onboarding/evaluacion/core'
		| '/onboarding/resumen';
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { M } from '$lib/mensajes/ui';
	import { pasoAnterior, pasoPendiente, puedeVisitar } from '$lib/onboarding/estado';
	import Boton from '$lib/components/Boton.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import type { Snippet } from 'svelte';

	let {
		ruta,
		titulo,
		idTitulo,
		continuar,
		children,
	}: {
		ruta: RutaPaso;
		titulo: string;
		idTitulo?: string;
		continuar?: { alTocar: () => void; id?: string } | { formulario: string; id?: string };
		children: Snippet;
	} = $props();

	$effect(() => {
		if (!puedeVisitar(ruta)) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(pasoPendiente(), { replaceState: true });
		}
	});

	function atras() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoAnterior(ruta) ?? '/onboarding');
	}
</script>

<PantallaConfig {titulo} {idTitulo} alVolver={atras}>
	{@render children()}

	{#if continuar}
		<BarraAccion>
			{#snippet primaria()}
				{#if 'alTocar' in continuar}
					<Boton variante="primario" tamano="grande" onclick={continuar.alTocar} avance id={continuar.id}>
						{M.onboarding.comun.continuar}
					</Boton>
				{:else}
					<!-- El atributo form asocia el botón con el formulario aunque la
					     barra va al final del DOM. Así el toque y Enter en cualquier
					     campo pasan por manejarEnvio una sola vez. -->
					<Boton variante="primario" tamano="grande" type="submit" form={continuar.formulario} avance id={continuar.id}>
						{M.onboarding.comun.continuar}
					</Boton>
				{/if}
			{/snippet}
		</BarraAccion>
	{/if}
</PantallaConfig>
