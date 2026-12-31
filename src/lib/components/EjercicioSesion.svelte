<script lang="ts">
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { M } from '$lib/mensajes/ui';
	import type { SesionEnCurso } from '$lib/motor/schema';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import DemostracionEjercicio from '$lib/components/DemostracionEjercicio.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import MotivosEjercicio from '$lib/components/MotivosEjercicio.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import CirculoCheque from '$lib/components/iconos/CirculoCheque.svelte';
	import FlechaDerecha from '$lib/components/iconos/FlechaDerecha.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import Informacion from '$lib/components/iconos/Informacion.svelte';
	import Alerta from '$lib/components/iconos/Alerta.svelte';
	import Saltar from '$lib/components/iconos/Saltar.svelte';
	import { avisarSesion, limpiarAvisoSesion } from '$lib/sesion/aviso-de-sesion';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { recorrido } from '$lib/sesion/recorrido';
	import { leerSegundosPorRepeticion } from '$lib/sesion/ajustes-sesion';
	import { segPorRepDe } from '$lib/sesion/entrada-piloto';
	import { esCuenta } from '$lib/sesion/cambio-de-lado';
	import { enSegundoLado } from '$lib/figuras/segundo-lado';
	import type { TipoRitmoFigura } from '$lib/figuras/ritmo-figura';
	import CuentaSesion from '$lib/components/CuentaSesion.svelte';
	import AvanceSesion from '$lib/components/AvanceSesion.svelte';

	let {
		sesion,
		onAbrirCambio,
		onReportarDolor,
		onTerminarSesion,
		onSerieTerminada,
		onCronometroParado,
	}: {
		sesion: SesionEnCurso;
		onAbrirCambio: () => void;
		onReportarDolor: () => void;
		onTerminarSesion: () => void;
		onSerieTerminada: () => void;
		onCronometroParado: (segundos: number) => void;
	} = $props();

	const ESPACIO = ' ';

	let modalAbierto = $state(false);
	let modalAnterior = false;

	let slot = $derived(sesion.plan[sesion.indice_ejercicio]);
	let ejercicio = $derived(obtenerEjercicio(slot.ejercicio_id));
	let unidad = $derived(ejercicio?.medido_en ?? 'repeticiones');
	let porLado = $derived(ejercicio?.lados === 'por-serie');
	let margen = $derived(
		slot.motivos?.some((m) => m === 'R-CAN-05' || m === 'R-CAN-08')
			? null
			: slot.rir_objetivo,
	);
	let partesObjetivo = $derived(
		M.sesion.objetivoPartes(slot.reps_objetivo, unidad, margen, porLado),
	);
	let guia = $derived(recorrido(sesion, true));
	let estado = $derived(piloto.obtenerEstado());
	let segundoLado = $derived(porLado && enSegundoLado(estado));
	let segPorRep = $derived(segPorRepDe(slot.ejercicio_id, leerSegundosPorRepeticion()));
	let libre = $derived(
		piloto.modo() === 'manual' && unidad === 'repeticiones'
			&& estado === null && !piloto.enPausa(),
	);
	let ritmoFigura = $derived<TipoRitmoFigura | null>(
		libre
			? 'libre'
			: estado === null || estado.enPausa
				? null
				: estado.accion === 'ritmo'
					? 'ritmo'
					: estado.accion === 'sostener'
						? 'sostener'
						: null,
	);
	let enCuenta = $derived(estado !== null && esCuenta(estado.accion));
	let iniciarManual = $derived(unidad === 'segundos' && piloto.modo() === 'manual' && estado === null);
	let textoBarra = $derived(
		enCuenta
			? M.sesion.botonOmitirPreparacion
			: estado !== null || !iniciarManual
				? M.sesion.botonSerieTerminada
				: M.sesion.sostenerEmpezar,
	);

	// Al entrar al ejercicio se avisa al cableado, que decide la acción con
	// los ajustes guardados. Al salir se quita la vigilancia del segundo plano.
	$effect(() => {
		piloto.entrarSiCorresponde(sesion);
		const quitarVigilancia = piloto.vigilarSegundoPlano();
		return () => quitarVigilancia();
	});

	// El foco vuelve a Reanudar cuando Modal lo devuelve, solo si quedó una
	// cuenta en pausa; si no, se deja donde lo puso el diálogo.
	$effect(() => {
		if (modalAnterior && !modalAbierto) piloto.devolverFocoReanudar();
		modalAnterior = modalAbierto;
	});

	piloto.registrarDestino({
		anunciarPausa: () => avisarSesion(M.sesion.anuncioEnPausa),
		alSostenerTerminado: (s) => onCronometroParado(s),
		alRitmoTerminado: () => onSerieTerminada(),
	});

	// Las tres ventanas pausan en silencio: el foco del diálogo habla primero.
	function abrirComoHacer(): void {
		piloto.pausar(false);
		limpiarAvisoSesion();
		modalAbierto = true;
	}

	function pausarYPedirCambio(): void {
		piloto.pausar(false);
		limpiarAvisoSesion();
		onAbrirCambio();
	}

	function pausarYPedirDolor(): void {
		piloto.pausar(false);
		limpiarAvisoSesion();
		onReportarDolor();
	}

	function pausarYPedirTerminar(): void {
		piloto.pausar(false);
		limpiarAvisoSesion();
		onTerminarSesion();
	}

	function alClicBarra(): void {
		if (piloto.toqueTardio()) return;
		if (enCuenta) piloto.omitirPreparacion();
		else if (iniciarManual) piloto.iniciarTiempo();
		else onSerieTerminada();
	}
</script>

{#key `${sesion.indice_ejercicio}-${sesion.indice_serie}`}
	<!-- El nombre del ejercicio es el h1 de la pantalla; la figura va en la
	     tarima y aquí quedan el progreso con el objetivo, sobre el fondo. -->
	<Tarima {pie} activa={!enCuenta}>
		<CuentaSesion enPausa={piloto.enPausa()} />
		<FiguraEjercicio id={slot.ejercicio_id} panel encuadrar justa tamano="15rem" ritmo={ritmoFigura} {segPorRep} {segundoLado} />
	</Tarima>
	<p class="m-0 text-xl font-bold text-text-primary">
		{M.sesion.progresoEjercicio(sesion.indice_ejercicio + 1, sesion.plan.length)},
			{M.sesion.progresoSerie(sesion.indice_serie + 1, slot.series, true)}.
	</p>
	<p class="m-0 mt-2"><span aria-hidden="true"><span>{partesObjetivo.rotulo}</span>{ESPACIO}<span class="block text-3xl font-bold cantidad-objetivo">{partesObjetivo.valor}</span>{partesObjetivo.resto === '' ? '' : ESPACIO}<span>{partesObjetivo.resto}</span></span><span class="sr-only">{M.sesion.objetivo(slot.reps_objetivo, unidad, margen, porLado)}</span></p>
	<div class="mt-6 flex flex-col gap-2">
		{#if ejercicio}
			<Boton variante="secundario" onclick={abrirComoHacer}>
				<span class="inline-flex items-center gap-2">
					<Informacion tamano="1.25em" />
					{M.sesion.botonComoHacer}
				</span>
			</Boton>
		{/if}
		<Boton variante="secundario" onclick={pausarYPedirCambio}>
			<span class="inline-flex items-center gap-2">
				<FlechaDerecha tamano="1.25em" />
				{M.sesion.botonCambiarUOmitir}
			</span>
		</Boton>
		<Boton variante="secundario" peligro onclick={pausarYPedirDolor}>
			<span class="inline-flex items-center gap-2">
				<Alerta tamano="1.25em" />
				{M.sesion.botonReportarDolor}
			</span>
		</Boton>
	</div>
	<div class="mt-6">
		<Boton variante="secundario" onclick={pausarYPedirTerminar}>
			<span class="inline-flex items-center gap-2">
				<Bandera tamano="1.25em" />
				{M.sesion.botonTerminarSesion}
			</span>
		</Boton>
	</div>
	{#if ejercicio && modalAbierto}
		<Modal abierto={modalAbierto} titulo={M.sesion.tituloComoHacer(ejercicio.nombre)} alCerrar={() => modalAbierto = false}>
			<DemostracionEjercicio id={slot.ejercicio_id} />
			<DescripcionEjercicio descripcion={ejercicio.descripcion} />
			<MotivosEjercicio motivos={slot.motivos ?? []} />
		</Modal>
	{/if}
{/key}

{#snippet pie()}
	<AvanceSesion grupos={guia} clase="mt-4" />
{/snippet}
<BarraAccion>
	{#snippet primaria()}
		<Boton id="sesion-finalizar-serie" variante="primario" tamano="grande" onclick={alClicBarra} silencioso>
			<span class="inline-flex items-center gap-2">
			{#if enCuenta}
				<Saltar tamano="1.25em" />
			{:else if !iniciarManual}
				<CirculoCheque tamano="1.25em" />
			{/if}
			{textoBarra}
			</span>
	</Boton>
	{/snippet}
</BarraAccion>

<style>
	.cantidad-objetivo {
		hyphens: auto;
	}
</style>
