<script lang="ts">
	import { avisarSesion, limpiarAvisoSesion } from '$lib/sesion/aviso-de-sesion';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { corregirUltimaSerie } from '$lib/stores/sesion.svelte';
	import { vibrar } from '$lib/haptica/vibrar';
	import { precargar, sonar } from '$lib/sonido/reproducir';
	import { tocaVozMitad } from '$lib/sonido/voces-kin';
	import { tomarSerieCerrada } from '$lib/sesion/serie-recien-cerrada';
	import { M } from '$lib/mensajes/ui';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { acompanante } from '$lib/sesion/acompanar';
	import { avisoDelDescanso, datosSiguientesDe } from '$lib/sesion/anuncios-de-serie';
	import { recorrido } from '$lib/sesion/recorrido';
	import { esDescansoEntreEjercicios, duracionDescansoPendiente } from '$lib/motor/serie';
	import type { SesionEnCurso } from '$lib/motor/schema';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import DemostracionEjercicio from '$lib/components/DemostracionEjercicio.svelte';
	import DescripcionEjercicio from '$lib/components/DescripcionEjercicio.svelte';
	import MotivosEjercicio from '$lib/components/MotivosEjercicio.svelte';
	import Tarima from '$lib/components/Tarima.svelte';
	import ContadorReps from '$lib/components/ContadorReps.svelte';
	import Temporizador from '$lib/components/Temporizador.svelte';
	import Alerta from '$lib/components/iconos/Alerta.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import Saltar from '$lib/components/iconos/Saltar.svelte';
	import Cronometro from '$lib/components/iconos/Cronometro.svelte';
	import Informacion from '$lib/components/iconos/Informacion.svelte';
	import Lapiz from '$lib/components/iconos/Lapiz.svelte';
	import AvanceSesion from '$lib/components/AvanceSesion.svelte';
	import KinDescanso from '$lib/components/KinDescanso.svelte';
	import EstallidoSerie from '$lib/components/EstallidoSerie.svelte';

	let {
		sesion,
		modoAjusteDescanso = $bindable(false),
		repsReales = $bindable(0),
		onFinDescanso,
		onAbrirReporteDolor,
		onTerminarSesion,
	}: {
		sesion: SesionEnCurso;
		modoAjusteDescanso?: boolean;
		repsReales?: number;
		onFinDescanso: () => void;
		onAbrirReporteDolor: () => void;
		onTerminarSesion: () => void;
	} = $props();

	type Id = ReturnType<typeof setTimeout>;

	let refTemporizador = $state<{ agregarSegundos: (n: number) => number } | null>(null);
	let modalAbierto = $state(false);
	let modalAnterior = false;
	let restantesDescanso = $state<number | null>(null);
	let mayorDescanso = 0;
	let mitadSonada = false;
	let primerEstado = true;
	const serieCerrada = tomarSerieCerrada(performance.now());
	let cierreSerie: Id | null = null;

	function abrirComoHacer(): void {
		piloto.pausarPorVentana();
		limpiarAvisoSesion();
		modalAbierto = true;
	}

	$effect(() => {
		if (modalAnterior && !modalAbierto) {
			piloto.reanudarPorVentana();
			piloto.devolverFocoReanudar();
		}
		modalAnterior = modalAbierto;
	});

	if (serieCerrada) {
		cierreSerie = setTimeout(() => {
			sonar('kin-celebra-serie');
			cierreSerie = null;
		}, 250);
	}
	precargar('kin-celebra-serie');
	precargar('kin-celebra-sesion');

	$effect(() => () => {
		if (cierreSerie !== null) clearTimeout(cierreSerie);
	});

	// Al volver de una ventana el Temporizador nace con la cuenta de la
	// serie en curso, guardada en el cableado mientras estuvo desmontado.
	let inicioDescanso = $derived(modoAjusteDescanso ? null : piloto.leerDescanso());

	let slot = $derived(sesion.plan[sesion.indice_ejercicio]);
	let entreEjercicios = $derived(esDescansoEntreEjercicios(sesion));
	let duracionDescanso = $derived(duracionDescansoPendiente(sesion));
	let ejercicioSiguiente = $derived(obtenerEjercicio(slot.ejercicio_id));
	let siguiente = $derived(datosSiguientesDe(sesion));
	let unidad = $derived(ejercicioSiguiente?.medido_en ?? 'repeticiones');
	// En descanso la serie recién cerrada ya está en ejecutados: no hay actual.
	let guia = $derived(recorrido(sesion, false));

	// Lo que viene tras el descanso en curso: la serie siguiente del
	// mismo ejercicio, o el final si era la última serie de la sesión
	// (no pasa en el flujo normal, pero el texto lo contempla).
	let lineaDespuesTexto = $derived.by(() => {
		const s = sesion;
		if (s === null) return '';
		const actual = s.plan[s.indice_ejercicio];
		if (!actual) return '';
		const esUltimoEjercicio = s.indice_ejercicio >= s.plan.length - 1;
		// El índice apunta a la serie que viene: no queda ninguna cuando
		// ya llegó al total del ejercicio.
		const esUltimaSerie = s.indice_serie >= actual.series;
		if (esUltimoEjercicio && esUltimaSerie) {
			return M.sesion.lineaDespues(null, 0, 0);
		}
		const nombre = obtenerEjercicio(actual.ejercicio_id)?.nombre ?? actual.ejercicio_id;
		return M.sesion.lineaDespues(nombre, s.indice_serie + 1, actual.series);
	});

	function manejarAvisoDescanso() {
		vibrar('descanso-aviso');
		if (piloto.modo() === 'manual') sonar('aviso-descanso');
	}

	function pedirTerminar(): void {
		limpiarAvisoSesion();
		onTerminarSesion();
	}

	function omitirDescanso(): void {
		if (piloto.toqueTardio()) return;
		onFinDescanso();
	}

	function manejarSumarDescanso() {
		acompanante.pausar();
		const nuevo = refTemporizador?.agregarSegundos(30);
		if (nuevo !== null && nuevo !== undefined) {
			// El Boton ya suena 'seleccion'; el anuncio dice el restante.
			avisarSesion(M.sesion.anuncioDescansoExtendido(nuevo));
		}
	}

	// El descanso que pasa directo a la serie prepara su entrada con el
	// barrido; sumar tiempo lo calla desde manejarSumarDescanso.
	function alEstadoDescanso(restantes: number, corridos: number): void {
		restantesDescanso = restantes;
		piloto.guardarDescanso(restantes, corridos);
		if (restantes === 4 && piloto.modo() === 'automatico' && !entreEjercicios) {
			acompanante.anticipar(4000);
		}
		if (primerEstado) {
			primerEstado = false;
			const inicio = inicioDescanso;
			mayorDescanso = Math.max(restantes, inicio?.restantes ?? duracionDescanso);
			if (inicio !== null && inicio.restantes <= Math.floor(duracionDescanso / 2)) {
				mitadSonada = true;
			}
		} else {
			mayorDescanso = Math.max(mayorDescanso, restantes);
		}
		if (!mitadSonada && tocaVozMitad(mayorDescanso, restantes)) {
			mitadSonada = true;
			sonar('kin-descanso');
		}
	}

	function confirmarCorreccionDescanso() {
		const actual = sesion?.plan[sesion.indice_ejercicio];
		const medida = obtenerEjercicio(actual?.ejercicio_id ?? '')?.medido_en ?? 'repeticiones';
		corregirUltimaSerie(repsReales, Date.now());
		avisarSesion(M.sesion.confirmacionPostSerie(repsReales, medida));
		modoAjusteDescanso = false;
	}
</script>

{#if modoAjusteDescanso}
	<p>{M.sesion.confirmacionPostSerie(repsReales, unidad)}</p>
	<ContadorReps bind:valor={repsReales} min={0} max={unidad === 'segundos' ? 600 : 99} {unidad} />
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={confirmarCorreccionDescanso}>{M.sesion.botonConfirmar}</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={() => modoAjusteDescanso = false}>{M.sesion.botonVolverDescanso}</Boton>
		{/snippet}
	</BarraAccion>
{:else}
	<Tarima {pie}>
		<div class="escena-contenedor">
			<EstallidoSerie cerrada={serieCerrada} />
			<div class="contenido">
				<div class="escena">
					<div class="kin">
						<KinDescanso
							restantes={restantesDescanso ?? duracionDescanso}
							id={ejercicioSiguiente?.id ?? slot.ejercicio_id}
						/>
					</div>
					<div class="text-center">
						{#key sesion.indice_ejercicio + '-' + sesion.indice_serie}
							<Temporizador
								bind:this={refTemporizador}
								segundos={duracionDescanso}
								anuncioDelSegundo={(total, restantes, corridos, datos) =>
									avisoDelDescanso(total, restantes, corridos, datos, entreEjercicios)}
								restantesIniciales={inicioDescanso?.restantes}
								corridosIniciales={inicioDescanso?.corridos}
								pausado={piloto.enPausa()}
								reloj={false}
								alEstado={alEstadoDescanso}
								alTerminar={onFinDescanso}
								alAviso={manejarAvisoDescanso}
								aviso_segundos={3}
								cuentaLargada={piloto.modo() === 'automatico'}
								{siguiente}
							/>
						{/key}
					</div>
				</div>
			</div>
		</div>
	</Tarima>
	<!-- Herramientas: el repaso del ejercicio que viene solo entre ejercicios,
	     luego sumar descanso, corregir cantidad y reportar dolor. -->
	<div class="mt-4 flex flex-col gap-2">
		{#if entreEjercicios && ejercicioSiguiente}
			<Boton variante="secundario" onclick={abrirComoHacer}>
				<span class="inline-flex items-center gap-2 text-left">
					<Informacion tamano="1.25em" />
					<span class="text-balance">{M.sesion.tituloComoHacer(ejercicioSiguiente.nombre)}</span>
				</span>
			</Boton>
		{/if}
		<Boton variante="secundario" onclick={manejarSumarDescanso}>
			<span class="inline-flex items-center gap-2">
				<Cronometro tamano="1.25em" />
				{M.sesion.botonSumarDescanso}
			</span>
		</Boton>
		<Boton variante="secundario" onclick={() => modoAjusteDescanso = true}>
			<span class="inline-flex items-center gap-2">
				<Lapiz tamano="1.25em" />
				{M.sesion.botonAjustarReps}
			</span>
		</Boton>
		<Boton variante="secundario" peligro onclick={onAbrirReporteDolor}>
			<span class="inline-flex items-center gap-2">
				<Alerta tamano="1.25em" />
				{M.sesion.botonReportarDolor}
			</span>
		</Boton>
	</div>
	<div class="mt-6">
		<Boton variante="secundario" onclick={pedirTerminar}>
			<span class="inline-flex items-center gap-2">
				<Bandera tamano="1.25em" />
				{M.sesion.botonTerminarSesion}
			</span>
		</Boton>
	</div>
	<BarraAccion>
		{#snippet primaria()}
			<!-- Siempre "Omitir descanso"; al llegar a 0 la sesión
			     avanza sola, no se convierte en "Continuar": ese cambio
			     de copia no se alcanzaba a ver y confundía. -->
			<Boton variante="primario" tamano="grande" onclick={omitirDescanso} silencioso>
				<span class="inline-flex items-center gap-2">
					<Saltar tamano="1.25em" />
					{M.sesion.botonSaltarDescanso}
				</span>
			</Boton>
		{/snippet}
	</BarraAccion>
	{#if entreEjercicios && ejercicioSiguiente && modalAbierto}
		<Modal abierto={modalAbierto} titulo={M.sesion.tituloComoHacer(ejercicioSiguiente.nombre)} alCerrar={() => modalAbierto = false}>
			<DemostracionEjercicio id={slot.ejercicio_id} />
			<DescripcionEjercicio descripcion={ejercicioSiguiente.descripcion} />
			<MotivosEjercicio motivos={slot.motivos ?? []} />
		</Modal>
	{/if}
{/if}

{#snippet pie()}
	<p class="m-0 mt-2 text-center text-text-secondary text-balance">{lineaDespuesTexto}</p>
	<AvanceSesion grupos={guia} clase="mt-4" />
{/snippet}

<style>
	.escena-contenedor {
		position: relative;
		margin: calc(var(--spacing) * -5) calc(var(--spacing) * -4) 0;
		padding: calc(var(--spacing) * 5) calc(var(--spacing) * 4) 0;
		overflow: hidden;
	}
	.contenido {
		position: relative;
		z-index: 1;
	}
	.escena {
		display: flex;
		flex-wrap: wrap-reverse;
		align-items: flex-start;
		justify-content: center;
		gap: 0.75rem;
	}
	.kin {
		flex: 0 1 40%;
		min-width: 3rem;
		max-width: 40%;
		line-height: 0;
	}
	.escena .text-center {
		flex: 0 0 auto;
		margin-bottom: 1.5rem;
	}
</style>
