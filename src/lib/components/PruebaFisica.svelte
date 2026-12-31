<script lang="ts">
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { entero, validarConteo } from '$lib/onboarding/validacion-datos';
	import Boton from './Boton.svelte';
	import Card from './Card.svelte';
	import Tarima from './Tarima.svelte';
	import Cronometro from './Cronometro.svelte';
	import DescripcionEjercicio from './DescripcionEjercicio.svelte';
	import FiguraEjercicio from './FiguraEjercicio.svelte';

	let {
		valor = $bindable(''),
		input = $bindable<HTMLInputElement>(),
		idFigura,
		idCampo,
		idEtiqueta,
		idError,
		pregunta,
		mensajeInvalido,
		textoNoPuedo,
		anuncioNoPuedo,
		idBotonEnfoque,
		segundos = false,
		alAnotarCero,
	}: {
		valor?: string;
		input?: HTMLInputElement;
		idFigura: string;
		idCampo: string;
		idEtiqueta: string;
		idError: string;
		pregunta: string;
		mensajeInvalido: string;
		textoNoPuedo: string;
		anuncioNoPuedo: string;
		idBotonEnfoque: string;
		segundos?: boolean;
		alAnotarCero: () => void;
	} = $props();

	let descripcion = $derived(obtenerEjercicio(idFigura)?.descripcion);
	let error = $state<string | null>(null);

	$effect(() => {
		if (error !== null && validarConteo(valor)) error = null;
	});

	export function validar(): boolean {
		if (!validarConteo(valor)) {
			error = mensajeInvalido;
			anunciarAssertive(mensajeInvalido);
			input?.focus();
			return false;
		}
		return true;
	}

	export function numero(): number {
		return entero(valor) as number;
	}

	function noPuedo() {
		alAnotarCero();
		valor = '0';
		error = null;
		anunciarPolite(anuncioNoPuedo);
		document.getElementById(idBotonEnfoque)?.focus();
	}
</script>

<div class="space-y-6">
	<Tarima>
		<FiguraEjercicio id={idFigura} panel animada tamano="9rem" />
	</Tarima>
	{#if descripcion}
		<DescripcionEjercicio descripcion={descripcion} encabezado="h2" />
	{/if}

	{#if segundos}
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
	{/if}

	<div>
		<label id={idEtiqueta} for={idCampo} class="block text-text-primary" aria-hidden="true">
			{pregunta}
		</label>
		<input
			id={idCampo}
			bind:this={input}
			type="text"
			inputmode="numeric"
			pattern="[0-9]*"
			autocomplete="off"
			bind:value={valor}
			aria-labelledby={idEtiqueta}
			aria-invalid={error !== null ? 'true' : undefined}
			aria-describedby={error !== null ? idError : undefined}
			class="mt-2 text-2xl font-bold tabular-nums font-mono"
		/>
		{#if error}
			<p id={idError} class="mt-1 text-error">{error}</p>
		{/if}
	</div>

	<!-- "No puedo" es una respuesta, no avance: queda con el grupo, NO en la barra. -->
	<div class="mt-4">
		<Boton variante="secundario" onclick={noPuedo}>{textoNoPuedo}</Boton>
	</div>
</div>
