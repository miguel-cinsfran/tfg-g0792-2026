<script lang="ts">
	import { goto } from '$app/navigation';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { actualizar, pasoPendiente, puedeVisitar } from '$lib/onboarding/estado';
	import { M } from '$lib/mensajes/ui';
	import { sonar } from '$lib/sonido/reproducir';
	import { CALI_PIE_SALUDAR_ID } from '$lib/figuras/poses-cali';
	import DialogoKin from '$lib/components/DialogoKin.svelte';

	const RUTA = '/onboarding/bienvenida';
	const PAGINAS = [
		{ texto: M.kin.dialogo.bienvenida.pagina1, gesto: CALI_PIE_SALUDAR_ID },
		{ texto: M.kin.dialogo.bienvenida.pagina2 },
	];

	let heading = $state<HTMLElement>();

	$effect(() => {
		if (!puedeVisitar(RUTA)) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- pasoPendiente devuelve rutas internas
			goto(pasoPendiente(), { replaceState: true });
		}
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	const montaje = performance.now();
	$effect(() => {
		const id = setTimeout(
			() => sonar('kin-feliz'),
			Math.max(0, 1400 - (performance.now() - montaje)),
		);
		return () => clearTimeout(id);
	});

	function empezar() {
		actualizar({ bienvenida_vista: true });
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- pasoPendiente devuelve rutas internas
		goto(pasoPendiente());
	}
</script>

<svelte:head><title>{M.onboarding.bienvenida.titulo}</title></svelte:head>

<h1 tabindex="-1" bind:this={heading}>{M.onboarding.bienvenida.titulo}</h1>

<DialogoKin
	paginas={PAGINAS}
	postura="pie"
	textoFinal={M.onboarding.bienvenida.botonEmpezar}
	alTerminar={empezar}
/>
