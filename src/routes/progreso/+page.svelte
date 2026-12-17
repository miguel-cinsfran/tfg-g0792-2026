<script lang="ts">
	import { liveQuery } from 'dexie';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { obtenerHistorial } from '$lib/db/sesiones';
	import { obtenerHistorialDolor } from '$lib/db/dolor';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { textoDeError } from '$lib/errores/texto';
	import { calcularRacha, calcularMejorRacha } from '$lib/motor/racha';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { M, type Unidad } from '$lib/mensajes/ui';
	import { formatearFechaHistorial } from '$lib/mensajes/formato';
	import { etiquetaTipoSesion, etiquetaZona } from '$lib/catalogo/etiquetas';
	import Card from '$lib/components/Card.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Llama from '$lib/components/iconos/Llama.svelte';
	import Calendario from '$lib/components/iconos/Calendario.svelte';
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';
	import Medalla from '$lib/components/iconos/Medalla.svelte';

	// Valor de datos del evento de dolor; la etiqueta visible vive en M.
	const ESTADO_EVENTO_BLOQUEADO = 'bloqueado';

	let heading = $state<HTMLElement>();
	let errorLectura = $state<string | null>(null);

	// Lecturas reactivas de Dexie (ADR-0006), mismo patrón del dashboard.
	// obtenerHistorial y obtenerHistorialDolor ya devuelven más reciente
	// primero (orderBy fecha reverse en la capa db).
	let perfil = $state<Awaited<ReturnType<typeof obtenerPerfil>> | null | undefined>(undefined);
	let historial = $state<Awaited<ReturnType<typeof obtenerHistorial>> | undefined>(undefined);
	let eventosDolor = $state<Awaited<ReturnType<typeof obtenerHistorialDolor>> | undefined>(undefined);

	$effect(() => {
		const sub = liveQuery(() => obtenerPerfil()).subscribe({
			next: (v) => { perfil = v ?? null; },
			error: (e) => { errorLectura = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerHistorial()).subscribe({
			next: (v) => { historial = v; },
			error: (e) => { errorLectura = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerHistorialDolor()).subscribe({
			next: (v) => { eventosDolor = v; },
			error: (e) => { errorLectura = textoDeError(e, 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	let totalCompletadas = $derived(
		historial ? historial.filter((s) => !s.cancelada_por_dolor).length : 0,
	);
	let racha = $derived(
		perfil && historial ? calcularRacha(historial, perfil.dias_semana, Date.now()) : 0,
	);
	let mejorRacha = $derived(
		perfil && historial ? calcularMejorRacha(historial, perfil.dias_semana, Date.now()) : 0,
	);

	function nombreDe(ejercicio_id: string): string {
		return obtenerEjercicio(ejercicio_id)?.nombre ?? M.progreso.ejercicioNoDisponible;
	}

	// Sin catálogo no hay manera de saber si el ejercicio era de
	// repeticiones o de segundos: los números se dejan sin unidad.
	function unidadDe(ejercicio_id: string): Unidad | null {
		const ejercicio = obtenerEjercicio(ejercicio_id);
		return ejercicio === undefined ? null : ejercicio.medido_en ?? 'repeticiones';
	}

	function fechaEnPalabras(fecha: number): string {
		return formatearFechaHistorial(fecha, Date.now());
	}
</script>

<svelte:head><title>{M.progreso.titulo}</title></svelte:head>
<h1 tabindex="-1" bind:this={heading}>{M.progreso.titulo}</h1>

{#if errorLectura !== null}
	<p>{errorLectura}</p>
{:else if perfil === undefined || historial === undefined || eventosDolor === undefined}
	<p>{M.progreso.cargando}</p>
{:else}
	<div class="space-y-4">
		{#if historial.length === 0}
			<p>{M.progreso.sinSesiones}</p>
			<Boton variante="primario" tamano="grande" onclick={() => goto(resolve('/sesion'))}>{M.progreso.botonIniciarPrimeraSesion}</Boton>
		{:else}
			<Card>
				<div class="space-y-2">
					{#if racha > 0}
						<div class="flex items-center gap-2 tabular-nums">
							<Llama clase="text-naranja" />
							<p class="m-0">
								<span aria-hidden="true" class="text-5xl font-mono font-bold tabular-nums text-naranja">{racha}</span>
								{M.progreso.llevasRacha(racha)}
							</p>
						</div>
					{:else}
						<p class="tabular-nums">{M.progreso.sinRacha}</p>
					{/if}
					<div class="flex items-center gap-2 tabular-nums">
						<CirculoCheque />
						<p class="m-0">{M.progreso.completaste(totalCompletadas)}</p>
					</div>
					{#if mejorRacha > racha}
						<div class="flex items-center gap-2 tabular-nums">
							<Medalla clase="text-naranja" />
							<p class="m-0">{M.progreso.mejorRacha(mejorRacha)}</p>
						</div>
					{/if}
				</div>
			</Card>

			<section aria-labelledby="progreso-historial-titulo">
				<h2 id="progreso-historial-titulo">{M.progreso.historialTitulo}</h2>
				<section class="bg-surface-alt border-2 border-borde-bloque rounded-lg p-4">
					<div class="space-y-2">
						{#each historial as sesion (sesion.id)}
							<details class="desplegable">
								<summary class="tabular-nums flex items-start gap-2">
									<Calendario clase="shrink-0" />
									<span class="min-w-0">{M.progreso.resumenSesionHistorial(fechaEnPalabras(sesion.fecha), etiquetaTipoSesion(sesion.tipo), sesion.duracion_minutos, sesion.cancelada_por_dolor)}</span>
								</summary>
								<ul>
									{#each sesion.ejercicios as ejecutado (ejecutado.ejercicio_id)}
										<li>{M.progreso.lineaHistorial(nombreDe(ejecutado.ejercicio_id), ejecutado.series_planificadas, ejecutado.series_completadas, ejecutado.reps_reales, unidadDe(ejecutado.ejercicio_id))}</li>
									{/each}
								</ul>
							</details>
						{/each}
					</div>
				</section>
			</section>
		{/if}

		{#if eventosDolor.length > 0}
			<section aria-labelledby="progreso-reportes-titulo">
				<h2 id="progreso-reportes-titulo">{M.progreso.reportesDolorTitulo}</h2>
				<section class="bg-surface-alt border-2 border-borde-bloque rounded-lg p-4">
					<ul>
						{#each eventosDolor as evento (evento.id)}
							<li>{M.progreso.reporteDolor(fechaEnPalabras(evento.fecha), nombreDe(evento.ejercicio_id), evento.zonas.map((z) => etiquetaZona(z).toLowerCase()), evento.estado === ESTADO_EVENTO_BLOQUEADO)}</li>
						{/each}
					</ul>
				</section>
			</section>
		{/if}
	</div>
{/if}
