<script lang="ts">
	import { goto } from '$app/navigation';
	import { M } from '$lib/mensajes/ui';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import PruebaFisica from '$lib/components/PruebaFisica.svelte';
	import PantallaPaso from '../../PantallaPaso.svelte';

	const CAMPO = 'segundos_core' as const;
	const ID_FIGURA = 'ej-070-core-plancha';

	// Texto + inputmode=numeric (no type=number): con TalkBack el valor
	// tecleado se perdía y el campo se anunciaba como spinner.
	let valor = $state('');
	let prueba = $state<{ validar: () => boolean; numero: () => number } | null>(null);

	$effect(() => {
		const e = obtener();
		if (e[CAMPO] !== null) valor = String(e[CAMPO]);
	});

	function continuar() {
		if (!prueba?.validar()) return;
		actualizar({ [CAMPO]: prueba.numero() });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

	// "No puedo" es una respuesta más: anota 0 y manda al Continuar
	// sin navegar, como las demás respuestas. Un toque accidental se
	// corrige escribiendo otro número antes de continuar.
	function noPuedo() {
		actualizar({ [CAMPO]: 0 });
	}
</script>

<PantallaPaso
	ruta="/onboarding/evaluacion/core"
	titulo={M.onboarding.evaluacion.core.titulo}
	continuar={{ alTocar: continuar, id: 'continuar' }}
>
<p class="mt-2">
	{M.onboarding.evaluacion.core.instruccion}
</p>

<PruebaFisica
	bind:this={prueba}
	bind:valor
	idFigura={ID_FIGURA}
	idCampo="segundos-input"
	idEtiqueta="etiqueta-segundos"
	idError="error-segundos"
	pregunta={M.onboarding.evaluacion.core.preguntaSegundos}
	mensajeInvalido={M.onboarding.evaluacion.core.mensajeInvalidoSegundos}
	textoNoPuedo={M.onboarding.evaluacion.core.noPuedoSostenerla}
	anuncioNoPuedo={M.onboarding.evaluacion.comun.anotadoNinguna}
	idBotonEnfoque="continuar"
	segundos
	alAnotarCero={noPuedo}
/>
</PantallaPaso>
