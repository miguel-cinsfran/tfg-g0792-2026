<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { leerAspecto, etiquetaAspecto } from '$lib/aspecto/aspecto';
	import {
		leerQuitarAnimaciones,
		guardarQuitarAnimaciones,
		sistemaReduceMovimiento,
		aplicarMovimiento
	} from '$lib/aspecto/movimiento';
	import {
		consejosActivados as leerConsejosActivados,
		establecerConsejosActivados,
		anuncioConsejoActivado as leerAnuncioConsejoActivado,
		establecerAnuncioConsejoActivado
	} from '$lib/consejos/preferencias';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import Interruptor from '$lib/components/Interruptor.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

	let heading = $state<HTMLElement>();

	// Aspecto (preferencia de dispositivo, localStorage): la fila muestra
	// la etiqueta de la opción guardada, como los ajustes de Android.
	let aspecto = $state(leerAspecto());

	// Consejos (preferencia de dispositivo, localStorage). La segunda fila
	// se lee al renderizar: al reactivar la primera reaparece con su estado previo.
	let consejosActivados = $state(leerConsejosActivados());
	let anuncioConsejoActivado = $state(leerAnuncioConsejoActivado());

	// La preferencia de la app y la del teléfono se leen por separado:
	// con la del teléfono activa la fila solo informa y no se puede cambiar.
	let quitarAnimaciones = $state(leerQuitarAnimaciones());
	let quitarEnTelefono = $state(sistemaReduceMovimiento());

	function volver() {
		goto(resolve('/config'));
	}

	$effect(() => {
		enfocarPrincipal(heading);
	});

	function alternarQuitarAnimaciones() {
		if (quitarEnTelefono) {
			avisar(M.configuracion.indice.quitarAnimaciones.aviso.enTelefono, 'exito');
			return;
		}
		quitarAnimaciones = !quitarAnimaciones;
		guardarQuitarAnimaciones(quitarAnimaciones);
		aplicarMovimiento();
		avisar(
			quitarAnimaciones
				? M.configuracion.indice.quitarAnimaciones.aviso.activado
				: M.configuracion.indice.quitarAnimaciones.aviso.desactivado,
			'exito'
		);
	}

	async function alternarConsejos() {
		consejosActivados = !consejosActivados;
		await establecerConsejosActivados(consejosActivados);
		avisar(consejosActivados ? M.configuracion.indice.consejos.mostrarAviso.activado : M.configuracion.indice.consejos.mostrarAviso.desactivado, 'exito');
	}

	async function alternarAnuncioConsejo() {
		anuncioConsejoActivado = !anuncioConsejoActivado;
		await establecerAnuncioConsejoActivado(anuncioConsejoActivado);
		avisar(anuncioConsejoActivado ? M.configuracion.indice.consejos.anunciarAviso.activado : M.configuracion.indice.consejos.anunciarAviso.desactivado, 'exito');
	}
</script>

<svelte:head><title>{M.configuracion.indice.pantalla.titulo}</title></svelte:head>

<Cabecera onclick={volver}>
	<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.pantalla.titulo}</h1>
</Cabecera>

<div class="mt-4 grupo-filas">
	<button
		type="button"
		onclick={() => goto(resolve('/config/aspecto'))}
		aria-label={`${M.configuracion.aspecto.titulo}: ${etiquetaAspecto(aspecto)}`}
		class="fila-configuracion"
	>
		<span>{M.configuracion.aspecto.titulo}</span>
		<span class="flex items-center gap-2 min-w-0">
			<span class="min-w-0 text-text-secondary">{etiquetaAspecto(aspecto)}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</span>
	</button>
	<button
		type="button"
		onclick={alternarQuitarAnimaciones}
		aria-label={quitarEnTelefono
			? M.configuracion.indice.quitarAnimaciones.estado.enTelefono
			: quitarAnimaciones
				? M.configuracion.indice.quitarAnimaciones.estado.activado
				: M.configuracion.indice.quitarAnimaciones.estado.desactivado}
		class="fila-configuracion"
	>
		<span>{M.configuracion.indice.quitarAnimaciones.titulo}</span>
		<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
			<span class="text-text-secondary break-normal">{quitarEnTelefono
				? M.configuracion.indice.estado.enTelefono
				: quitarAnimaciones
					? M.configuracion.indice.estado.activado
					: M.configuracion.indice.estado.desactivado}</span>
			<Interruptor activado={quitarEnTelefono || quitarAnimaciones} />
		</span>
	</button>
	<button
		type="button"
		onclick={alternarConsejos}
		aria-label={consejosActivados ? M.configuracion.indice.consejos.mostrarEstado.activado : M.configuracion.indice.consejos.mostrarEstado.desactivado}
		class="fila-configuracion"
	>
		<span>{M.configuracion.indice.consejos.mostrar}</span>
		<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
			<span class="text-text-secondary break-normal">{consejosActivados ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
			<Interruptor activado={consejosActivados} />
		</span>
	</button>
	{#if consejosActivados}
		<button
			type="button"
			onclick={alternarAnuncioConsejo}
			aria-label={anuncioConsejoActivado ? M.configuracion.indice.consejos.anunciarEstado.activado : M.configuracion.indice.consejos.anunciarEstado.desactivado}
			class="fila-configuracion"
		>
			<span>{M.configuracion.indice.consejos.anunciar}</span>
			<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
				<span class="text-text-secondary break-normal">{anuncioConsejoActivado ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
				<Interruptor activado={anuncioConsejoActivado} />
			</span>
		</button>
	{/if}
</div>
