<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirEstados, suscribirHistorial, suscribirBloqueados } from '$lib/db/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { etiquetaObjetivo, etiquetaZona } from '$lib/catalogo/etiquetas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { idVarianteActualDe } from '$lib/motor/variante-actual';
	import { movimientosFueraValidos } from '$lib/motor/movimientos-fuera';
	import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { vueltaVigente } from '$lib/sesion/vuelta-elegida';
	import { edadDesdeAnio } from '$lib/onboarding/validacion-datos';
	import { calcularImc } from '$lib/salud/imc';
	import { capitalizar } from '$lib/ui/texto';
	import type { Perfil, EstadoEjercicio, SesionCompletada, Zona } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import EscenarioKin from '$lib/components/EscenarioKin.svelte';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { escenaDePerfil } from '$lib/kin/escenas-de-pestanas';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import DisponibilidadDelPlan from './DisponibilidadDelPlan.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import CirculoUsuario from '$lib/components/iconos/CirculoUsuario.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import GraficoBarras from '$lib/components/iconos/GraficoBarras.svelte';
	import BarraDominadas from '$lib/components/iconos/BarraDominadas.svelte';
	import Botiquin from '$lib/components/iconos/Botiquin.svelte';
	import Engranaje from '$lib/components/iconos/Engranaje.svelte';

	const anioActual = new Date().getFullYear();

	let conKin = $state(kinSeMuestra());
	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	// null = sin cargar (sin frases, sin ruido).
	let estados = $state<EstadoEjercicio[] | null>(null);
	let historial = $state<SesionCompletada[] | null>(null);
	let bloqueados = $state<EstadoEjercicio[] | undefined>(undefined);
	let paginasConsejo = $state<{ texto: string }[]>([]);

	$effect(() => {
		enfocarPrincipal(heading);
	});

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; }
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
		return suscribirBloqueados(
			(v) => { bloqueados = v; },
			(m) => { errorLectura = m; },
		);
	});

	$effect(() => {
		if (perfil === null || perfil === undefined) return;
		if (untrack(() => paginasConsejo.length === 0)) {
			const nombre = perfil.nombre;
			untrack(() => {
				paginasConsejo = M.consejos.paginas.perfil(nombre).map((texto) => ({ texto }));
			});
		}
	});

	// Mismas frases de fuera del plan que el resumen del alta, con la
	// vista previa actual: solo si aplican.
	let frasesFuera = $derived.by(() => {
		if (perfil === null || perfil === undefined) return [];
		if (estados === null || historial === null) return [];
		const vista = obtenerVistaPrevia(
			perfil,
			estados,
			historial[0] ?? null,
			[...obtenerCatalogo()],
			segundosParaEstimar(),
			vueltaVigente(historial, Date.now()),
		);
		const frases: string[] = [];
		const fuera = vista.patrones_fuera_del_plan;
		if (!perfil.tiene_anclaje && fuera.some((p) => p === 'PULL_H' || p === 'PULL_V')) {
			frases.push(M.onboarding.resumen.fraseFueraPorAnclaje);
		}
		const restoFuera = perfil.tiene_anclaje
			? fuera
			: fuera.filter((p) => p !== 'PULL_H' && p !== 'PULL_V');
		if (perfil.zonas_dolor_preexistente.length > 0 && restoFuera.length > 0) {
			frases.push(M.perfil.resumen.fueraPorDolor);
		}
		const p = perfil;
		const catalogo = [...obtenerCatalogo()];
		const nombres = movimientosFueraValidos(p, catalogo).map((id) => {
			const base = catalogo.find((e) => e.id === id);
			if (!base) return '';
			const actualId = idVarianteActualDe(base, p, catalogo);
			return catalogo.find((e) => e.id === actualId)?.nombre ?? base.nombre;
		}).filter((nombre) => nombre !== '');
		if (nombres.length > 0) {
			frases.push(M.perfil.resumen.dejasteFuera(nombres));
		}
		return frases;
	});

	function detalleZonasDolor(zonas: Zona[]): string {
		if (zonas.length === 0) return M.configuracion.dolor.ninguna;
		return zonas.map((z) => etiquetaZona(z).toLowerCase()).join(', ');
	}

	function resumenDolor(actual: Perfil): string {
		const base = M.configuracion.indice.dolor.zonasFila(detalleZonasDolor(actual.zonas_dolor_preexistente));
		if (bloqueados !== undefined && bloqueados.length > 0) {
			return `${base}. ${M.configuracion.indice.dolor.enPausa(bloqueados.length)}`;
		}
		return base;
	}
</script>

<svelte:head><title>{M.perfil.titulo}</title></svelte:head>

<header class="flex flex-wrap items-center justify-between gap-3 mb-4">
	<h1 class="m-0" tabindex="-1" bind:this={heading}>{M.perfil.titulo}</h1>
	{#if errorLectura === null && perfil !== undefined && perfil !== null}
		<button
			type="button"
			onclick={() => goto(resolve('/config'))}
			class="min-h-12 px-4 flex items-center justify-center gap-2 font-medium rounded-lg bg-surface-alt border border-border-strong text-text-primary transition-colors active:brightness-90 hover:text-acento active:text-acento hover:border-acento focus:outline-none focus-visible:ring-2 focus-visible:ring-acento focus-visible:ring-offset-2 focus-visible:ring-offset-surface touch-manipulation"
		>
			<Engranaje />
			{M.perfil.resumen.botonConfiguracion}
		</button>
	{/if}
</header>
{#if errorLectura === null && perfil !== undefined && perfil !== null && conKin}
	<EscenarioKin escena={escenaDePerfil(perfil, Date.now())} />
{/if}
{#if errorLectura !== null || perfil === undefined}
	<EstadoLectura error={errorLectura} cargando={M.perfil.cargando} />
{:else if perfil === null}
	<Boton variante="primario" onclick={() => goto(resolve('/onboarding'))}>{M.perfil.sinPerfil}</Boton>
{:else}
	<div class="flex flex-col gap-4">
		<div class="grupo-filas">
			<FilaEnlace
				icono={CirculoUsuario}
				titulo={M.perfil.resumen.datosPersonales}
				detalle={M.perfil.resumen.datosPersonalesDetalle(perfil.nombre, edadDesdeAnio(perfil.anio_nacimiento, anioActual))}
				etiqueta={M.perfil.resumen.datosPersonalesFila(M.perfil.resumen.datosPersonalesDetalle(perfil.nombre, edadDesdeAnio(perfil.anio_nacimiento, anioActual)))}
				onclick={() => goto(resolve('/config/datos'))}
			/>
			<FilaEnlace
				icono={GraficoBarras}
				titulo={M.configuracion.evaluacion.titulo}
				etiqueta={M.configuracion.evaluacion.filaPlan(perfil.nivel_experiencia)}
				valor={M.configuracion.evaluacion.valorPlan(perfil.nivel_experiencia)}
				onclick={() => goto(resolve('/config/evaluacion'))}
			/>
			<FilaEnlace
				icono={Bandera}
				titulo={M.configuracion.objetivo.titulo}
				etiqueta={M.perfil.resumen.objetivoFila(etiquetaObjetivo(perfil.objetivo))}
				valor={etiquetaObjetivo(perfil.objetivo)}
				onclick={() => goto(resolve('/config/objetivo'))}
			/>
			<DisponibilidadDelPlan />
			<FilaEnlace
				icono={BarraDominadas}
				titulo={M.perfil.resumen.equipoTitulo}
				etiqueta={M.perfil.resumen.equipo(perfil.tiene_anclaje)}
				detalle={M.perfil.resumen.equipoDetalle(perfil.tiene_anclaje)}
				onclick={() => goto(resolve('/config/equipamiento'))}
			/>
			<FilaEnlace
				icono={Botiquin}
				titulo={M.configuracion.dolor.titulo}
				etiqueta={M.perfil.resumen.dolorFila(resumenDolor(perfil))}
				detalle={capitalizar(resumenDolor(perfil))}
				onclick={() => goto(resolve('/config/dolor'))}
			/>
		</div>
		{#if frasesFuera.length > 0}
			<Card titulo={M.perfil.resumen.fueraDeTuPlan}>
				<div class="space-y-2">
					{#each frasesFuera as frase (frase)}
						<p class="m-0 text-text-primary">{frase}</p>
					{/each}
				</div>
			</Card>
		{/if}
		{#if perfil.peso_kg != null && perfil.altura_cm != null}
			{@const imc = calcularImc(perfil.peso_kg, perfil.altura_cm)}
			{#if imc !== null}
				<Card titulo={M.perfil.resumen.imcTitulo}>
					<p class="m-0 tabular-nums text-text-primary">{M.perfil.resumen.imcValor(imc.valor)}, {M.perfil.resumen.categoriaImc(imc.categoria)}</p>
					<p class="m-0 text-sm text-text-secondary">{M.perfil.resumen.imcSalvedad}</p>
				</Card>
			{:else}
				<Card titulo={M.perfil.resumen.imcTitulo}>
					<p class="m-0">{M.perfil.resumen.imcFaltaAmbos}</p>
				</Card>
			{/if}
		{:else if perfil.peso_kg == null && perfil.altura_cm == null}
			<Card titulo={M.perfil.resumen.imcTitulo}>
				<p class="m-0">{M.perfil.resumen.imcFaltaAmbos}</p>
			</Card>
		{:else if perfil.peso_kg == null}
			<Card titulo={M.perfil.resumen.imcTitulo}>
				<p class="m-0">{M.perfil.resumen.imcFaltaPeso}</p>
			</Card>
		{:else}
			<Card titulo={M.perfil.resumen.imcTitulo}>
				<p class="m-0">{M.perfil.resumen.imcFaltaAltura}</p>
			</Card>
		{/if}
	</div>
	<ConsejoPrimeraVez
		id="perfil"
		titulo={M.consejos.titulo.perfil}
		paginas={paginasConsejo}
		textoFinal={M.consejos.entendido}
		hayPerfil
	/>
{/if}
