<script lang="ts">
	import { goto } from '$app/navigation';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { obtener, actualizar, pasoPendiente } from '$lib/onboarding/estado';
	import { entero, validarConteo } from '$lib/onboarding/validacion-datos';
	import Boton from '$lib/components/Boton.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';

	// La ruta va en el tipo aunque no se lea: esta parte rinde
	// igual en las tres pruebas y la guarda queda en cada página.
	let {
		campo,
		idFigura
	}: {
		ruta: string;
		campo: 'reps_push' | 'reps_pull' | 'reps_legs';
		idFigura: string;
	} = $props();

	let descripcion = $derived(obtenerEjercicio(idFigura)?.descripcion);

	let input = $state<HTMLInputElement>();
	// Texto + inputmode=numeric (no type=number): con TalkBack el valor
	// tecleado se perdía y se anunciaba como spinner.
	let valor = $state('');
	let error = $state<string | null>(null);

	$effect(() => {
		const e = obtener();
		if (e[campo] !== null) valor = String(e[campo]);
	});

	// Limpia el error en cuanto el valor pasa a ser válido.
	$effect(() => {
		if (error !== null && validarConteo(valor)) error = null;
	});

	function continuar() {
		if (!validarConteo(valor)) {
			error = M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones;
			anunciarAssertive(M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones);
			input?.focus();
			return;
		}
		actualizar({ [campo]: entero(valor) as number });
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoPendiente());
	}

	// "No puedo" es una respuesta más: anota 0 y manda al Continuar
	// sin navegar, como las demás respuestas. Un toque accidental se
	// corrige escribiendo otro número antes de continuar.
	function noPuedo() {
		actualizar({ [campo]: 0 });
		valor = '0';
		anunciarPolite(M.onboarding.evaluacion.comun.anotadoNinguna);
		document.getElementById('continuar')?.focus();
	}
</script>

<div class="space-y-6">
	<Tarima>
		<FiguraEjercicio id={idFigura} panel animada tamano="9rem" />
	</Tarima>
	{#if descripcion}
		<DescripcionEjercicio descripcion={descripcion} encabezado="h2" plegarClaves />
	{/if}

	<div>
		<label id="etiqueta-reps" for="reps-input" class="block text-text-primary" aria-hidden="true">
			{M.onboarding.evaluacion.comun.preguntaRepeticiones}
		</label>
		<input
			id="reps-input"
			bind:this={input}
			type="text"
			inputmode="numeric"
			pattern="[0-9]*"
			autocomplete="off"
			bind:value={valor}
			aria-labelledby="etiqueta-reps"
			aria-invalid={error !== null ? 'true' : undefined}
			aria-describedby={error !== null ? 'error-reps' : undefined}
			class="mt-2 text-2xl font-bold tabular-nums font-mono"
		/>
		{#if error}
			<p id="error-reps" class="mt-1 text-sm text-error">{error}</p>
		{/if}
	</div>

	<!-- "No puedo" es una respuesta, no avance: queda con el grupo, NO en la barra. -->
	<div class="mt-4">
		<Boton variante="secundario" onclick={noPuedo}>{M.onboarding.evaluacion.comun.noPuedoNinguna}</Boton>
	</div>
</div>
<BarraAccion>
	{#snippet primaria()}
		<Boton variante="primario" tamano="grande" onclick={continuar} avance id="continuar">
			{M.onboarding.evaluacion.comun.continuar}
		</Boton>
	{/snippet}
</BarraAccion>
