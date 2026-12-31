<script module lang="ts">
	const situacionesYaSaludadas: string[] = [];
</script>

<script lang="ts">
	import { liveQuery } from 'dexie';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { obtenerEstadosTodos, marcarResuelto, reprogramarRevision, PREFIJO_RAZON_DOLOR } from '$lib/db/estado';
	import { obtenerHistorial, obtenerUltimaSesion } from '$lib/db/sesiones';
	import { obtenerSesionEnCurso } from '$lib/db/sesion-en-curso';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { CALI_REPOSO_ID } from '$lib/figuras/poses-cali';
	import { sonar } from '$lib/sonido/reproducir';
	import { anunciarError } from '$lib/errores/anunciar';
	import { obtenerVistaPrevia, redondearMinutos } from '$lib/motor/vista-previa';
	import { bloqueosVencidos } from '$lib/motor/dolor';
	import { calcularRacha } from '$lib/motor/racha';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { etiquetaTipoSesion, etiquetaPatron } from '$lib/catalogo/etiquetas';
	import { contarProgresoSemana } from '$lib/ui/progreso-semanal';
	import { entrenoHoy, fraseDeKin, situacionDeKin } from '$lib/kin/situacion';
	import { tocaMostrar } from '$lib/consejos-primera-vez/consejos';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import Card from '$lib/components/Card.svelte';
	import EscenarioCali from '$lib/components/EscenarioCali.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import TramoGuia from '$lib/components/iconos/TramoGuia.svelte';
	import Calendario from '$lib/components/iconos/Calendario.svelte';
	import Guia from '$lib/components/Guia.svelte';
	import type { EstadoSerie } from '$lib/sesion/recorrido';
	import { numeroSemana } from './semana';

	const DIA_MS = 86_400_000;

	let heading = $state<HTMLElement>();
	let perfil = $state<Awaited<ReturnType<typeof obtenerPerfil>> | null | undefined>(undefined);
	let estados = $state<Awaited<ReturnType<typeof obtenerEstadosTodos>> | undefined>(undefined);
	let historial = $state<Awaited<ReturnType<typeof obtenerHistorial>> | undefined>(undefined);
	// null = 'sin sesiones' (convención de obtenerVistaPrevia); undefined = cargando.
	// Sin el mapeo v ?? null, un usuario nuevo (tabla vacía) queda en
	// 'Cargando...' para siempre: la query emite undefined, igual al inicial.
	let ultimaSesion = $state<Awaited<ReturnType<typeof obtenerUltimaSesion>> | null | undefined>(undefined);
	let pospuestoLocal = $state<boolean>(false);
	let recomendacionMedica = $state<boolean>(false);
	let cargando = $state(false);
	// Aviso de sesión sin terminar: se consulta UNA vez al entrar, como
	// el respaldo de /sesion. La marca de tiempo es la misma Date.now()
	// que usa el resto de la pantalla.
	let sesionGuardada = $state<Awaited<ReturnType<typeof obtenerSesionEnCurso>> | undefined>(undefined);
	$effect(() => {
		obtenerSesionEnCurso(Date.now()).then(
			(r) => { sesionGuardada = r; },
			() => { sesionGuardada = null; },
		);
	});
	let sesionEnCurso = $derived(sesionGuardada != null);
	let consejoActual = $state<'inicio' | 'primer-entrenamiento' | null>(null);
	let claveConsejo = $state(0);

	const PAGINAS_INICIO = M.consejos.paginas.inicio.map((texto) => ({ texto }));
	const PAGINAS_PRIMERO = M.consejos.paginas.primerEntrenamiento.map((texto) => ({ texto }));

	$effect(() => {
		if (consejoActual !== null || perfil === undefined || perfil === null) return;
		if (tocaMostrar('inicio', true)) {
			consejoActual = 'inicio';
			claveConsejo += 1;
		}
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerPerfil()).subscribe({
			next: (v) => { perfil = v ?? null; },
			error: (e) => { anunciarError('ERR-DB-READ', e); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerEstadosTodos()).subscribe({
			next: (v) => { estados = v; },
			error: (e) => { anunciarError('ERR-DB-READ', e); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerHistorial()).subscribe({
			next: (v) => { historial = v; },
			error: (e) => { anunciarError('ERR-DB-READ', e); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerUltimaSesion()).subscribe({
			next: (v) => { ultimaSesion = v ?? null; },
			error: (e) => { anunciarError('ERR-DB-READ', e); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	let vistaPrevia = $derived(
		perfil && estados && historial && ultimaSesion !== undefined
			? obtenerVistaPrevia(perfil, estados, historial, ultimaSesion, [...obtenerCatalogo()], Date.now())
			: undefined,
	);
	let vencidos = $derived(estados ? bloqueosVencidos(estados, Date.now()) : []);
	let estadoCali = $derived.by<'lista' | 'en_curso' | 'descansando'>(() => {
		if (sesionEnCurso) return 'en_curso';
		return entrenoHoy(historial ?? [], Date.now()) ? 'descansando' : 'lista';
	});
	let idCali = $derived.by(() => {
		if (estadoCali === 'descansando') return CALI_REPOSO_ID;
		if (estadoCali === 'en_curso' && sesionGuardada) {
			const actual = sesionGuardada.sesion.plan[sesionGuardada.sesion.indice_ejercicio];
			if (actual) return actual.ejercicio_id;
		}
		return vistaPrevia?.plan[0]?.ejercicio_id ?? '';
	});
	let racha = $derived(perfil && historial ? calcularRacha(historial, perfil.dias_semana, Date.now()) : 0);
	let situacion = $derived(perfil && historial
		? situacionDeKin({ aMedias: sesionEnCurso, historial, diasSemana: perfil.dias_semana, ahora: Date.now() })
		: 'primera');
	let frase = $derived(fraseDeKin(situacion, { racha, ahora: Date.now() }));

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
	// El sufijo con el nombre lo arma la ruta; el módulo compone el título.
	let sufijoTitulo = $derived(perfil?.nombre ? `, ${perfil.nombre}` : '');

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
			return;
		}
		goto(resolve('/sesion'));
	}

	function terminarConsejo() {
		const consejo = consejoActual;
		consejoActual = null;
		if (consejo === 'primer-entrenamiento') goto(resolve('/sesion'));
	}
</script>

<svelte:head>
	<title>{M.inicio.titulo(sufijoTitulo)}</title>
</svelte:head>

<h1 tabindex="-1" bind:this={heading}>{M.inicio.titulo(sufijoTitulo)}</h1>

{#if perfil === undefined || estados === undefined || historial === undefined || ultimaSesion === undefined}
	<p>{M.inicio.cargando}</p>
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
					<Boton variante="primario" onclick={() => manejarResolver(bloqueado.ejercicio_id)} deshabilitado={cargando} silencioso>{M.inicio.botonSinDolor}</Boton>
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
				<EscenarioCali
					estado={estadoCali}
					id={idCali}
					nombreEjercicio={obtenerEjercicio(idCali)?.nombre}
					texto={frase}
				/>
				<section>
					<h2 class="font-semibold text-text-primary mt-0 mb-2">{M.inicio.proximaSesionTitulo}</h2>
					<p class="m-0">{M.inicio.proximaSesionResumen(etiquetaTipoSesion(vistaPrevia.tipo), vistaPrevia.plan.length, minutos)}</p>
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
		{#if completadas > 0 && perfil.fecha_primera_sesion !== null}
			{@const progreso = contarProgresoSemana(historial, perfil.dias_semana, ahora)}
			<Card titulo={M.inicio.progresoTitulo}>
				<div class="flex items-center gap-2 tabular-nums">
					<Calendario />
					<p class="m-0">{M.inicio.progresoResumen(numeroSemana(perfil.fecha_primera_sesion, ahora), progreso.hechas, progreso.meta)}</p>
				</div>
				{@const dias = perfil.dias_semana}
				<Guia
					grupos={[
						Array.from({ length: dias }, (_, i): EstadoSerie =>
							i < Math.min(progreso.hechas, dias) ? 'hecha' : 'falta',
						),
					]}
					clase="justify-start mt-2"
				/>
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
				paginas={consejoActual === 'inicio' ? PAGINAS_INICIO : PAGINAS_PRIMERO}
				textoFinal={consejoActual === 'inicio' ? M.consejos.entendido : M.consejos.entendidoEmpezar}
				hayPerfil={perfil != null}
				marcarAlCerrar={consejoActual === 'inicio'}
				alCerrar={() => { consejoActual = null; }}
				alTerminar={terminarConsejo}
			/>
		{/key}
	{/if}
{/if}