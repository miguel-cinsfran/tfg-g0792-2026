<script lang="ts">
	import { goto } from '$app/navigation';
	import { M } from '$lib/mensajes/ui';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import PruebaFisica from '$lib/components/PruebaFisica.svelte';
	import PantallaPaso from '../PantallaPaso.svelte';
	import type { RutaPaso } from '../PantallaPaso.svelte';
	import type { Snippet } from 'svelte';

	let {
		ruta,
		titulo,
		campo,
		idFigura,
		children,
	}: {
		ruta: RutaPaso;
		titulo: string;
		campo: 'reps_push' | 'reps_pull' | 'reps_legs';
		idFigura: string;
		children: Snippet;
	} = $props();

	// Texto + inputmode=numeric (no type=number): con TalkBack el valor
	// tecleado se perdía y se anunciaba como spinner.
	let valor = $state('');
	let prueba = $state<{ validar: () => boolean; numero: () => number } | null>(null);

	$effect(() => {
		const e = obtener();
		if (e[campo] !== null) valor = String(e[campo]);
	});

	function continuar() {
		if (!prueba?.validar()) return;
		actualizar({ [campo]: prueba.numero() });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

	// "No puedo" es una respuesta más: anota 0 y manda al Continuar
	// sin navegar, como las demás respuestas. Un toque accidental se
	// corrige escribiendo otro número antes de continuar.
	function noPuedo() {
		actualizar({ [campo]: 0 });
	}
</script>

<PantallaPaso {ruta} {titulo} continuar={{ alTocar: continuar, id: 'continuar' }}>
	{@render children()}

	<PruebaFisica
		bind:this={prueba}
		bind:valor
		{idFigura}
		idCampo="reps-input"
		idEtiqueta="etiqueta-reps"
		idError="error-reps"
		pregunta={M.onboarding.evaluacion.comun.preguntaRepeticiones}
		mensajeInvalido={M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones}
		textoNoPuedo={M.onboarding.evaluacion.comun.noPuedoNinguna}
		anuncioNoPuedo={M.onboarding.evaluacion.comun.anotadoNinguna}
		idBotonEnfoque="continuar"
		alAnotarCero={noPuedo}
	/>
</PantallaPaso>
