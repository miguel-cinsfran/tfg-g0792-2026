<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil } from '$lib/db/consultas';
	import { actualizarPerfil } from '$lib/db/perfil';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { CODIGO_ESCRITURA_FALLIDA } from '$lib/errores/mensajes';
	import { textoDeError } from '$lib/errores/texto';
	import {
		armarParcheDatos,
		inputsDesdePerfil,
		validarNombre,
		validarEdad,
		validarPeso,
		validarAlturaCm,
		MENSAJE_NOMBRE_VACIO,
		MENSAJE_EDAD_INVALIDA,
		MENSAJE_PESO_INVALIDO
	} from '$lib/onboarding/validacion-datos';
	import type { Perfil } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import Card from '$lib/components/Card.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';

	const anioActual = new Date().getFullYear();

	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let nombreEdit = $state('');
	let edadEdit = $state('');
	let pesoEdit = $state('');
	let alturaEdit = $state('');
	let errorNombreEdit = $state<string | null>(null);
	let errorEdadEdit = $state<string | null>(null);
	let errorPesoEdit = $state<string | null>(null);
	let errorAlturaEdit = $state<string | null>(null);
	let guardando = $state(false);
	let errorEscritura = $state<string | null>(null);

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; }
		);
	});

	// Los campos arrancan con los datos actuales; el usuario edita sobre
	// ellos. La edad se muestra como edad, no como año de nacimiento, y
	// la altura en centímetros enteros, igual que en el alta.
	let prellenado = false;
	$effect(() => {
		if (prellenado) return;
		if (perfil === null || perfil === undefined) return;
		const inputs = inputsDesdePerfil(perfil, anioActual);
		nombreEdit = inputs.nombre;
		edadEdit = inputs.edad;
		pesoEdit = inputs.peso;
		alturaEdit = perfil.altura_cm != null ? String(perfil.altura_cm) : '';
		prellenado = true;
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	async function guardar() {
		if (guardando) return;
		const nombreOk = validarNombre(nombreEdit);
		const edadOk = validarEdad(edadEdit);
		const pesoOk = validarPeso(pesoEdit);
		const alturaOk = validarAlturaCm(alturaEdit);
		errorNombreEdit = nombreOk ? null : MENSAJE_NOMBRE_VACIO;
		errorEdadEdit = edadOk ? null : MENSAJE_EDAD_INVALIDA;
		errorPesoEdit = pesoOk ? null : MENSAJE_PESO_INVALIDO;
		errorAlturaEdit = alturaOk ? null : M.onboarding.datos.errorAlturaCm;

		if (!nombreOk || !edadOk || !pesoOk || !alturaOk) {
			// Foco al primer campo con error; el botón siempre es pulsable
			// (un disabled no recibe foco y TalkBack lo salta).
			anunciarAssertive(M.configuracion.datos.avisoValidacion);
			const id = !nombreOk
				? 'datos-nombre'
				: !edadOk
					? 'datos-edad'
					: !pesoOk
						? 'datos-peso'
						: 'datos-altura';
			document.getElementById(id)?.focus();
			return;
		}

		guardando = true;
		errorEscritura = null;
		try {
			const parche = armarParcheDatos(nombreEdit, edadEdit, pesoEdit, alturaEdit, anioActual);
			await actualizarPerfil(parche);
			avisar(M.configuracion.datos.avisoGuardado, 'exito');
			goto(resolve('/config/plan'));
		} catch (e) {
			errorEscritura = textoDeError(e, CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorEscritura);
		} finally {
			guardando = false;
		}
	}

	function cancelar() {
		goto(resolve('/config/plan'));
	}
</script>

<svelte:head><title>{M.configuracion.datos.titulo}</title></svelte:head>

{#if errorLectura !== null}
	<Cabecera onclick={cancelar}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.datos.titulo}</h1>
	</Cabecera>
	<p>{errorLectura}</p>
{:else if perfil === undefined}
	<Cabecera onclick={cancelar}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.datos.titulo}</h1>
	</Cabecera>
	<p>{M.configuracion.datos.cargando}</p>
{:else}
	<Cabecera onclick={cancelar}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.datos.titulo}</h1>
	</Cabecera>
	<p class="mt-2">{M.configuracion.datos.introduccion}</p>
	<form id="form-datos-personales" onsubmit={(e) => { e.preventDefault(); void guardar(); }} novalidate>
		<Card>
			<div class="space-y-4">
					<div>
						<label id="etiqueta-datos-nombre" for="datos-nombre" aria-hidden="true" class="block mb-1.5">Nombre</label>
						<input
							type="text"
							id="datos-nombre"
							aria-labelledby="etiqueta-datos-nombre"
							bind:value={nombreEdit}
							autocomplete="name"
							autocapitalize="words"
							aria-invalid={errorNombreEdit !== null ? 'true' : undefined}
							aria-describedby={errorNombreEdit !== null ? M.configuracion.datos.campos.errorNombre : undefined}
							required
						/>
						{#if errorNombreEdit}
							<p id="error-datos-nombre" class="mt-1 text-error">{errorNombreEdit}</p>
						{/if}
					</div>
					<div>
						<label id="etiqueta-datos-edad" for="datos-edad" aria-hidden="true" class="block mb-1.5">Edad</label>
						<input
							type="text"
							inputmode="numeric"
							pattern="[0-9]*"
							autocomplete="off"
							id="datos-edad"
							aria-labelledby="etiqueta-datos-edad"
							bind:value={edadEdit}
							aria-invalid={errorEdadEdit !== null ? 'true' : undefined}
							aria-describedby={errorEdadEdit !== null ? M.configuracion.datos.campos.errorEdad : undefined}
							required
						/>
						{#if errorEdadEdit}
							<p id="error-datos-edad" class="mt-1 text-error">{errorEdadEdit}</p>
						{/if}
					</div>
					<div>
						<label id="etiqueta-datos-peso" for="datos-peso" aria-hidden="true" class="block mb-1.5">Peso</label>
						<div class="flex items-center gap-2">
							<input
								type="text"
								inputmode="decimal"
								pattern="[0-9]+([.,][0-9])?"
								autocomplete="off"
								id="datos-peso"
								aria-labelledby="etiqueta-datos-peso"
								bind:value={pesoEdit}
								aria-invalid={errorPesoEdit !== null ? 'true' : undefined}
								aria-describedby={errorPesoEdit !== null ? M.configuracion.datos.campos.unidadPeso + ' ' + M.configuracion.datos.campos.errorPeso : M.configuracion.datos.campos.unidadPeso}
							/>
							<span id="unidad-datos-peso" aria-hidden="true" class="w-10 shrink-0 text-text-secondary">kg</span>
						</div>
						{#if errorPesoEdit}
							<p id="error-datos-peso" class="mt-1 text-error">{errorPesoEdit}</p>
						{/if}
					</div>
					<div>
						<label id="etiqueta-datos-altura" for="datos-altura" aria-hidden="true" class="block mb-1.5">Altura</label>
						<div class="flex items-center gap-2">
							<input
								type="text"
								inputmode="numeric"
								pattern="[0-9]*"
								autocomplete="off"
								id="datos-altura"
								aria-labelledby="etiqueta-datos-altura"
								bind:value={alturaEdit}
								aria-invalid={errorAlturaEdit !== null ? 'true' : undefined}
								aria-describedby={errorAlturaEdit !== null ? M.configuracion.datos.campos.unidadAltura + ' ' + M.configuracion.datos.campos.errorAltura : M.configuracion.datos.campos.unidadAltura}
							/>
							<span id="unidad-datos-altura" aria-hidden="true" class="w-10 shrink-0 text-text-secondary">cm</span>
						</div>
						{#if errorAlturaEdit}
							<p id="error-datos-altura" class="mt-1 text-error">{errorAlturaEdit}</p>
						{/if}
					</div>
			</div>
		</Card>
		{#if errorEscritura !== null}
			<p class="mt-4">{errorEscritura}</p>
		{/if}
	</form>
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" type="submit" form="form-datos-personales" deshabilitado={guardando}>{M.configuracion.guardar}</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={cancelar} deshabilitado={guardando}>{M.configuracion.cancelar}</Boton>
		{/snippet}
	</BarraAccion>
{/if}
