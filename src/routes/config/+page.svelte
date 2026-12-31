<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirBloqueados } from '$lib/db/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import type { Perfil, EstadoEjercicio, Zona } from '$lib/motor/schema';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';
	import Calendario from '$lib/components/iconos/Calendario.svelte';
	import Cronometro from '$lib/components/iconos/Cronometro.svelte';
	import Botiquin from '$lib/components/iconos/Botiquin.svelte';
	import Altavoz from '$lib/components/iconos/Altavoz.svelte';
	import Sol from '$lib/components/iconos/Sol.svelte';
	import BaseDatos from '$lib/components/iconos/BaseDatos.svelte';
	import Insecto from '$lib/components/iconos/Insecto.svelte';
	import Descargar from '$lib/components/iconos/Descargar.svelte';
	import Pregunta from '$lib/components/iconos/Pregunta.svelte';
	import paquete from '../../../package.json' with { type: 'json' };

	const URL_ACTUALIZAR = 'https://miguel-cinsfran.github.io/tfg-g0792-2026/#';
	const versionApp: string = paquete.version;
	let heading = $state<HTMLElement>();
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let bloqueados = $state<EstadoEjercicio[] | undefined>(undefined);
	const PAGINAS_CONSEJO = M.consejos.paginas.configuracion.map((texto) => ({ texto }));

	function volver() {
		goto(resolve('/perfil'));
	}

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; }
		);
	});

	$effect(() => {
		return suscribirBloqueados(
			(v) => { bloqueados = v; },
			(m) => { errorLectura = m; }
		);
	});

	$effect(() => {
		enfocarPrincipal(heading);
	});

	// Resumen de hoy para la categoría Dolor: las zonas declaradas y
	// los ejercicios en pausa, con los mismos textos de la fila de hoy.
	function detalleZonasDolor(): string {
		const zonas: Zona[] = perfil?.zonas_dolor_preexistente ?? [];
		if (zonas.length === 0) return M.configuracion.dolor.ninguna;
		return zonas.map((z) => etiquetaZona(z).toLowerCase()).join(', ');
	}

	function resumenDolor(): string {
		const base = M.configuracion.indice.dolor.zonasFila(detalleZonasDolor());
		if (bloqueados !== undefined && bloqueados.length > 0) {
			return `${base} ${M.configuracion.indice.dolor.enPausa(bloqueados.length)}`;
		}
		return base;
	}

	function etiquetaDolor(): string {
		return `${M.configuracion.indice.dolor.titulo}: ${resumenDolor()}`;
	}
</script>

<svelte:head><title>{M.configuracion.indice.titulo}</title></svelte:head>

{#if errorLectura !== null}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>
	<p>{errorLectura}</p>
{:else if perfil === undefined}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>
	<p>{M.configuracion.indice.cargando}</p>
{:else}
	<Cabecera onclick={volver}>
		<h1 tabindex="-1" bind:this={heading}>{M.configuracion.indice.titulo}</h1>
	</Cabecera>

	{#if perfil === null}
		<div class="mt-4">
			<Boton variante="primario" onclick={() => goto(resolve('/onboarding'))}>{M.configuracion.indice.completarRegistro}</Boton>
		</div>
	{/if}

	<div class="mt-4 grupo-filas">
		<button
			type="button"
			onclick={() => goto(resolve('/config/plan'))}
			aria-label={`${M.configuracion.indice.plan.titulo}: ${M.configuracion.indice.categorias.tuPlan}`}
			class="fila-configuracion"
		>
			<Calendario clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.plan.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.categorias.tuPlan}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/sesion'))}
			aria-label={`${M.configuracion.indice.sesion.titulo}: ${M.configuracion.indice.categorias.sesion}`}
			class="fila-configuracion"
		>
			<Cronometro clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.sesion.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.categorias.sesion}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/dolor'))}
			aria-label={etiquetaDolor()}
			class="fila-configuracion"
		>
			<Botiquin clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.dolor.titulo}</span>
				<span class="block text-sm text-text-secondary">{resumenDolor()}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/audio'))}
			aria-label={`${M.configuracion.indice.sonidoYMusica.titulo}: ${M.configuracion.indice.categorias.sonido}`}
			class="fila-configuracion"
		>
			<Altavoz clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.sonidoYMusica.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.categorias.sonido}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/pantalla'))}
			aria-label={`${M.configuracion.indice.pantalla.titulo}: ${M.configuracion.indice.categorias.pantalla}`}
			class="fila-configuracion"
		>
			<Sol clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.pantalla.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.categorias.pantalla}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/tus-datos'))}
			aria-label={`${M.configuracion.indice.tusDatos.titulo}: ${M.configuracion.indice.categorias.tusDatos}`}
			class="fila-configuracion"
		>
			<BaseDatos clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.tusDatos.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.categorias.tusDatos}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/reportar'))}
			aria-label={`${M.configuracion.indice.servicios.reportar.titulo}: ${M.configuracion.indice.servicios.reportar.segundaLinea}`}
			class="fila-configuracion"
		>
			<Insecto clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.servicios.reportar.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.servicios.reportar.segundaLinea}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- enlace externo, no es una ruta de la app -->
		<a
			href={URL_ACTUALIZAR + versionApp}
			aria-label={M.configuracion.indice.servicios.actualizar.nombreEnlace(versionApp)}
			class="fila-configuracion"
		>
			<Descargar clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.configuracion.indice.servicios.actualizar.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.servicios.actualizar.segundaLinea(versionApp)}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<button
			type="button"
			onclick={() => {
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se agrega el origen
				goto(`${resolve('/ayuda')}?de=config`);
			}}
			aria-label={`${M.ayuda.titulo}: ${M.configuracion.indice.categorias.ayuda}`}
			class="fila-configuracion"
		>
			<Pregunta clase="shrink-0" />
			<span class="flex-1 min-w-0 text-left">
				<span class="block">{M.ayuda.titulo}</span>
				<span class="block text-sm text-text-secondary">{M.configuracion.indice.categorias.ayuda}</span>
			</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
		</button>
	</div>
	<ConsejoPrimeraVez
		id="configuracion"
		titulo={M.consejos.titulo.configuracion}
		paginas={PAGINAS_CONSEJO}
		textoFinal={M.consejos.entendido}
		hayPerfil={perfil !== null}
	/>
{/if}
