<script module lang="ts">
	const situacionesYaSaludadas: string[] = [];
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirEstados, suscribirHistorial } from '$lib/db/consultas';
	import { marcarResuelto, reprogramarRevision, PREFIJO_RAZON_DOLOR } from '$lib/db/estado';
	import { obtenerSesionEnCurso } from '$lib/db/sesion-en-curso';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { KIN_REPOSO_ID } from '$lib/figuras/poses-kin';
	import { sonar } from '$lib/sonido/reproducir';
	import { anunciarError } from '$lib/errores/anunciar';
	import { textoDeError } from '$lib/errores/texto';
	import { obtenerVistaPrevia, redondearMinutos } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { bloqueosVencidos } from '$lib/motor/dolor';
	import { inicioDia } from '$lib/motor/racha';
	import { DIA_MS } from '$lib/motor/dias';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { etiquetaTipoSesion, etiquetaPatron } from '$lib/catalogo/etiquetas';
	import { contarProgresoSemana } from '$lib/ui/progreso-semanal';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { escenaDeInicio } from '$lib/kin/escena';
	import { memoriaDeKin } from '$lib/kin/memoria';
	import { entrenoHoy, fraseDeKin, situacionDeKin } from '$lib/kin/situacion';
	import { tocaMostrar } from '$lib/consejos-primera-vez/consejos';
	import { formatearDiaSemana, formatearFechaCorta } from '$lib/mensajes/formato';
	import { enMinuscula } from '$lib/ui/texto';
	import { recorrido } from '$lib/sesion/recorrido';
	import type { DatosSaludoKin, DatosRespuestasKin } from '$lib/mensajes/saludos-kin';
	import { M } from '$lib/mensajes/ui';
	import { VUELTA, textoEnInicio } from '$lib/mensajes/vuelta';
	import {
		estadoVueltaEnInicio,
		elegirCantidadCompleta,
		volverALaReducida,
	} from '$lib/sesion/vuelta-elegida';
	import Boton from '$lib/components/Boton.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import Card from '$lib/components/Card.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import EscenarioKin from '$lib/components/EscenarioKin.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import TramoGuia from '$lib/components/iconos/TramoGuia.svelte';
	import MarcasSemana from '$lib/components/MarcasSemana.svelte';
	import type { Perfil, EstadoEjercicio, SesionCompletada } from '$lib/motor/schema';

	let conKin = $state(kinSeMuestra());
	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let estados = $state<EstadoEjercicio[] | undefined>(undefined);
	let historial = $state<SesionCompletada[] | undefined>(undefined);
	let pospuestoLocal = $state<boolean>(false);
	let recomendacionMedica = $state<boolean>(false);
	let cargando = $state(false);
	let errorLectura = $state<string | null>(null);
	// Aviso de sesión sin terminar: se consulta UNA vez al entrar, como
	// el respaldo de /sesion. La marca de tiempo es la misma Date.now()
	// que usa el resto de la pantalla.
	let sesionGuardada = $state<Awaited<ReturnType<typeof obtenerSesionEnCurso>> | undefined>(undefined);
	$effect(() => {
		obtenerSesionEnCurso(Date.now()).then(
			(r) => { sesionGuardada = r; },
			(e) => { errorLectura = textoDeError(e, 'ERR-DB-READ'); },
		);
	});
	let sesionEnCurso = $derived(sesionGuardada != null);
	let consejoActual = $state<'inicio' | 'primer-entrenamiento' | null>(null);
	let claveConsejo = $state(0);

	let paginasConsejo = $state<{ texto: string }[]>([]);

	$effect(() => {
		if (consejoActual !== null || perfil === undefined || perfil === null) return;
		if (tocaMostrar('inicio', true)) {
			consejoActual = 'inicio';
			claveConsejo += 1;
			const nombre = perfil?.nombre ?? '';
			paginasConsejo = M.consejos.paginas.inicio(nombre).map((texto) => ({ texto }));
		}
	});

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; },
		);
	});

	$effect(() => {
		return suscribirEstados(
			(v) => { estados = v; },
			(m) => { errorLectura = m; },
		);
	});

	$effect(() => {
		return suscribirHistorial(
			(v) => { historial = v; },
			(m) => { errorLectura = m; },
		);
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	let eleccion = $state(0);
	let estadoVuelta = $derived(
		eleccion >= 0 && historial
			? estadoVueltaEnInicio(historial, Date.now())
			: { vuelta: null, elegida: false, antesDeVolver: false },
	);
	let vistaPrevia = $derived(
		perfil && estados && historial
			? obtenerVistaPrevia(
				perfil, estados, historial[0] ?? null, [...obtenerCatalogo()],
				segundosParaEstimar(),
				estadoVuelta.vuelta === null || estadoVuelta.elegida ? null : estadoVuelta.vuelta,
			)
			: undefined,
	);
	let textoVuelta = $derived(
		textoEnInicio(estadoVuelta.vuelta, estadoVuelta.antesDeVolver, estadoVuelta.elegida),
	);
	let vencidos = $derived(estados ? bloqueosVencidos(estados, Date.now()) : []);
	let estadoKin = $derived.by<'lista' | 'en_curso' | 'descansando'>(() => {
		if (sesionEnCurso) return 'en_curso';
		return entrenoHoy(historial ?? [], Date.now()) ? 'descansando' : 'lista';
	});
	let idKin = $derived.by(() => {
		if (estadoKin === 'descansando') return KIN_REPOSO_ID;
		if (estadoKin === 'en_curso' && sesionGuardada) {
			const actual = sesionGuardada.sesion.plan[sesionGuardada.sesion.indice_ejercicio];
			if (actual) return actual.ejercicio_id;
		}
		return vistaPrevia?.plan[0]?.ejercicio_id ?? '';
	});
	let memoria = $derived(perfil && historial
		? memoriaDeKin({
			perfil,
			historial: [...historial],
			ahora: Date.now(),
			nombreDeEjercicio: (id) => obtenerEjercicio(id)?.nombre,
		})
		: null);
	let racha = $derived(memoria?.racha ?? 0);
	let nombreEjercicio = $derived(enMinuscula(obtenerEjercicio(idKin)?.nombre ?? ''));
	let datosSaludo = $derived.by<DatosSaludoKin>(() => {
		const ahora = Date.now();
		const hora = new Date(ahora).getHours();
		const saludoTemporal = hora >= 5 && hora <= 11
			? 'Buenos días'
			: hora >= 12 && hora <= 18 ? 'Buenas tardes' : 'Buenas noches';
		const ultima = memoria?.ultimaSesion ?? null;
		const diaUltima = ultima === null ? ''
			: inicioDia(ultima) === inicioDia(ahora - DIA_MS) ? 'ayer' : formatearDiaSemana(ultima);
		const aMediasFaltan = sesionGuardada
			? recorrido(sesionGuardada.sesion, true)
				.slice(sesionGuardada.sesion.indice_ejercicio)
				.filter((filas) => filas.some((estado) => estado !== 'hecha')).length
			: 0;
		return {
			nombre: perfil?.nombre ?? '',
			ahora,
			diasSemana: perfil?.dias_semana ?? 3,
			meta: memoria?.meta ?? 3,
			hechasSemana: memoria?.hechasSemana ?? 0,
			faltanSemana: memoria?.faltanSemana ?? 3,
			racha: memoria?.racha ?? 0,
			ejercicio: nombreEjercicio,
			aMediasFaltan,
			diaUltima,
			saludoTemporal,
		};
	});
	let situacion = $derived(perfil && historial
		? situacionDeKin({ aMedias: sesionEnCurso, historial, diasSemana: perfil.dias_semana, ahora: Date.now() })
		: 'primera');
	let frase = $derived(fraseDeKin(situacion, datosSaludo));
	let datosRespuestas = $derived.by<DatosRespuestasKin>(() => ({
		nombre: perfil?.nombre ?? '',
		estado: estadoKin,
		ejercicio: nombreEjercicio,
		sesiones: memoria?.sesiones ?? 0,
		fechaPrimera: memoria?.fechaPrimeraSesion === null || memoria?.fechaPrimeraSesion === undefined
			? ''
			: formatearFechaCorta(memoria.fechaPrimeraSesion, Date.now()),
		entrenoHoy: memoria?.terminoHoy ?? false,
	}));
	let escenaKin = $derived(escenaDeInicio(estadoKin, idKin, datosRespuestas));

	const montaje = performance.now();
	let risaAgendada = false;
	$effect(() => {
		const actual = situacion;
		if (risaAgendada) return;
		if (actual !== 'completoHoy' && actual !== 'volvio') return;
		if (situacionesYaSaludadas.includes(actual)) return;
		risaAgendada = true;
		situacionesYaSaludadas.push(actual);
		const id = setTimeout(
			() => sonar('kin-feliz'),
			Math.max(0, 1400 - (performance.now() - montaje)),
		);
		return () => clearTimeout(id);
	});


	async function manejarResolver(id: string) {
		cargando = true;
		try {
			await marcarResuelto(id, Date.now());
			anunciarPolite(M.inicio.anuncioEjercicioHabilitado);
			sonar('ejercicio-desbloqueado');
		} catch (e) {
			anunciarError('ERR-DB-WRITE', e);
		} finally {
			cargando = false;
		}
	}

	async function manejarReprogramar(id: string) {
		cargando = true;
		try {
			await reprogramarRevision(id, Date.now());
			anunciarPolite(M.inicio.anuncioRevisionReprogramada);
			recomendacionMedica = true;
		} catch (e) {
			anunciarError('ERR-DB-WRITE', e);
		} finally {
			cargando = false;
		}
	}

	function manejarPosponer() {
		pospuestoLocal = true;
	}

	function empezarEntrenamiento() {
		if (consejoActual !== null) return;
		if (tocaMostrar('primer-entrenamiento', true)) {
			consejoActual = 'primer-entrenamiento';
			claveConsejo += 1;
			paginasConsejo = M.consejos.paginas.primerEntrenamiento(perfil?.nombre ?? '')
				.map((texto) => ({ texto }));
			return;
		}
		goto(resolve('/sesion'));
	}

	function manejarCantidadCompleta() {
		const yaElegida = estadoVuelta.elegida;
		const actual = estadoVuelta.vuelta;
		if (yaElegida) volverALaReducida();
		else if (actual !== null) elegirCantidadCompleta(actual.ultimaAntes);
		else return;
		eleccion += 1;
		avisar(yaElegida ? VUELTA.avisoReducida : VUELTA.avisoCompleta);
	}

	function terminarConsejo() {
		const consejo = consejoActual;
		consejoActual = null;
		if (consejo === 'primer-entrenamiento') goto(resolve('/sesion'));
	}
</script>

<svelte:head>
	<title>{M.inicio.titulo}</title>
</svelte:head>

<h1 tabindex="-1" bind:this={heading}>{M.inicio.titulo}</h1>

{#if errorLectura !== null || perfil === undefined || estados === undefined || historial === undefined}
	<EstadoLectura error={errorLectura} cargando={M.inicio.cargando} />
{:else if perfil === null}
	<Boton variante="primario" onclick={() => goto(resolve('/onboarding'))}>{M.inicio.botonCompletarRegistro}</Boton>
{:else}
	{@const ahora = Date.now()}
	{@const completadas = historial.filter((s) => !s.cancelada_por_dolor).length}
	<div class="space-y-4">
		{#if vencidos.length > 0 && !pospuestoLocal}
			{@const bloqueado = vencidos[0]}
			{@const ejercicio = obtenerEjercicio(bloqueado.ejercicio_id)}
			{@const dias = bloqueado.fecha_bloqueo === null ? null : Math.floor((Date.now() - bloqueado.fecha_bloqueo) / DIA_MS)}
			<Card titulo={M.inicio.ejercicioEnPausaTitulo}>
				<p>{M.inicio.enPausa(bloqueado.razon_bloqueo?.replace(PREFIJO_RAZON_DOLOR, '') ?? M.inicio.zonaSinDetalle, ejercicio?.nombre ?? bloqueado.ejercicio_id, dias)}</p>
				<div class="flex flex-col gap-2 mt-2">
					<Boton variante="secundario" onclick={() => manejarResolver(bloqueado.ejercicio_id)} deshabilitado={cargando} silencioso>{M.inicio.botonSinDolor}</Boton>
					<Boton variante="secundario" onclick={() => manejarReprogramar(bloqueado.ejercicio_id)} deshabilitado={cargando}>{M.inicio.botonSigueMolestando}</Boton>
					<Boton variante="secundario" onclick={manejarPosponer} deshabilitado={cargando}>{M.inicio.botonLoDecidoMasTarde}</Boton>
				</div>
			</Card>
		{/if}
		{#if recomendacionMedica}
			<Card titulo={M.inicio.atencionTitulo}>
				<p>{M.inicio.atencionTexto}</p>
			</Card>
		{/if}
		<section class="flex flex-col gap-3">
			<Boton variante="primario" tamano="grande" onclick={empezarEntrenamiento}>
				{#if sesionEnCurso}
					{M.inicio.botonEmpezarEntrenamientoSesion}
				{:else}
					{M.inicio.botonEmpezarEntrenamiento}
				{/if}
			</Boton>
			{#if vistaPrevia}
				{@const minutos = redondearMinutos(vistaPrevia.duracionEstimadaSeg)}
				{#if conKin}
					<EscenarioKin escena={escenaKin} texto={frase} activa={escenaKin.espera === 'kin-baston'} />
				{/if}
				<section>
					<h2 class="font-semibold text-text-primary mt-0 mb-2">{M.inicio.proximaSesionTitulo}</h2>
					<p class="sr-only">{M.inicio.proximaSesionResumen(etiquetaTipoSesion(vistaPrevia.tipo), vistaPrevia.plan.length, minutos)}</p>
					<div aria-hidden="true" class="mb-4">
						<p class="m-0 text-lg font-semibold">{etiquetaTipoSesion(vistaPrevia.tipo)}</p>
						<div class="mt-2 flex flex-wrap gap-x-8 gap-y-3">
							<p class="m-0 flex items-baseline gap-2"><span class="text-6xl font-extrabold tabular-nums leading-none">{minutos}</span>{M.inicio.minutos(minutos)}</p>
							<p class="m-0 flex items-baseline gap-2"><span class="text-6xl font-extrabold tabular-nums leading-none">{vistaPrevia.plan.length}</span>{M.inicio.ejercicios(vistaPrevia.plan.length)}</p>
						</div>
					</div>
					{#if !sesionEnCurso && textoVuelta !== null}
						<div class="mt-2 mb-3 flex flex-col gap-3">
							<p class="m-0">{textoVuelta}</p>
							<Boton variante="secundario" onclick={manejarCantidadCompleta}>
								{estadoVuelta.elegida ? VUELTA.botonReducir : VUELTA.botonCompleta}
							</Boton>
						</div>
					{/if}
					{#if vistaPrevia.patrones_sin_pool.length > 0}
						<p>{M.inicio.patronesSinPool(vistaPrevia.patrones_sin_pool.map((p) => etiquetaPatron(p)).join(', '))}</p>
					{/if}
					{#if vistaPrevia.plan.length > 0}
						<ol>
							{#each vistaPrevia.plan as slot (slot.ejercicio_id)}
								{@const ejercicio = obtenerEjercicio(slot.ejercicio_id)}
								{#if ejercicio}
									<li class="flex items-center gap-2">
										<FiguraEjercicio id={ejercicio.id} tamano="3rem" clase="max-w-full h-auto shrink-0" />
										<span>{ejercicio.nombre}</span>
									</li>
								{/if}
							{/each}
						</ol>
					{/if}
				</section>
			{/if}
		</section>
		{#if completadas > 0}
			{@const progreso = contarProgresoSemana(historial, perfil.dias_semana, ahora)}
			<Card titulo={M.inicio.progresoTitulo}>
				<MarcasSemana hechas={progreso.hechas} meta={progreso.meta} />
				<p class="m-0 mt-3 font-bold">{M.inicio.progresoResumen(progreso.hechas, progreso.meta)}</p>
				{#if racha > 0}
					<div class="flex items-center gap-2 tabular-nums mt-3">
						<TramoGuia clase="text-text-primary" />
						<p class="m-0 font-semibold text-text-primary">{M.inicio.racha(racha)}</p>
					</div>
				{/if}
			</Card>
		{/if}
	</div>
	{#if consejoActual !== null}
		{#key claveConsejo}
			<ConsejoPrimeraVez
				id={consejoActual}
				titulo={consejoActual === 'inicio' ? M.consejos.titulo.inicio : M.consejos.titulo.primerEntrenamiento}
				paginas={paginasConsejo}
				textoFinal={consejoActual === 'inicio' ? M.consejos.entendido : M.consejos.entendidoEmpezar}
				hayPerfil={perfil != null}
				marcarAlCerrar={consejoActual === 'inicio'}
				alCerrar={() => { consejoActual = null; }}
				alTerminar={terminarConsejo}
			/>
		{/key}
	{/if}
{/if}