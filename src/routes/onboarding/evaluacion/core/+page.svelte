<script lang="ts">
	import { goto } from '$app/navigation';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import { entero, validarConteo } from '$lib/onboarding/validacion-datos';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import Cronometro from '$lib/components/Cronometro.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import PantallaPaso from '../../PantallaPaso.svelte';

	const CAMPO = 'segundos_core' as const;
	const ID_FIGURA = 'ej-070-core-plancha';

	let descripcion = $derived(obtenerEjercicio(ID_FIGURA)?.descripcion);

	let input = $state<HTMLInputElement>();
	// Texto + inputmode=numeric (no type=number): con TalkBack el valor
	// tecleado se perdía y el campo se anunciaba como spinner.
	let valor = $state('');
	let error = $state<string | null>(null);

	$effect(() => {
		const e = obtener();
		if (e[CAMPO] !== null) valor = String(e[CAMPO]);
	});

	$effect(() => {
		if (error !== null && validarConteo(valor)) error = null;
	});

	function continuar() {
		if (!validarConteo(valor)) {
			error = M.onboarding.evaluacion.core.mensajeInvalidoSegundos;
			anunciarAssertive(M.onboarding.evaluacion.core.mensajeInvalidoSegundos);
			input?.focus();
			return;
		}
		actualizar({ [CAMPO]: entero(valor) as number });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

	// "No puedo" es una respuesta más: anota 0 y manda al Continuar
	// sin navegar, como las demás respuestas. Un toque accidental se
	// corrige escribiendo otro número antes de continuar.
	function noPuedo() {
		actualizar({ [CAMPO]: 0 });
		valor = '0';
		anunciarPolite(M.onboarding.evaluacion.comun.anotadoNinguna);
		document.getElementById('continuar')?.focus();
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

<div class="space-y-6">
	<Tarima>
		<FiguraEjercicio id={ID_FIGURA} panel animada tamano="9rem" />
	</Tarima>
	{#if descripcion}
		<DescripcionEjercicio descripcion={descripcion} encabezado="h2" />
	{/if}

	<Card titulo={M.onboarding.evaluacion.core.medicion}>
		<p>
			{M.onboarding.evaluacion.core.introduccion}
		</p>
		<div class="mt-3">
			<Cronometro
				alParar={(s) => {
					valor = String(s);
				}}
				reloj
				cadenciaRelojMs={500}
			/>
		</div>
	</Card>

	<div>
		<label id="etiqueta-segundos" for="segundos-input" class="block text-text-primary" aria-hidden="true">
			{M.onboarding.evaluacion.core.preguntaSegundos}
		</label>
		<input
			id="segundos-input"
			bind:this={input}
			type="text"
			inputmode="numeric"
			pattern="[0-9]*"
			autocomplete="off"
			bind:value={valor}
			aria-labelledby="etiqueta-segundos"
			aria-invalid={error !== null ? 'true' : undefined}
			aria-describedby={error !== null ? 'error-segundos' : undefined}
			class="mt-2 text-2xl font-bold tabular-nums font-mono"
		/>
		{#if error}
			<p id="error-segundos" class="mt-1 text-error">{error}</p>
		{/if}
	</div>

	<div class="mt-4">
		<Boton variante="secundario" onclick={noPuedo}>{M.onboarding.evaluacion.core.noPuedoSostenerla}</Boton>
	</div>
</div>
</PantallaPaso>

