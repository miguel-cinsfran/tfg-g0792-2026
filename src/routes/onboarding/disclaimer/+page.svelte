<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { obtener, actualizar, pasoPendiente, puedeVisitar } from '$lib/onboarding/estado';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import TarjetaOpcion from '$lib/components/TarjetaOpcion.svelte';

	const RUTA = '/onboarding/disclaimer';

	let heading = $state<HTMLElement>();
	let casilla = $state<HTMLInputElement>();
	let acepto = $state(obtener().disclaimer_aceptado);
	let errorCasilla = $state(false);

	$effect(() => {
		if (!puedeVisitar(RUTA)) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- pasoPendiente devuelve rutas internas
			goto(pasoPendiente(), { replaceState: true });
		}
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	function aceptar() {
		if (!acepto) {
			errorCasilla = true;
			anunciarAssertive(M.onboarding.disclaimer.casillaError);
			casilla?.focus();
			return;
		}
		actualizar({ disclaimer_aceptado: true, fecha_aceptacion_disclaimer: Date.now() });
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- pasoPendiente devuelve rutas internas
		goto(pasoPendiente());
	}
</script>

<svelte:head><title>{M.onboarding.disclaimer.titulo}</title></svelte:head>

<h1 tabindex="-1" bind:this={heading}>{M.onboarding.disclaimer.titulo}</h1>

<p class="mt-2">
	{M.onboarding.disclaimer.introduccion}
</p>

<Card titulo={M.onboarding.disclaimer.avisoTitulo}>
	<p>
		{M.onboarding.disclaimer.cerrarCuerpo}
	</p>

	<p>
		{M.onboarding.disclaimer.avisoCuerpo}
	</p>

	<p>
		{M.onboarding.disclaimer.tecnicaCuerpo}
	</p>

	<p class="font-semibold mt-4">{M.onboarding.disclaimer.noEntrenesTitulo}</p>
	<ul>
		{#each M.onboarding.disclaimer.noEntrenesItems as item (item)}
			<li>{item}</li>
		{/each}
	</ul>

	<p class="mt-4">
		{M.onboarding.disclaimer.duranteCuerpo}
	</p>
</Card>

<div class="mt-4">
	<TarjetaOpcion
		tipo="checkbox"
		nombre="disclaimer"
		valor="acepto"
		etiqueta={M.onboarding.disclaimer.casillaLabel}
		elegida={acepto}
		idError={errorCasilla ? 'error-disclaimer' : undefined}
		bind:entrada={casilla}
		alCambiar={() => {
			acepto = !acepto;
			if (acepto) errorCasilla = false;
		}}
	/>
</div>

{#if errorCasilla}
	<p id="error-disclaimer" class="mt-1 text-error">{M.onboarding.disclaimer.casillaError}</p>
{/if}

<div class="mt-8">
	<Boton variante="secundario" onclick={() => void goto(resolve('/onboarding/recuperar'))}>
		{M.onboarding.disclaimer.respaldoTitulo}
	</Boton>
</div>

<BarraAccion alFinal>
	{#snippet primaria()}
		<Boton variante="primario" tamano="grande" onclick={aceptar} avance>{M.onboarding.disclaimer.botonContinuar}</Boton>
	{/snippet}
</BarraAccion>
