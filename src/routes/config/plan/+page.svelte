<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirEstados, suscribirHistorial } from '$lib/db/consultas';
	import { actualizarPerfil } from '$lib/db/perfil';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { CODIGO_ESCRITURA_FALLIDA } from '$lib/errores/mensajes';
	import { textoDeError } from '$lib/errores/texto';
	import {
		DIAS_POR_SEMANA,
		MINUTOS_POR_SESION,
		type EstadoEjercicio,
		type Perfil,
		type SesionCompletada
	} from '$lib/motor/schema';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerVistaPrevia, redondearMinutos } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { etiquetaObjetivo } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';

	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let estados = $state<EstadoEjercicio[] | null>(null);
	let historial = $state<SesionCompletada[] | null>(null);

	function volver() {
		goto(resolve('/config'));
	}

	// Ventana de opciones de días y duración: elegir aplica al instante
	// y cierra; el Atrás del sistema la cierra sin cambiar nada (el
	// Modal atiende 'volveratras'). El foco vuelve a la fila elegida.
	const ID_TITULO_VENTANA = 'titulo-ventana-disponibilidad';

	let ventana: 'dias' | 'duracion' | null = $state(null);
	let diasElegidos = $state<string | null>(null);
	let duracionElegida = $state<string | null>(null);
	let errorDisponibilidad = $state<string | null>(null);
	let filaDias = $state<HTMLElement>();
	let filaDuracion = $state<HTMLElement>();

	function abrirDisponibilidad(cual: 'dias' | 'duracion') {
		if (perfil === null || perfil === undefined) return;
		errorDisponibilidad = null;
		if (cual === 'dias') diasElegidos = String(perfil.dias_semana);
		else duracionElegida = String(perfil.duracion_sesion_min);
		ventana = cual;
	}

	function cerrarDisponibilidad() {
		ventana = null;
	}

	$effect(() => {
		const elegidos = diasElegidos;
		if (ventana !== 'dias' || elegidos === null || perfil === null || perfil === undefined) return;
		if (Number(elegidos) === perfil.dias_semana) return;
		void aplicarDias(Number(elegidos));
	});

	$effect(() => {
		const elegida = duracionElegida;
		if (ventana !== 'duracion' || elegida === null || perfil === null || perfil === undefined) return;
		if (Number(elegida) === perfil.duracion_sesion_min) return;
		void aplicarDuracion(Number(elegida));
	});

	async function aplicarDias(dias: number) {
		errorDisponibilidad = null;
		try {
			await actualizarPerfil({ dias_semana: dias });
			avisar(M.configuracion.disponibilidad.avisoDias(dias), 'exito');
			ventana = null;
			await tick();
			filaDias?.focus();
		} catch (e) {
			errorDisponibilidad = textoDeError(e, CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorDisponibilidad);
		}
	}

	async function aplicarDuracion(minutos: number) {
		errorDisponibilidad = null;
		try {
			await actualizarPerfil({ duracion_sesion_min: minutos });
			avisar(M.configuracion.disponibilidad.avisoDuracion(minutos), 'exito');
			ventana = null;
			await tick();
			filaDuracion?.focus();
		} catch (e) {
			errorDisponibilidad = textoDeError(e, CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorDisponibilidad);
		}
	}

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; }
		);
	});

	$effect(() => {
		return suscribirEstados(
			(v) => { estados = v; },
			() => { estados = []; },
		);
	});

	$effect(() => {
		return suscribirHistorial(
			(v) => { historial = v; },
			() => { historial = []; },
		);
	});

	const descripcionesDuracion = $derived.by(() => {
		if (perfil === null || perfil === undefined) return {} as Record<number, string>;
		if (estados === null || historial === null) {
			return {} as Record<number, string>;
		}
		const catalogo = [...obtenerCatalogo()];
		const descripciones: Record<number, string> = {};
		for (const minutos of MINUTOS_POR_SESION) {
			const vista = obtenerVistaPrevia(
				{ ...perfil, duracion_sesion_min: minutos },
				estados,
				historial[0] ?? null,
				catalogo,
				segundosParaEstimar(),
			);
			descripciones[minutos] = M.configuracion.disponibilidad.descripcionDuracion(
				redondearMinutos(vista.duracionEstimadaSeg),
			);
		}
		return descripciones;
	});

	function opcionDeDuracion(minutos: number) {
		const descripcion = descripcionesDuracion[minutos];
		return {
			valor: String(minutos),
			etiqueta: M.configuracion.disponibilidad.opcionDuracion(minutos),
			...(descripcion === undefined ? {} : { descripcion }),
		};
	}

	$effect(() => {
		enfocarPrincipal(heading);
	});
</script>

<svelte:head><title>{M.configuracion.indice.plan.titulo}</title></svelte:head>

{#if errorLectura !== null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.plan.titulo}</h1>
	</Cabecera>
	<p>{errorLectura}</p>
{:else if perfil === undefined}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.plan.titulo}</h1>
	</Cabecera>
	<p>{M.configuracion.indice.cargando}</p>
{:else if perfil === null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.plan.titulo}</h1>
	</Cabecera>
	<p>{M.configuracion.indice.cargando}</p>
{:else}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.plan.titulo}</h1>
	</Cabecera>

	<div class="mt-4 grupo-filas">
		<FilaEnlace
			titulo={M.configuracion.indice.plan.objetivo}
			etiqueta={M.configuracion.indice.plan.objetivoFila(etiquetaObjetivo(perfil.objetivo))}
			valor={etiquetaObjetivo(perfil.objetivo)}
			onclick={() => goto(resolve('/config/objetivo'))}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.plan.diasPorSemana}
			etiqueta={M.configuracion.indice.plan.diasFila(perfil.dias_semana)}
			valor={String(perfil.dias_semana)}
			numerico
			bind:elemento={filaDias}
			onclick={() => abrirDisponibilidad('dias')}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.plan.duracion}
			etiqueta={M.configuracion.indice.plan.duracionFila(perfil.duracion_sesion_min)}
			valor={M.configuracion.indice.plan.duracionCorta(perfil.duracion_sesion_min)}
			numerico
			bind:elemento={filaDuracion}
			onclick={() => abrirDisponibilidad('duracion')}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.plan.tusDatos}
			onclick={() => goto(resolve('/config/datos'))}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.plan.equipo}
			etiqueta={M.perfil.resumen.equipo(perfil.tiene_anclaje)}
			valor={M.configuracion.indice.plan.equipoValor(perfil.tiene_anclaje)}
			onclick={() => goto(resolve('/config/equipamiento'))}
		/>
		<FilaEnlace
			titulo={M.configuracion.indice.tuEvaluacion.volverAHacerEvaluacion}
			onclick={() => goto(resolve('/config/rehacer'))}
		/>
	</div>

	<Modal
		abierto={ventana !== null}
		titulo={ventana === 'duracion' ? M.configuracion.disponibilidad.duracionSesion : M.configuracion.disponibilidad.eligeLosDias}
		idTitulo={ID_TITULO_VENTANA}
		alCerrar={cerrarDisponibilidad}
	>
		{#if ventana === 'dias' && diasElegidos !== null}
			<GrupoSeleccion
				primero
				etiquetadoPor={ID_TITULO_VENTANA}
				nombre="dias-config"
				opciones={DIAS_POR_SEMANA.map((d) => ({ valor: String(d), etiqueta: M.configuracion.disponibilidad.opcionDias(d) }))}
				bind:valor={diasElegidos}
				id="grupo-dias-config"
			/>
		{:else if ventana === 'duracion' && duracionElegida !== null}
			<GrupoSeleccion
				primero
				etiquetadoPor={ID_TITULO_VENTANA}
				nombre="duracion-config"
				opciones={MINUTOS_POR_SESION.map(opcionDeDuracion)}
				bind:valor={duracionElegida}
				id="grupo-duracion-config"
			/>
		{/if}
		{#if errorDisponibilidad !== null}
			<p>{errorDisponibilidad}</p>
		{/if}
	</Modal>
{/if}
