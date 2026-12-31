<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirEstados, suscribirHistorial } from '$lib/db/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { etiquetaObjetivo, etiquetaZona } from '$lib/catalogo/etiquetas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { idVarianteActualDe } from '$lib/motor/variante-actual';
	import { movimientosFueraValidos } from '$lib/motor/movimientos-fuera';
	import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { vueltaVigente } from '$lib/sesion/vuelta-elegida';
	import { calcularImc } from '$lib/salud/imc';
	import { capitalizar } from '$lib/ui/texto';
	import type { Perfil, EstadoEjercicio, SesionCompletada } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Card from '$lib/components/Card.svelte';
	import Dato from '$lib/components/Dato.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import EscenarioKin from '$lib/components/EscenarioKin.svelte';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { escenaDePerfil } from '$lib/kin/escenas-de-pestanas';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import CirculoUsuario from '$lib/components/iconos/CirculoUsuario.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import Calendario from '$lib/components/iconos/Calendario.svelte';
	import Cronometro from '$lib/components/iconos/Cronometro.svelte';
	import GraficoBarras from '$lib/components/iconos/GraficoBarras.svelte';
	import BarraDominadas from '$lib/components/iconos/BarraDominadas.svelte';
	import Botiquin from '$lib/components/iconos/Botiquin.svelte';
	import Engranaje from '$lib/components/iconos/Engranaje.svelte';

	let conKin = $state(kinSeMuestra());
	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	// null = sin cargar (sin frases, sin ruido).
	let estados = $state<EstadoEjercicio[] | null>(null);
	let historial = $state<SesionCompletada[] | null>(null);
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
</script>

<svelte:head><title>{M.perfil.titulo}</title></svelte:head>

<header class="flex items-center justify-between gap-3 mb-4">
	<h1 class="m-0" tabindex="-1" bind:this={heading}>{M.perfil.titulo}</h1>
	{#if errorLectura === null && perfil !== undefined && perfil !== null}
		<button
			type="button"
			onclick={() => goto(resolve('/config'))}
			aria-label={M.perfil.resumen.botonConfiguracion}
			class="min-h-12 min-w-12 flex items-center justify-center rounded-lg bg-surface-alt border border-border-strong text-text-primary transition-colors active:brightness-90 hover:text-acento active:text-acento hover:border-acento focus:outline-none focus-visible:ring-2 focus-visible:ring-acento focus-visible:ring-offset-2 focus-visible:ring-offset-surface touch-manipulation"
		>
			<Engranaje />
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
		<Card titulo={M.perfil.resumen.tuPlan}>
			<Dato texto="{M.perfil.resumen.nombre} {perfil.nombre || '—'}" icono={CirculoUsuario} />
			<div class="border-t border-border">
				<Dato texto="{M.perfil.resumen.objetivo} {etiquetaObjetivo(perfil.objetivo)}" icono={Bandera} />
			</div>
			<div class="border-t border-border">
				<Dato texto={M.perfil.resumen.diasSemana(perfil.dias_semana)} icono={Calendario} />
			</div>
			<div class="border-t border-border">
				<Dato texto={M.perfil.resumen.duracion(perfil.duracion_sesion_min)} icono={Cronometro} />
			</div>
			<div class="border-t border-border">
				<Dato texto="{M.perfil.resumen.nivel} {capitalizar(perfil.nivel_experiencia)}" icono={GraficoBarras} />
			</div>
			<div class="border-t border-border">
				<Dato texto={M.perfil.resumen.equipo(perfil.tiene_anclaje)} icono={BarraDominadas} />
			</div>
			<div class="border-t border-border">
				<Dato
					texto={perfil.zonas_dolor_preexistente.length > 0
						? M.perfil.resumen.zonasDolor(
								perfil.zonas_dolor_preexistente.map((z) => etiquetaZona(z).toLowerCase()).join(', ')
							)
						: M.perfil.resumen.zonasDolorNinguna}
					icono={Botiquin}
				/>
			</div>
			{#if frasesFuera.length > 0}
				<div class="border-t border-border space-y-2">
					{#each frasesFuera as frase (frase)}
						<Dato texto={frase} />
					{/each}
				</div>
			{/if}
		</Card>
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
