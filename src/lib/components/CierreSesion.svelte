<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { guardarEstado, obtenerEstado, cambiarVarianteActual } from '$lib/db/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { etiquetaTipoSesion } from '$lib/catalogo/etiquetas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { M, formatearDuracionSesion } from '$lib/mensajes/ui';
	import { capitalizar } from '$lib/ui/texto';
	import { textoDeError } from '$lib/errores/texto';
	import { anunciarError } from '$lib/errores/anunciar';
	import { progresar, retroceder } from '$lib/motor/progresion';
	import { estadoConRepsObjetivo } from '$lib/motor/progresion-sugerida';
	import type {
		SugerenciaProgresion,
		SugerenciaReps,
		SugerenciaVariante,
	} from '$lib/motor/progresion-sugerida';
	import { parametrosDeObjetivo } from '$lib/motor/reglas';
	import type { Objetivo, SesionCompletada } from '$lib/motor/schema';
	import type { EstadoSerie } from '$lib/sesion/recorrido';
	import type { ProgresoSemanal } from '$lib/ui/progreso-semanal';
	import type { VistaPrevia } from '$lib/motor/vista-previa';
	import { sonar } from '$lib/sonido/reproducir';
	import { sonidoEncendido } from '$lib/sonido/catalogo';
	import { elegirToma, type TomaKin } from '$lib/sonido/voces-kin';
	import { LLEGADA_MS } from '$lib/figuras/celebracion';
	import type { SonidoDeCierre } from '$lib/sesion/datos-de-cierre';
	import { avisarSesion } from '$lib/sesion/aviso-de-sesion';
	import { anunciosDeGestosActivados } from '$lib/kin/gestos';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import { completoTodo } from '$lib/figuras/celebracion';
	import { CALI_FESTEJO_ID, CUADRO_FESTEJO } from '$lib/figuras/poses-cali';
	import CelebracionKin from '$lib/components/CelebracionKin.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import Card from '$lib/components/Card.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Pavimento from '$lib/components/Pavimento.svelte';

	let {
		cerrando,
		errorCerrar,
		completada,
		rachaCierre,
		progresoCierre,
		vistaPreviaCierre,
		sugerencias,
		objetivo,
		recorrido,
		sonido,
		onReintentar,
	}: {
		cerrando: boolean;
		errorCerrar: string | null;
		completada: SesionCompletada | null;
		rachaCierre: number | null;
		progresoCierre: ProgresoSemanal | null;
		vistaPreviaCierre: VistaPrevia | null;
		sugerencias: SugerenciaProgresion[] | null;
		objetivo: Objetivo | undefined;
		recorrido: EstadoSerie[][] | null;
		sonido: SonidoDeCierre;
		onReintentar: () => Promise<void>;
	} = $props();

	let indiceSugerencia = $state(0);
	let aplicandoSugerencia = $state(false);
	let errorSugerencia = $state<string | null>(null);
	let refTituloSugerencia = $state<HTMLElement>();
	let refCierre = $state<HTMLElement>();

	let completo = $derived(
		completada !== null && recorrido !== null && completoTodo(completada, recorrido),
	);
	let celebra = $derived(completo && hayMovimiento());
	let celebrando = $state(false);
	let avisoFestejo = false;

	$effect.pre(() => {
		if (celebra) celebrando = true;
	});

	$effect(() => {
		if (sugerencias === null || sugerencias === undefined || avisoFestejo) return;
		avisoFestejo = true;
		if (!completo || !anunciosDeGestosActivados() || sugerencias.length > 0) return;
		avisarSesion(M.kin.festeja, { turno: 'espera' });
	});

	const montaje = performance.now();
	let tomaCelebracion: TomaKin | null | undefined;
	let cierreProgramado = false;

	$effect(() => {
		const cierre = sonido;
		if (tomaCelebracion === undefined) {
			tomaCelebracion = completo && sonidoEncendido('kin-celebra-sesion')
				? elegirToma('kin-celebra-sesion')
				: null;
			if (tomaCelebracion !== null) {
				const inicio = Math.max(0, LLEGADA_MS - tomaCelebracion.duracion * 1000);
				setTimeout(
					() => sonar('kin-celebra-sesion', tomaCelebracion!),
					Math.max(0, inicio - (performance.now() - montaje)),
				);
			}
		}
		if (cierreProgramado || cierre === null) return;
		cierreProgramado = true;
		const transcurrido = performance.now() - montaje;
		const inmediato = !completo || (!celebra && tomaCelebracion === null);
		setTimeout(() => sonar(cierre!), inmediato ? 0 : Math.max(0, LLEGADA_MS - transcurrido));
	});

	// Distingue la sugerencia de repeticiones de la de variante.
	function esReps(sug: SugerenciaProgresion): sug is SugerenciaReps {
		return 'nuevo_valor' in sug;
	}

	async function aceptarSugerencia(): Promise<void> {
		const lista = sugerencias;
		if (!lista || !objetivo) return;
		const actual = lista[indiceSugerencia];
		if (!actual) return;
		aplicandoSugerencia = true;
		errorSugerencia = null;
		try {
			if (esReps(actual)) {
				// Subida o bajada dentro del rango (ALG-12/13 en rango):
				// se guarda el número aceptado, sin cambiar de variante.
				const previo = await obtenerEstado(actual.ejercicio.id);
				const series =
					previo?.series_objetivo ??
					completada?.ejercicios.find((e) => e.ejercicio_id === actual.ejercicio.id)
						?.series_planificadas ??
					parametrosDeObjetivo(objetivo).series_por_ejercicio;
			await guardarEstado(
				estadoConRepsObjetivo(previo, actual.ejercicio.id, series, actual.nuevo_valor),
			);
			anunciarPolite(M.sesion.anuncioProgresionAplicada(actual.ejercicio.nombre));
			sonar(actual.sentido === 'bajar' ? 'listo' : 'logro');
			avanzarSugerencia();
			return;
			}
			// Bajar sigue `regresion_id` (ALG-13) y subir `progresion_id`
			// (ALG-12): el resto del cierre es el mismo.
			const resultado =
				actual.sentido === 'bajar'
					? retroceder(actual.ejercicio, [...obtenerCatalogo()], objetivo)
					: progresar(actual.ejercicio, [...obtenerCatalogo()], objetivo);
			if (resultado.tipo !== 'cambio') {
				const msg = M.sesion.sugerenciaProgresionError;
				errorSugerencia = msg;
				anunciarAssertive(msg);
				return;
			}
		await cambiarVarianteActual(resultado.estado_nuevo);
		anunciarPolite(M.sesion.anuncioProgresionAplicada(resultado.destino.nombre));
		sonar(actual.sentido === 'bajar' ? 'listo' : 'logro');
		avanzarSugerencia();
		} catch (e) {
			const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
			errorSugerencia = textoDeError(e, code);
			anunciarError(code);
		} finally {
			aplicandoSugerencia = false;
		}
	}

	// La sugerencia ya trae el destino: la pregunta lo nombra sin
	// recalcular la variante ni leer el catálogo de nuevo.
	function nombreDestino(sug: SugerenciaVariante): string {
		return obtenerEjercicio(sug.destino_id)?.nombre ?? '';
	}

	function rechazarSugerencia(): void {
		avanzarSugerencia();
	}

	function avanzarSugerencia(): void {
		if (!sugerencias) return;
		indiceSugerencia = indiceSugerencia + 1;
	}

	$effect(() => {
		void completada;
		if (refCierre) enfocarPrincipal(refCierre);
	});

	$effect(() => {
		void sugerencias;
		void indiceSugerencia;
		if (sugerencias && sugerencias.length > indiceSugerencia) {
			const actual = sugerencias[indiceSugerencia];
			enfocarPrincipal(refTituloSugerencia);
			anunciarPolite(
				actual.sentido === 'bajar'
					? M.sesion.anuncioRegresion(actual.ejercicio.nombre)
					: M.sesion.anuncioSugerencia(actual.ejercicio.nombre),
			);
		}
	});

	// Cero series completadas = no se entrenó ese ejercicio (dolor antes de
	// la primera serie, dolor.ts registrarZonasDolor): no entra al resumen
	// de "hechos". El dato no se pierde, sigue en completada.ejercicios;
	// el reporte de dolor ya se ve en el bloqueo inmediato y en Progreso.
	let resumenEjercicios = $derived(
		completada
			? completada.ejercicios
					.filter((e) => e.series_completadas > 0)
					.map((e) => obtenerEjercicio(e.ejercicio_id)?.nombre ?? e.ejercicio_id)
			: [],
	);

	let totalSeries = $derived(recorrido?.reduce((n, grupo) => n + grupo.length, 0) ?? 0);
	let hechasSeries = $derived(
		recorrido?.reduce((n, grupo) => n + grupo.filter((e) => e === 'hecha').length, 0) ?? 0,
	);
</script>

<!-- Va antes del chequeo de sesión: cerrar() deja el store en null
     a propósito y acá se muestra la SesionCompletada local. -->
{#if cerrando}
	<p>{M.sesion.cerrando}</p>
{:else if errorCerrar !== null}
	<Card>
		<p class="text-error">{errorCerrar}</p>
		<div class="mt-6">
			<Boton variante="primario" onclick={onReintentar}>{M.sesion.botonVolverIntentar}</Boton>
		</div>
	</Card>
{:else if completada !== null}
	{@const completadaLograda = !completada.cancelada_por_dolor}
	<h1 tabindex="-1" bind:this={refCierre}>
		{completadaLograda ? M.sesion.anuncioSesionCompletada : M.sesion.anuncioSesionCancelada}
	</h1>
	{#if completadaLograda && recorrido !== null}
		<Tarima>
			{#if completo}
				<div
					class="kin-cierre"
					data-kin-cierre="festejo"
					role="img"
					aria-label={M.kin.ariaCierre}
				>
					<FiguraEjercicio id={CALI_FESTEJO_ID} tamano="9rem" encuadrar cuadroFijo={CUADRO_FESTEJO} />
				</div>
			{/if}
			{#if !celebrando}
				<Pavimento grupos={recorrido} />
			{/if}
		</Tarima>
	{/if}
	<Card>
		<p class="text-lg font-semibold font-mono tabular-nums text-text-primary">
			{M.sesion.duracionCierre(
				capitalizar(formatearDuracionSesion(completada.duracion_minutos)),
				hechasSeries,
				totalSeries,
			)}
		</p>

		<h2 class="text-text-primary mt-4">{M.sesion.ejerciciosHechosTitulo}</h2>
		<ul class="m-0 p-0 list-none flex flex-col gap-1">
			{#each resumenEjercicios as nombre, i (i)}
				<li class="text-text-primary">{nombre}</li>
			{/each}
		</ul>

		{#if rachaCierre !== null && progresoCierre !== null}
			{@const cerroLaSemana = progresoCierre.meta > 0 && progresoCierre.hechas === progresoCierre.meta}
			{@const yaEstabaCompleta = progresoCierre.meta > 0 && progresoCierre.hechas > progresoCierre.meta}
			<div class="mt-4">
				{#if cerroLaSemana}
					<p class="tabular-nums text-text-primary m-0">{M.sesion.rachaCierreSemanaCompleta(rachaCierre)}</p>
				{:else if yaEstabaCompleta}
					<p class="tabular-nums text-text-secondary m-0">{M.sesion.rachaCierre(rachaCierre)}</p>
				{:else}
					<p class="tabular-nums text-text-secondary m-0">{M.sesion.progresoCierre(progresoCierre.hechas, progresoCierre.meta)}</p>
				{/if}
			</div>
		{/if}

		{#if vistaPreviaCierre !== null}
			<div class="mt-4 pt-4 border-t border-border">
				<h2 class="text-text-primary mt-0">{M.sesion.proximaSesionTitulo}</h2>
				<p class="text-text-primary m-0">
					{etiquetaTipoSesion(vistaPreviaCierre.tipo)}, {vistaPreviaCierre.plan.length} ejercicios
				</p>
			</div>
		{/if}
	</Card>

	{#if sugerencias && sugerencias.length > indiceSugerencia}
		<!-- Una sugerencia a la vez. Al agotarse la lista, este bloque
		     desaparece y queda el "Continuar" del cierre normal. -->
		{@const sug = sugerencias[indiceSugerencia]}
		<Card>
			<h2 tabindex="-1" bind:this={refTituloSugerencia} class="m-0">
				{esReps(sug)
					? sug.sentido === 'bajar'
						? M.sesion.sugerenciaRepsBajarTitulo
						: M.sesion.sugerenciaRepsSubirTitulo
					: sug.sentido === 'bajar'
						? M.sesion.sugerenciaRegresionTitulo
						: M.sesion.sugerenciaProgresionTitulo}
			</h2>
			<p class="text-text-primary mt-2">
				{esReps(sug)
					? sug.sentido === 'bajar'
						? M.sesion.sugerenciaRepsBajarPregunta(sug.ejercicio.nombre, sug.valor_actual, sug.nuevo_valor, sug.unidad)
						: M.sesion.sugerenciaRepsSubirPregunta(sug.ejercicio.nombre, sug.valor_actual, sug.nuevo_valor, sug.unidad)
					: sug.sentido === 'bajar'
						? M.sesion.sugerenciaRegresionPregunta(sug.ejercicio.nombre, nombreDestino(sug))
						: M.sesion.sugerenciaProgresionPregunta(sug.ejercicio.nombre, nombreDestino(sug))}
			</p>
			{#if errorSugerencia !== null}
				<p class="text-error mt-2">{errorSugerencia}</p>
			{/if}
		</Card>
		<BarraAccion>
			{#snippet primaria()}
				<Boton variante="primario" tamano="grande" onclick={aceptarSugerencia} deshabilitado={aplicandoSugerencia} silencioso>
					{sug.sentido === 'bajar'
						? M.sesion.sugerenciaRegresionBotonSi
						: M.sesion.sugerenciaProgresionBotonSi}
				</Boton>
			{/snippet}
			{#snippet secundaria()}
				<Boton variante="secundario" onclick={rechazarSugerencia} deshabilitado={aplicandoSugerencia}>
					{esReps(sug) ? M.sesion.sugerenciaRepsBotonNo : M.sesion.sugerenciaProgresionBotonNo}
				</Boton>
			{/snippet}
		</BarraAccion>
	{:else}
		<BarraAccion>
			{#snippet primaria()}
				<!-- En CIERRE la acción inferior es "Continuar". El BotonVolver
				     superior no se muestra: un segundo control al mismo destino
				     competiría con esta acción. -->
				<Boton variante="primario" tamano="grande" onclick={() => goto(resolve('/'))}>{M.sesion.botonContinuar}</Boton>
			{/snippet}
		</BarraAccion>
	{/if}
	{#if celebrando}
		<CelebracionKin alTerminar={() => (celebrando = false)} />
	{/if}
{/if}

<style>
	.kin-cierre {
		display: flex;
		justify-content: center;
		line-height: 0;
		position: relative;
		z-index: 1;
		/* El piso girado deja aire arriba: los pies bajan al borde de atrás. */
		margin-bottom: -28px;
	}
</style>
