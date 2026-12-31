<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil } from '$lib/db/consultas';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';
	import { correspondePrueba, PATRONES_POR_GRUPO, type GrupoEvaluable } from '$lib/motor/evaluacion';
	import { resultadoGuardado } from '$lib/motor/corregir-prueba';
	import type { Perfil, Zona } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import Card from '$lib/components/Card.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';

	const GRUPOS: GrupoEvaluable[] = ['PUSH', 'PULL', 'LEGS', 'CORE'];
	const RUTA_PRUEBA: Record<GrupoEvaluable, '/config/evaluacion/flexiones' | '/config/evaluacion/remo' | '/config/evaluacion/sentadillas' | '/config/evaluacion/plancha'> = {
		PUSH: '/config/evaluacion/flexiones',
		PULL: '/config/evaluacion/remo',
		LEGS: '/config/evaluacion/sentadillas',
		CORE: '/config/evaluacion/plancha',
	};

	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; },
		);
	});

	let catalogo = $derived([...obtenerCatalogo()]);
	let visibles = $derived(
		perfil === null || perfil === undefined
			? []
			: GRUPOS.filter((g) => correspondePrueba(g, perfil!, catalogo)),
	);
	let ausentes = $derived(
		perfil === null || perfil === undefined
			? []
			: GRUPOS.filter((g) => !correspondePrueba(g, perfil!, catalogo)),
	);

	function detalleDe(grupo: GrupoEvaluable, actual: Perfil): string {
		const nivel = actual.evaluacion_por_patron[grupo];
		const valor = resultadoGuardado(actual, grupo);
		if (valor === undefined) return M.configuracion.evaluacion.sinResultado(nivel);
		return M.configuracion.evaluacion.resultado(
			valor,
			nivel,
			grupo === 'CORE' ? 'segundos' : 'repeticiones',
		);
	}

	function zonasDelGrupo(
		grupo: GrupoEvaluable,
		declaradas: Zona[],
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

	function lineaAusente(grupo: GrupoEvaluable, actual: Perfil): string {
		if (grupo === 'PULL' && !actual.tiene_anclaje) {
			return M.onboarding.resumen.pruebaSinAnclaje;
		}
		return M.onboarding.resumen.pruebaSalteadaDolor(
			grupo,
			zonasDelGrupo(grupo, actual.zonas_dolor_preexistente),
		);
	}
</script>

<PantallaConfig titulo={M.configuracion.evaluacion.titulo} volverA="/config/plan">
{#if errorLectura !== null || perfil === undefined || perfil === null}
	<EstadoLectura error={errorLectura} cargando={M.configuracion.indice.cargando} />
{:else}
	<p class="mt-2">{M.configuracion.evaluacion.introduccion}</p>

	<div class="mt-4">
		<Card titulo={M.onboarding.resumen.tituloNivel}>
			<p class="mt-1 text-4xl font-bold text-acento">
				{M.onboarding.resumen.nivel[perfil.nivel_experiencia]}
			</p>
			<p class="m-0 mt-2">
				{M.onboarding.resumen.fraseNivel(visibles.length)}
			</p>
		</Card>
	</div>

	<div class="mt-4 grupo-filas">
		{#each visibles as grupo (grupo)}
			{@const nombre = M.configuracion.evaluacion.nombres[grupo]}
			{@const detalle = detalleDe(grupo, perfil)}
			<FilaEnlace
				titulo={nombre}
				detalle={detalle}
				etiqueta={M.configuracion.evaluacion.etiquetaFila(nombre, detalle)}
				onclick={() => goto(resolve(RUTA_PRUEBA[grupo]))}
			/>
		{/each}
	</div>

	{#if ausentes.length > 0}
		<div class="mt-4 space-y-2">
			{#each ausentes as grupo (grupo)}
				<p class="m-0">{lineaAusente(grupo, perfil)}</p>
			{/each}
		</div>
	{/if}
{/if}
</PantallaConfig>
