<script lang="ts">
	// Historial: una fila por sesión abre su pantalla (/progreso/[id]).
	// El detalle va aparte para que el lector no pierda la referencia
	// entre las filas de una lista larga.
	import { tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirHistorial, suscribirHistorialDolor } from '$lib/db/consultas';
	import type { Perfil, SesionCompletada, RegistroDolor } from '$lib/motor/schema';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import {
		registrarOrigenDetalle,
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { calcularRacha, calcularMejorRacha } from '$lib/motor/racha';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { situacionProgreso } from '$lib/kin/situacion-progreso';
	import { escenaDeProgreso } from '$lib/kin/escenas-de-pestanas';
	import { memoriaDeKin } from '$lib/kin/memoria';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { M } from '$lib/mensajes/ui';
	import { idDeGesto } from '$lib/figuras/gestos-kin';
	import { formatearFechaHistorial, formatearHora } from '$lib/mensajes/formato';
	import { etiquetaTipoSesion, etiquetaZona } from '$lib/catalogo/etiquetas';
	import { estadoDeLaSemana, type EstadoSemana } from '$lib/ui/progreso-semanal';
	import { semanasDelHistorial } from '$lib/ui/semanas-del-historial';
	import Card from '$lib/components/Card.svelte';
	import Dato from '$lib/components/Dato.svelte';
	import MarcasSemana from '$lib/components/MarcasSemana.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import EscenarioKin from '$lib/components/EscenarioKin.svelte';

	// Valor de datos del evento de dolor; la etiqueta visible vive en M.
	const ESTADO_EVENTO_BLOQUEADO = 'bloqueado';
	// Dos años de sesiones pintadas de una vez duplican lo que tarda en abrir.
	const SEMANAS_POR_TANDA = 8;
	let semanasALaVista = $state(SEMANAS_POR_TANDA);
	let paginasConsejo = $state<{ texto: string; gesto?: string }[]>([]);

	let conKin = $state(kinSeMuestra());
	let heading = $state<HTMLElement>();
	let errorLectura = $state<string | null>(null);

	// Lecturas reactivas de Dexie (ADR-0006), mismo patrón del dashboard.
	// obtenerHistorial y obtenerHistorialDolor ya devuelven más reciente
	// primero (orderBy fecha reverse en la capa db).
	let perfil = $state<Perfil | null | undefined>(undefined);
	let historial = $state<SesionCompletada[] | undefined>(undefined);
	let eventosDolor = $state<RegistroDolor[] | undefined>(undefined);

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(mensaje) => { errorLectura = mensaje; },
		);
	});

	$effect(() => {
		return suscribirHistorial(
			(v) => { historial = v; },
			(mensaje) => { errorLectura = mensaje; },
		);
	});

	$effect(() => {
		return suscribirHistorialDolor(
			(v) => { eventosDolor = v; },
			(mensaje) => { errorLectura = mensaje; },
		);
	});

	// Con origen, el foco espera a que la fila esté pintada y no pasa
	// antes por el título. El origen se lee sin seguimiento: limpiarlo al
	// restaurar el foco no debe re-ejecutar el efecto y arrebatárselo.
	$effect(() => {
		const id = untrack(() => leerOrigenDetalle('progreso'));
		if (id !== null) {
			if (perfil === undefined || historial === undefined || eventosDolor === undefined) return;
			let cancelado = false;
			const semanaDeOrigen = semanas.findIndex((s) => s.sesiones.some((x) => x.id === id));
			semanasALaVista = Math.max(SEMANAS_POR_TANDA, semanaDeOrigen + 1);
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
	let ahora = $derived(Date.now());
	let estadoSemana = $derived(
		perfil && historial ? estadoDeLaSemana(historial, perfil.dias_semana, ahora) : null,
	);
	let semanas = $derived(
		perfil && historial ? semanasDelHistorial(historial, perfil.dias_semana) : [],
	);
	let racha = $derived(
		perfil && historial ? calcularRacha(historial, perfil.dias_semana, ahora) : 0,
	);
	let mejorRacha = $derived(
		perfil && historial ? calcularMejorRacha(historial, perfil.dias_semana, ahora) : 0,
	);
	let memoria = $derived(perfil && historial
		? memoriaDeKin({
			perfil,
			historial: [...historial],
			ahora,
			nombreDeEjercicio: (id) => obtenerEjercicio(id)?.nombre,
		})
		: null);
	let escenaKin = $derived(perfil && historial && memoria
		? escenaDeProgreso(
			situacionProgreso(historial, perfil.dias_semana, ahora),
			memoria,
		)
		: null);
	$effect(() => {
		if (perfil === null || perfil === undefined) return;
		if (untrack(() => paginasConsejo.length === 0)) {
			const nombre = perfil.nombre;
			untrack(() => {
				paginasConsejo = M.consejos.paginas.progreso(nombre).map((texto, i) =>
					i === 1 ? { texto, gesto: idDeGesto('pie', 'musculos') } : { texto }
				);
			});
		}
	});

	function textoEstado(estado: EstadoSemana, faltan: number): string {
		return estado === 'completa' ? M.progreso.semanaCompleta
			: estado === 'perdida' ? M.progreso.semanaPerdida
			: M.progreso.faltanDias(faltan);
	}

	function nombreDe(ejercicio_id: string): string {
		return obtenerEjercicio(ejercicio_id)?.nombre ?? M.progreso.ejercicioNoDisponible;
	}

	function fechaEnPalabras(fecha: number): string {
		return formatearFechaHistorial(fecha, Date.now());
	}

	async function verSemanasAnteriores(): Promise<void> {
		const primeraNueva = semanas[semanasALaVista];
		semanasALaVista += SEMANAS_POR_TANDA;
		await tick();
		document.getElementById(`semana-${primeraNueva?.inicio}`)?.focus();
	}

	function abrir(sesion: SesionCompletada): void {
		registrarOrigenDetalle(sesion.id, 'progreso');
		goto(resolve('/progreso/[id]', { id: sesion.id }));
	}
</script>

<svelte:head><title>{M.progreso.titulo}</title></svelte:head>
<h1 tabindex="-1" bind:this={heading}>{M.progreso.titulo}</h1>

{#if errorLectura !== null || perfil === undefined || historial === undefined || eventosDolor === undefined}
	<EstadoLectura error={errorLectura} cargando={M.progreso.cargando} />
{:else}
	{#if conKin && escenaKin}
		<EscenarioKin escena={escenaKin} />
	{/if}
	<div class="space-y-4">
		{#if historial.length === 0}
			{#if !conKin}
				<p>{M.progreso.sinSesiones}</p>
			{/if}
			<Boton variante="primario" tamano="grande" onclick={() => goto(resolve('/sesion'))}>{M.progreso.botonIniciarPrimeraSesion}</Boton>
		{:else if perfil}
			{@const semana = estadoSemana!}
			{@const fraseRacha = M.progreso.rachaSemanas(racha)}
			{@const [cifraRacha, ...restoRacha] = fraseRacha.split(' ')}
			<Card titulo={M.progreso.semanaTitulo}>
				<p class="sr-only">{M.progreso.diasEntrenados(semana.hechas, semana.meta)}</p>
				<p aria-hidden="true" class="m-0 mb-3 flex items-baseline gap-2"><span class="text-6xl font-extrabold tabular-nums leading-none">{semana.hechas}</span><span class="font-semibold">{M.progreso.diasDeMeta(semana.hechas, semana.meta)}</span></p>
				<MarcasSemana hechas={semana.hechas} meta={semana.meta} />
				<p class="m-0 mt-3">{textoEstado(semana.estado, semana.faltan)}</p>
				{#if semana.diaRepetido && semana.estado !== 'completa'}
					<p class="m-0 mt-2">{M.progreso.diaRepetido}</p>
				{/if}
			</Card>

			<Card titulo={M.progreso.rachaTitulo}>
				<p class="m-0">
					<span class="sr-only">{fraseRacha}</span>
					<span aria-hidden="true" class="flex items-baseline gap-2.5">
						<span class="text-[2.75rem] leading-none font-extrabold tabular-nums">{cifraRacha}</span>
						<span class="font-bold">{restoRacha.join(' ')}</span>
					</span>
				</p>
				<p class="m-0 mt-2">{M.progreso.rachaExplicacion(perfil.dias_semana)}</p>
				{#if mejorRacha > racha}
					<div class="border-t border-border mt-3">
						<Dato texto={M.progreso.mejorRacha(mejorRacha)} />
					</div>
				{/if}
			</Card>

			<section aria-labelledby="progreso-historial-titulo">
				<h2 id="progreso-historial-titulo">{M.progreso.historialTitulo}</h2>
				<p class="m-0">{M.progreso.completaste(totalCompletadas)}</p>
				{#each semanas.slice(0, semanasALaVista) as semanaHistorial (semanaHistorial.inicio)}
					<h3 id="semana-{semanaHistorial.inicio}" tabindex="-1" class="text-base font-semibold mt-4 mb-2">{M.progreso.tituloSemana(M.progreso.nombreSemana(semanaHistorial.inicio, ahora), semanaHistorial.dias, perfil.dias_semana, semanaHistorial.completa)}</h3>
					<ul class="list-none m-0 p-0 grupo-filas">
						{#each semanaHistorial.sesiones as sesion (sesion.id)}
							{@const fecha = fechaEnPalabras(sesion.fecha)}
							{@const tituloFila = sesion.conHora
								? M.progreso.tituloFilaConHora(fecha, formatearHora(sesion.fecha))
								: fecha}
							<li>
								<FilaEnlace
									id="fila-{sesion.id}"
									titulo={tituloFila}
									etiqueta={M.progreso.resumenSesionHistorial(tituloFila, etiquetaTipoSesion(sesion.tipo).toLowerCase(), sesion.duracion_minutos, sesion.cancelada_por_dolor)}
									detalle={M.progreso.lineaTipoDuracion(etiquetaTipoSesion(sesion.tipo), sesion.duracion_minutos, sesion.cancelada_por_dolor)}
									numerico
									destacado
									onclick={() => abrir(sesion)}
								/>
							</li>
						{/each}
					</ul>
				{/each}
				{#if semanas.length > semanasALaVista}
					<div class="mt-4">
						<Boton variante="secundario" onclick={verSemanasAnteriores}>{M.progreso.botonSemanasAnteriores}</Boton>
					</div>
				{/if}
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
	{#if perfil !== undefined && perfil !== null}
		<ConsejoPrimeraVez
			id="progreso"
			titulo={M.consejos.titulo.progreso}
			paginas={paginasConsejo}
			textoFinal={M.consejos.entendido}
			hayPerfil
		/>
	{/if}
{/if}
