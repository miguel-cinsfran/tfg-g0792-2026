<script lang="ts">
	// Historial: una fila por sesión abre su pantalla (/progreso/[id]).
	// El detalle va aparte para que el lector no pierda la referencia
	// entre las filas de una lista larga.
	import { liveQuery } from 'dexie';
	import { tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { obtenerHistorial } from '$lib/db/sesiones';
	import { obtenerHistorialDolor } from '$lib/db/dolor';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import {
		registrarOrigenDetalle,
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { textoDeError } from '$lib/errores/texto';
	import { calcularRacha, calcularMejorRacha } from '$lib/motor/racha';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { M } from '$lib/mensajes/ui';
	import { CALI_PIE_MUSCULOS_ID } from '$lib/figuras/poses-cali';
	import { formatearFechaHistorial } from '$lib/mensajes/formato';
	import { etiquetaTipoSesion, etiquetaZona } from '$lib/catalogo/etiquetas';
	import type { SesionCompletada } from '$lib/motor/schema';
	import Card from '$lib/components/Card.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';
	import TramoGuia from '$lib/components/iconos/TramoGuia.svelte';
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import KinConGlobo from '$lib/components/KinConGlobo.svelte';
	import Tarima from '$lib/components/Tarima.svelte';

	// Valor de datos del evento de dolor; la etiqueta visible vive en M.
	const ESTADO_EVENTO_BLOQUEADO = 'bloqueado';
	const PAGINAS_CONSEJO = M.consejos.paginas.progreso.map((texto, i) =>
		i === 1 ? { texto, gesto: CALI_PIE_MUSCULOS_ID } : { texto }
	);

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

	// Con origen, el foco espera a que la fila esté pintada y no pasa
	// antes por el título. El origen se lee sin seguimiento: limpiarlo al
	// restaurar el foco no debe re-ejecutar el efecto y arrebatárselo.
	$effect(() => {
		const id = untrack(() => leerOrigenDetalle('progreso'));
		if (id !== null) {
			if (perfil === undefined || historial === undefined || eventosDolor === undefined) return;
			let cancelado = false;
			// El historial puede llegar después del montaje: el foco espera
			// a que las filas estén pintadas, no solo a que cambien los datos.
			void tick().then(() => {
				if (cancelado) return;
				const fila = document.getElementById(`fila-${id}`);
				if (fila instanceof HTMLElement) {
					fila.scrollIntoView({ block: 'center' });
					fila.focus();
				} else {
					enfocarPrincipal(heading);
				}
				limpiarOrigenDetalle('progreso');
			});
			return () => { cancelado = true; };
		}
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

	function fechaEnPalabras(fecha: number): string {
		return formatearFechaHistorial(fecha, Date.now());
	}

	function abrir(sesion: SesionCompletada): void {
		registrarOrigenDetalle(sesion.id, 'progreso');
		goto(resolve('/progreso/[id]', { id: sesion.id }));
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
			<Tarima>
				<KinConGlobo texto={M.progreso.sinSesiones} />
			</Tarima>
			<Boton variante="primario" tamano="grande" onclick={() => goto(resolve('/sesion'))}>{M.progreso.botonIniciarPrimeraSesion}</Boton>
		{:else}
			<Card>
				<div class="space-y-2">
					<div class="flex items-center gap-2 tabular-nums">
						<TramoGuia clase={racha > 0 ? 'text-text-primary' : 'text-text-secondary'} lleno={racha > 0} />
						<p class="m-0 {racha > 0 ? 'font-semibold text-text-primary' : ''}">{racha > 0 ? M.progreso.llevasRacha(racha) : M.progreso.sinRacha}</p>
					</div>
					<div class="flex items-center gap-2 tabular-nums">
						<CirculoCheque />
						<p class="m-0">{M.progreso.completaste(totalCompletadas)}</p>
					</div>
					{#if mejorRacha > racha}
						<div class="flex items-center gap-2 tabular-nums">
							<TramoGuia clase="text-text-primary" />
							<p class="m-0">{M.progreso.mejorRacha(mejorRacha)}</p>
						</div>
					{/if}
				</div>
			</Card>

			<section aria-labelledby="progreso-historial-titulo">
				<h2 id="progreso-historial-titulo">{M.progreso.historialTitulo}</h2>
				<ul class="list-none m-0 p-0 bg-surface-alt border-2 border-borde-bloque rounded-lg divide-y divide-border overflow-hidden">
					{#each historial as sesion (sesion.id)}
						<li>
							<button
								type="button"
								id="fila-{sesion.id}"
								aria-label={M.progreso.resumenSesionHistorial(fechaEnPalabras(sesion.fecha), etiquetaTipoSesion(sesion.tipo).toLowerCase(), sesion.duracion_minutos, sesion.cancelada_por_dolor)}
								class="w-full min-h-12 flex items-center gap-3 text-left px-4 py-3 transition-colors hover:bg-surface-raised active:bg-surface-raised focus-visible:outline-2 focus-visible:outline-acento focus-visible:-outline-offset-2 group"
								onclick={() => abrir(sesion)}
							>
								<div class="flex-1 min-w-0">
									<span class="block font-semibold text-text-primary tabular-nums">
										{fechaEnPalabras(sesion.fecha)}
									</span>
									<span class="block text-sm text-text-secondary">
										{M.progreso.lineaTipoDuracion(etiquetaTipoSesion(sesion.tipo), sesion.duracion_minutos, sesion.cancelada_por_dolor)}
									</span>
								</div>
								<ChevronDerecha tamano="1.25em"
									clase="text-text-secondary shrink-0 transition-transform group-hover:translate-x-0.5" />
							</button>
						</li>
					{/each}
				</ul>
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
	{#if perfil !== undefined}
		<ConsejoPrimeraVez
			id="progreso"
			titulo={M.consejos.titulo.progreso}
			paginas={PAGINAS_CONSEJO}
			textoFinal={M.consejos.entendido}
			hayPerfil={perfil !== null}
		/>
	{/if}
{/if}
