<script lang="ts">
	// Detalle de una sesión del historial. La fecha es el título y cada
	// ejercicio abre un encabezado con su lista de series, para poder
	// saltar de uno a otro con el lector.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { obtenerSesionPorId } from '$lib/db/sesiones';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import {
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { textoDeError } from '$lib/errores/texto';
	import { M, type Unidad } from '$lib/mensajes/ui';
	import { formatearFechaHistorial } from '$lib/mensajes/formato';
	import { etiquetaTipoSesion, etiquetaZona } from '$lib/catalogo/etiquetas';
	import type { EjercicioEjecutado, SesionCompletada } from '$lib/motor/schema';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';

	// undefined = leyendo; null = el identificador no está en el historial.
	let sesion = $state<SesionCompletada | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let heading = $state<HTMLElement>();

	$effect(() => {
		const id = page.params.id ?? '';
		sesion = undefined;
		errorLectura = null;
		obtenerSesionPorId(id).then(
			(encontrada) => { sesion = encontrada ?? null; },
			(e) => { errorLectura = textoDeError(e, 'ERR-DB-READ'); },
		);
	});

	// Mientras se lee no hay título: así no se oye uno que enseguida cambia.
	$effect(() => {
		if (sesion === undefined && errorLectura === null) return;
		enfocarPrincipal(heading);
	});

	function volver(): void {
		// Con origen, el navegador restaura la lista y Progreso enfoca la
		// fila; sin origen se vuelve por navegación a la lista.
		if (leerOrigenDetalle('progreso') !== null) {
			history.back();
		} else {
			limpiarOrigenDetalle('progreso');
			goto(resolve('/progreso'));
		}
	}

	function nombreDe(ejercicio_id: string): string {
		return obtenerEjercicio(ejercicio_id)?.nombre ?? M.progreso.ejercicioNoDisponible;
	}

	// Sin catálogo no hay manera de saber si el ejercicio era de
	// repeticiones o de segundos: los números se dejan sin unidad.
	function unidadDe(ejercicio_id: string): Unidad | null {
		const ejercicio = obtenerEjercicio(ejercicio_id);
		return ejercicio === undefined ? null : ejercicio.medido_en ?? 'repeticiones';
	}

	function indicesDeSeries(ejecutado: EjercicioEjecutado): number[] {
		return Array.from({ length: ejecutado.series_planificadas }, (_, i) => i);
	}

	function textoDeSerie(ejecutado: EjercicioEjecutado, indice: number): string {
		const cantidad = indice < ejecutado.series_completadas
			? M.progreso.cantidadSerie(ejecutado.reps_reales[indice] ?? 0, unidadDe(ejecutado.ejercicio_id))
			: M.progreso.sinCompletar;
		return M.progreso.serie(indice + 1, cantidad);
	}
</script>

<svelte:head><title>{sesion ? formatearFechaHistorial(sesion.fecha, Date.now()) : M.progreso.titulo}</title></svelte:head>

{#if errorLectura !== null || sesion === undefined}
	{#if errorLectura !== null}
		<Cabecera onclick={volver}>
			<h1 tabindex="-1" bind:this={heading}>{M.progreso.titulo}</h1>
		</Cabecera>
	{/if}
	<EstadoLectura error={errorLectura} cargando={M.progreso.cargando} />
{:else if sesion === null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.progreso.tituloNoEncontrado}</h1>
	</Cabecera>
	<p>{M.progreso.textoNoEncontrado}</p>
{:else if sesion !== undefined}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{formatearFechaHistorial(sesion.fecha, Date.now())}</h1>
	</Cabecera>
	<p class="text-text-secondary">
		{M.progreso.lineaTipoDuracion(etiquetaTipoSesion(sesion.tipo), sesion.duracion_minutos, sesion.cancelada_por_dolor)}
	</p>
	{#each sesion.ejercicios as ejecutado (ejecutado.ejercicio_id)}
		<section aria-labelledby="ejercicio-{ejecutado.ejercicio_id}">
			<h2 id="ejercicio-{ejecutado.ejercicio_id}">{nombreDe(ejecutado.ejercicio_id)}</h2>
			<ul>
				{#each indicesDeSeries(ejecutado) as i (i)}
					<li>{textoDeSerie(ejecutado, i)}</li>
				{/each}
				{#if ejecutado.zonas_dolor_reportadas.length > 0}
					<li>{M.progreso.dolorZonas(ejecutado.zonas_dolor_reportadas.map((z) => etiquetaZona(z)))}</li>
				{/if}
			</ul>
		</section>
	{/each}
{/if}
