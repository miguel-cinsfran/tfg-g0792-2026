<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { suscribirPerfil } from '$lib/db/consultas';
	import { actualizarPerfil } from '$lib/db/perfil';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { CODIGO_ESCRITURA_FALLIDA } from '$lib/errores/mensajes';
	import { textoDeError } from '$lib/errores/texto';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { correspondePrueba, nivelDePrueba, type GrupoEvaluable } from '$lib/motor/evaluacion';
	import { corregirPrueba, resultadoGuardado } from '$lib/motor/corregir-prueba';
	import type { Perfil } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import PruebaFisica from '$lib/components/PruebaFisica.svelte';

	type ClavePrueba = 'flexiones' | 'remo' | 'sentadillas' | 'plancha';
	type DatosPrueba = {
		grupo: GrupoEvaluable;
		titulo: string;
		instruccion: string;
		idFigura: string;
		idCampo: string;
		idEtiqueta: string;
		idError: string;
		pregunta: string;
		mensajeInvalido: string;
		textoNoPuedo: string;
		segundos: boolean;
	};

	const DATOS_PUSH: DatosPrueba = {
		grupo: 'PUSH',
		titulo: M.configuracion.evaluacion.nombres.PUSH,
		instruccion: M.onboarding.evaluacion.push.instruccion,
		idFigura: 'ej-004-push-h-flexion-estandar',
		idCampo: 'reps-input',
		idEtiqueta: 'etiqueta-reps',
		idError: 'error-reps',
		pregunta: M.onboarding.evaluacion.comun.preguntaRepeticiones,
		mensajeInvalido: M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones,
		textoNoPuedo: M.onboarding.evaluacion.comun.noPuedoNinguna,
		segundos: false,
	};

	const DATOS_PULL: DatosPrueba = {
		grupo: 'PULL',
		titulo: M.configuracion.evaluacion.nombres.PULL,
		instruccion: M.onboarding.evaluacion.pull.instruccion,
		idFigura: 'ej-020-pull-h-remo-suspension',
		idCampo: 'reps-input',
		idEtiqueta: 'etiqueta-reps',
		idError: 'error-reps',
		pregunta: M.onboarding.evaluacion.comun.preguntaRepeticiones,
		mensajeInvalido: M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones,
		textoNoPuedo: M.onboarding.evaluacion.comun.noPuedoNinguna,
		segundos: false,
	};

	const DATOS_LEGS: DatosPrueba = {
		grupo: 'LEGS',
		titulo: M.configuracion.evaluacion.nombres.LEGS,
		instruccion: M.onboarding.evaluacion.legs.instruccion,
		idFigura: 'ej-040-squat-sentadilla',
		idCampo: 'reps-input',
		idEtiqueta: 'etiqueta-reps',
		idError: 'error-reps',
		pregunta: M.onboarding.evaluacion.comun.preguntaRepeticiones,
		mensajeInvalido: M.onboarding.evaluacion.comun.mensajeInvalidoRepeticiones,
		textoNoPuedo: M.onboarding.evaluacion.comun.noPuedoNinguna,
		segundos: false,
	};

	const DATOS_CORE: DatosPrueba = {
		grupo: 'CORE',
		titulo: M.configuracion.evaluacion.nombres.CORE,
		instruccion: M.onboarding.evaluacion.core.instruccion,
		idFigura: 'ej-070-core-plancha',
		idCampo: 'segundos-input',
		idEtiqueta: 'etiqueta-segundos',
		idError: 'error-segundos',
		pregunta: M.onboarding.evaluacion.core.preguntaSegundos,
		mensajeInvalido: M.onboarding.evaluacion.core.mensajeInvalidoSegundos,
		textoNoPuedo: M.onboarding.evaluacion.core.noPuedoSostenerla,
		segundos: true,
	};

	const PRUEBAS: Record<ClavePrueba, DatosPrueba> = {
		flexiones: DATOS_PUSH,
		remo: DATOS_PULL,
		sentadillas: DATOS_LEGS,
		plancha: DATOS_CORE,
	};

	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let errorEscritura = $state<string | null>(null);
	let guardando = $state(false);
	// Texto + inputmode=numeric (no type=number): con TalkBack el valor
	// tecleado se perdía y se anunciaba como spinner.
	let valor = $state('');
	let pruebaComponente = $state<{ validar: () => boolean; numero: () => number } | null>(null);

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; },
		);
	});

	let catalogo = $derived([...obtenerCatalogo()]);
	let prueba = $derived(PRUEBAS[page.params.prueba as ClavePrueba]);

	$effect(() => {
		if (perfil === undefined) return;
		if (perfil === null || prueba === undefined || !correspondePrueba(prueba.grupo, perfil, catalogo)) {
			goto(resolve('/config/evaluacion'), { replaceState: true });
		}
	});

	let prellenado = false;
	$effect(() => {
		if (prellenado || perfil === null || perfil === undefined || prueba === undefined) return;
		const previo = resultadoGuardado(perfil, prueba.grupo);
		valor = previo === undefined ? '' : String(previo);
		prellenado = true;
	});

	function cancelar() {
		goto(resolve('/config/evaluacion'));
	}

	async function guardar() {
		if (guardando || perfil === null || perfil === undefined || prueba === undefined) return;
		if (!pruebaComponente?.validar()) return;

		const numero = pruebaComponente.numero();
		const nivel = nivelDePrueba(prueba.grupo, numero);
		const detalle = M.configuracion.evaluacion.resultado(
			numero,
			nivel,
			prueba.segundos ? 'segundos' : 'repeticiones',
		);
		const aviso = M.configuracion.evaluacion.etiquetaFila(prueba.titulo, detalle);
		const parche = corregirPrueba(perfil, prueba.grupo, numero, catalogo, Date.now());
		if (parche === null) {
			avisar(aviso, 'exito');
			cancelar();
			return;
		}

		guardando = true;
		errorEscritura = null;
		try {
			await actualizarPerfil(parche);
			avisar(aviso, 'exito');
			cancelar();
		} catch (e) {
			errorEscritura = textoDeError(e, CODIGO_ESCRITURA_FALLIDA);
			anunciarAssertive(errorEscritura);
		} finally {
			guardando = false;
		}
	}
</script>

<PantallaConfig
	titulo={prueba?.titulo ?? M.configuracion.evaluacion.titulo}
	volverA="/config/evaluacion"
>
{#if errorLectura !== null || perfil === undefined || perfil === null}
	<EstadoLectura error={errorLectura} cargando={M.configuracion.indice.cargando} />
{:else if prueba !== undefined && correspondePrueba(prueba.grupo, perfil, catalogo)}
	<p class="mt-2">{prueba.instruccion}</p>
	<p class="mt-2">{M.configuracion.evaluacion.efecto}</p>

	<div class="mt-4">
		<PruebaFisica
			bind:this={pruebaComponente}
			bind:valor
			idFigura={prueba.idFigura}
			idCampo={prueba.idCampo}
			idEtiqueta={prueba.idEtiqueta}
			idError={prueba.idError}
			pregunta={prueba.pregunta}
			mensajeInvalido={prueba.mensajeInvalido}
			textoNoPuedo={prueba.textoNoPuedo}
			anuncioNoPuedo={M.configuracion.evaluacion.anotadoNinguna}
			idBotonEnfoque="guardar-prueba"
			segundos={prueba.segundos}
			alAnotarCero={() => {}}
		/>
	</div>

	{#if errorEscritura !== null}
		<p class="mt-4">{errorEscritura}</p>
	{/if}

	<BarraAccion>
		{#snippet primaria()}
			<Boton
				variante="primario"
				tamano="grande"
				id="guardar-prueba"
				onclick={() => void guardar()}
				deshabilitado={guardando}
			>
				{M.configuracion.guardar}
			</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={cancelar} deshabilitado={guardando}>
				{M.configuracion.cancelar}
			</Boton>
		{/snippet}
	</BarraAccion>
{/if}
</PantallaConfig>
