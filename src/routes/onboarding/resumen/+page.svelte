<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { obtener, pasoPendiente, puedeVisitar, pasoAnterior } from '$lib/onboarding/estado';
	import { construirPerfil, finalizar } from '$lib/onboarding/finalizar';
	import { evaluarNivelInicial, PATRONES_POR_GRUPO } from '$lib/motor/evaluacion';
	import type { ResultadoEvaluacion, GrupoEvaluable } from '$lib/motor/evaluacion';
	import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { etiquetaTipoSesion, etiquetaZona } from '$lib/catalogo/etiquetas';
	import type { Zona } from '$lib/motor/schema';
	import { textoDeError } from '$lib/errores/texto';
	import { activar, tocaMostrar } from '$lib/consejos-primera-vez/consejos';
	import { M, formatearTiempo } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import GrupoSeleccion from '$lib/components/GrupoSeleccion.svelte';
	import KinConGlobo from '$lib/components/KinConGlobo.svelte';
	import Tarima from '$lib/components/Tarima.svelte';

	const RUTA = '/onboarding/resumen';
	const idTituloConsejos = 'consejos-titulo';
	const idDescripcionConsejos = 'consejos-descripcion';

	const GRUPOS: GrupoEvaluable[] = ['PUSH', 'PULL', 'LEGS', 'CORE'];

	let heading = $state<HTMLElement>();
	let resultado = $state<ResultadoEvaluacion | null>(null);
	let lineasPruebas = $state<string[]>([]);
	let pruebasHechas = $state(0);
	let frasesFuera = $state<string[]>([]);
	let resumenPlan = $state<string | null>(null);
	let lineaPrimeraSesion = $state<string | null>(null);
	let finalizando = $state(false);
	let errorMsg = $state<string | null>(null);
	let respuestaConsejos = $state<'si' | 'no' | null>('si');
	let consejoPrimero = $state(0);

	const OPCIONES_CONSEJOS: { valor: 'si' | 'no'; etiqueta: string }[] = [
		{ valor: 'si', etiqueta: M.onboarding.resumen.siConsejos },
		{ valor: 'no', etiqueta: M.onboarding.resumen.noConsejos }
	];

	$effect(() => {
		if (!puedeVisitar(RUTA)) {
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			goto(pasoPendiente(), { replaceState: true });
		}
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// Zonas declaradas que tocan ejercicios del grupo, en minusculas
	// para la frase ("el dolor en muñecas"). Si ninguna toca (no pasa
	// con el catálogo real), caen todas las declaradas.
	function zonasDelGrupo(
		grupo: GrupoEvaluable,
		declaradas: Zona[],
		catalogo: ReturnType<typeof obtenerCatalogo>,
	): string {
		const patrones = PATRONES_POR_GRUPO[grupo] as readonly string[];
		const tocadas: Zona[] = [];
		for (const ej of catalogo) {
			if (!patrones.includes(ej.patron)) continue;
			for (const z of ej.zonas_involucradas) {
				if (declaradas.includes(z) && !tocadas.includes(z)) tocadas.push(z);
			}
		}
		const base = tocadas.length > 0 ? tocadas : declaradas;
		return base.map((z) => etiquetaZona(z).toLowerCase()).join(', ');
	}

	function calcularEvaluacion(
		estado: ReturnType<typeof obtener>,
		ahora: number,
	): ResultadoEvaluacion {
		return evaluarNivelInicial(
			{
				reps_push: estado.reps_push!,
				reps_pull: estado.reps_pull ?? 0,
				reps_legs: estado.reps_legs!,
				segundos_core: estado.segundos_core!,
				tiene_anclaje: estado.tiene_anclaje!,
			},
			ahora,
		);
	}

	function calcularLineasPruebas(
		estado: ReturnType<typeof obtener>,
		evaluacion: ResultadoEvaluacion['evaluacion_por_patron'],
		declaradas: Zona[],
		catalogo: ReturnType<typeof obtenerCatalogo>,
	): { lineas: string[]; hechas: number } {
		const valores: Record<GrupoEvaluable, number | null> = {
			PUSH: estado.reps_push,
			PULL: estado.tiene_anclaje ? estado.reps_pull : null,
			LEGS: estado.reps_legs,
			CORE: estado.segundos_core,
		};
		const lineas: string[] = [];
		let hechas = 0;
		for (const grupo of GRUPOS) {
			const valor = valores[grupo];
			if (valor !== null) {
				hechas++;
				lineas.push(
					M.onboarding.resumen.lineaPrueba(
						grupo,
						valor,
						evaluacion[grupo],
					),
				);
			} else if (grupo === 'PULL' && !estado.tiene_anclaje) {
				lineas.push(M.onboarding.resumen.pruebaSinAnclaje);
			} else {
				lineas.push(
					M.onboarding.resumen.pruebaSalteadaDolor(
						grupo,
						zonasDelGrupo(grupo, declaradas, catalogo),
					),
				);
			}
		}
		return { lineas, hechas };
	}

	function calcularFrasesFuera(
		tieneAnclaje: ReturnType<typeof obtener>['tiene_anclaje'],
		fuera: ReturnType<typeof obtenerVistaPrevia>['patrones_fuera_del_plan'],
		declaradas: Zona[],
	): string[] {
		const frases: string[] = [];
		if (
			!tieneAnclaje &&
			fuera.some((p) => p === 'PULL_H' || p === 'PULL_V')
		) {
			frases.push(M.onboarding.resumen.fraseFueraPorAnclaje);
		}
		const restoFuera = tieneAnclaje
			? fuera
			: fuera.filter((p) => p !== 'PULL_H' && p !== 'PULL_V');
		if (declaradas.length > 0 && restoFuera.length > 0) {
			frases.push(
				M.onboarding.resumen.fraseFueraPorDolor(
					declaradas.map((z) => etiquetaZona(z).toLowerCase()).join(', '),
				),
			);
		}
		return frases;
	}

	function calcularResumenPlan(diasSemana: number, duracionMin: number): string {
		return M.onboarding.resumen.planResumen(
			diasSemana,
			formatearTiempo(duracionMin * 60),
		);
	}

	function calcularLineaPrimeraSesion(
		vista: ReturnType<typeof obtenerVistaPrevia>,
	): string | null {
		const nombres = vista.plan.map(
			(item) => obtenerEjercicio(item.ejercicio_id)?.nombre ?? item.ejercicio_id,
		);
		return nombres.length > 0
			? M.onboarding.resumen.primeraSesion(
					etiquetaTipoSesion(vista.tipo).toLowerCase(),
					nombres.join(', '),
				)
			: null;
	}

	// El nivel se recalcula en cada montaje con el estado actual: si la
	// persona volvió atrás y corrigió un dato, la re-entrada lo refleja.
	$effect(() => {
		const e = obtener();
		// Local y no `resultado`: el efecto ESCRIBE ese state y leerlo
		// acá mismo sería un loop de actualizaciones.
		const res = calcularEvaluacion(e, Date.now());
		resultado = res;
		// Estado incompleto (llegada directa): la guarda redirige; sin
		// resumen parcial que parpadee antes.
		try {
			const { perfil, omitidos } = construirPerfil(e, Date.now());
			const catalogo = [...obtenerCatalogo()];
			const declaradas = e.zonas_dolor_preexistente ?? [];
			const { lineas, hechas } = calcularLineasPruebas(e, res.evaluacion_por_patron, declaradas, catalogo);
			lineasPruebas = lineas;
			pruebasHechas = hechas;
			void omitidos;

			const vista = obtenerVistaPrevia(
				// Provisorio para la vista previa: no se persiste (el id
				// real lo pone Dexie al finalizar, como en finalizar.ts).
				{ ...perfil, id: 1 },
				[],
				null,
				catalogo,
				segundosParaEstimar(),
			);
			frasesFuera = calcularFrasesFuera(e.tiene_anclaje, vista.patrones_fuera_del_plan, declaradas);
			resumenPlan = calcularResumenPlan(e.dias_semana!, e.duracion_sesion_min!);
			lineaPrimeraSesion = calcularLineaPrimeraSesion(vista);
		} catch {
			lineasPruebas = [];
			pruebasHechas = 0;
			frasesFuera = [];
			resumenPlan = null;
			lineaPrimeraSesion = null;
		}
	});

	function atras() {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		goto(pasoAnterior('/onboarding/resumen') ?? '/onboarding/evaluacion/core');
	}

	async function persistirYIr(destino: '/sesion' | '/') {
		finalizando = true;
		errorMsg = null;
		try {
			await finalizar(obtener(), Date.now());
			goto(resolve(destino));
		} catch (e) {
			const msg = textoDeError(e, 'ERR-DB-WRITE');
			anunciarAssertive(msg);
			errorMsg = msg;
			finalizando = false;
		}
	}

	function elegirDestino(destino: '/sesion' | '/') {
		activar(respuestaConsejos === 'si');
		if (destino === '/sesion' && tocaMostrar('primer-entrenamiento', false)) {
			consejoPrimero = 1;
			return;
		}
		void persistirYIr(destino);
	}

	async function terminarPrimerEntrenamiento() {
		consejoPrimero = 0;
		await persistirYIr('/sesion');
	}
</script>

<svelte:head><title>{M.onboarding.resumen.titulo}</title></svelte:head>

<Cabecera onclick={atras}>
	<h1 tabindex="-1" bind:this={heading}>{M.onboarding.resumen.titulo}</h1>
</Cabecera>

{#if resultado}
	<div class="space-y-4">
		<Card titulo={M.onboarding.resumen.tituloNivel}>
			<p class="mt-1 text-4xl font-bold text-acento">
				{M.onboarding.resumen.nivel[resultado.nivel_global]}
			</p>
			<p class="m-0 mt-2">
				{M.onboarding.resumen.fraseNivel(pruebasHechas)}
			</p>
		</Card>

		{#if resultado.ajuste_desbalance_activo !== null}
			<Card titulo={M.onboarding.resumen.tituloPatronReforzar}>
				<p>
					{M.onboarding.resumen.patronDebil(resultado.ajuste_desbalance_activo.patron)}
				</p>
			</Card>
		{/if}

		{#if lineasPruebas.length > 0}
			<Card titulo={M.onboarding.resumen.tituloPruebas}>
				<ul class="m-0 p-0 list-none flex flex-col gap-1">
					{#each lineasPruebas as linea (linea)}
						<li class="text-text-primary">{linea}</li>
					{/each}
				</ul>
			</Card>
		{/if}

		{#if frasesFuera.length > 0 || resumenPlan !== null}
			<Card titulo={M.onboarding.resumen.tituloPlan}>
				{#each frasesFuera as frase (frase)}
					<p class="m-0 mt-2 first:mt-0">{frase}</p>
				{/each}
				{#if resumenPlan !== null}
					<p class="m-0 mt-2">{resumenPlan}</p>
				{/if}
				{#if lineaPrimeraSesion !== null}
					<p class="m-0 mt-2">{lineaPrimeraSesion}</p>
				{/if}
			</Card>
		{/if}

		<h2 id={idTituloConsejos}>{M.onboarding.resumen.tituloConsejos}</h2>
		<Tarima>
			<KinConGlobo
				texto={M.onboarding.resumen.descripcionConsejos}
				id={idDescripcionConsejos}
			/>
		</Tarima>
		<GrupoSeleccion
			etiquetadoPor={idTituloConsejos}
			nombre="consejos"
			opciones={OPCIONES_CONSEJOS}
			descripcionId={idDescripcionConsejos}
			id="consejos-de-kin"
			bind:valor={respuestaConsejos}
		/>
		{#if errorMsg}
			<p class="text-error">{errorMsg}</p>
		{/if}
	</div>
	<a href={resolve('/ayuda/[tema]', { tema: 'plan' })} class="text-acento underline inline-block mt-4">
		{M.onboarding.resumen.botonAyuda}
	</a>
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={() => elegirDestino('/sesion')} deshabilitado={finalizando} avance>
				{M.onboarding.resumen.botonEmpezar}
			</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={() => elegirDestino('/')} deshabilitado={finalizando}>
				{M.onboarding.resumen.botonIrInicio}
			</Boton>
		{/snippet}
	</BarraAccion>
	{#if consejoPrimero > 0}
		{#key consejoPrimero}
			<ConsejoPrimeraVez
				id="primer-entrenamiento"
				titulo={M.consejos.titulo.primerEntrenamiento}
				paginas={M.consejos.paginas.primerEntrenamiento.map((texto) => ({ texto }))}
				textoFinal={M.consejos.entendidoEmpezar}
				marcarAlCerrar={false}
				alCerrar={() => { consejoPrimero = 0; }}
				alTerminar={terminarPrimerEntrenamiento}
			/>
		{/key}
	{/if}
{/if}
