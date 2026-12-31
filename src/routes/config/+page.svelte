<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirBloqueados } from '$lib/db/consultas';
	import type { Perfil, EstadoEjercicio, Zona } from '$lib/motor/schema';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import Calendario from '$lib/components/iconos/Calendario.svelte';
	import Campana from '$lib/components/iconos/Campana.svelte';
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
	let perfil = $state<Perfil | null | undefined>(undefined);
	let errorLectura = $state<string | null>(null);
	let bloqueados = $state<EstadoEjercicio[] | undefined>(undefined);
	let paginasConsejo = $state<{ texto: string }[]>([]);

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
		if (perfil === null || perfil === undefined) return;
		if (untrack(() => paginasConsejo.length === 0)) {
			const nombre = perfil.nombre;
			untrack(() => {
				paginasConsejo = M.consejos.paginas.configuracion(nombre).map((texto) => ({ texto }));
			});
		}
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

<PantallaConfig titulo={M.configuracion.indice.titulo} volverA="/perfil">
{#if errorLectura !== null || perfil === undefined}
	<EstadoLectura error={errorLectura} cargando={M.configuracion.indice.cargando} />
{:else}
	{#if perfil === null}
		<div class="mt-4">
			<Boton variante="primario" onclick={() => goto(resolve('/onboarding'))}>{M.configuracion.indice.completarRegistro}</Boton>
		</div>
	{/if}

	<div class="mt-4 grupo-filas">
		<FilaEnlace
			icono={Calendario}
			titulo={M.configuracion.indice.plan.titulo}
			etiqueta={`${M.configuracion.indice.plan.titulo}: ${M.configuracion.indice.categorias.tuPlan}`}
			detalle={M.configuracion.indice.categorias.tuPlan}
			onclick={() => goto(resolve('/config/plan'))}
		/>
		<FilaEnlace
			icono={Campana}
			titulo={M.configuracion.indice.recordatorios.titulo}
			etiqueta={`${M.configuracion.indice.recordatorios.titulo}: ${M.configuracion.indice.categorias.recordatorios}`}
			detalle={M.configuracion.indice.categorias.recordatorios}
			onclick={() => goto(resolve('/config/recordatorios'))}
		/>
		<FilaEnlace
			icono={Cronometro}
			titulo={M.configuracion.indice.sesion.titulo}
			etiqueta={`${M.configuracion.indice.sesion.titulo}: ${M.configuracion.indice.categorias.sesion}`}
			detalle={M.configuracion.indice.categorias.sesion}
			onclick={() => goto(resolve('/config/sesion'))}
		/>
		<FilaEnlace
			icono={Botiquin}
			titulo={M.configuracion.indice.dolor.titulo}
			etiqueta={etiquetaDolor()}
			detalle={resumenDolor()}
			onclick={() => goto(resolve('/config/dolor'))}
		/>
		<FilaEnlace
			icono={Altavoz}
			titulo={M.configuracion.indice.sonidoYMusica.titulo}
			etiqueta={`${M.configuracion.indice.sonidoYMusica.titulo}: ${M.configuracion.indice.categorias.sonido}`}
			detalle={M.configuracion.indice.categorias.sonido}
			onclick={() => goto(resolve('/config/audio'))}
		/>
		<FilaEnlace
			icono={Sol}
			titulo={M.configuracion.indice.pantalla.titulo}
			etiqueta={`${M.configuracion.indice.pantalla.titulo}: ${M.configuracion.indice.categorias.pantalla}`}
			detalle={M.configuracion.indice.categorias.pantalla}
			onclick={() => goto(resolve('/config/pantalla'))}
		/>
		<FilaEnlace
			icono={BaseDatos}
			titulo={M.configuracion.indice.tusDatos.titulo}
			etiqueta={`${M.configuracion.indice.tusDatos.titulo}: ${M.configuracion.indice.categorias.tusDatos}`}
			detalle={M.configuracion.indice.categorias.tusDatos}
			onclick={() => goto(resolve('/config/tus-datos'))}
		/>
		<FilaEnlace
			icono={Insecto}
			titulo={M.configuracion.indice.servicios.reportar.titulo}
			etiqueta={`${M.configuracion.indice.servicios.reportar.titulo}: ${M.configuracion.indice.servicios.reportar.segundaLinea}`}
			detalle={M.configuracion.indice.servicios.reportar.segundaLinea}
			onclick={() => goto(resolve('/config/reportar'))}
		/>
		<FilaEnlace
			icono={Descargar}
			titulo={M.configuracion.indice.servicios.actualizar.titulo}
			etiqueta={M.configuracion.indice.servicios.actualizar.nombreEnlace(versionApp)}
			detalle={M.configuracion.indice.servicios.actualizar.segundaLinea(versionApp)}
			href={URL_ACTUALIZAR + versionApp}
		/>
		<FilaEnlace
			icono={Pregunta}
			titulo={M.ayuda.titulo}
			etiqueta={`${M.ayuda.titulo}: ${M.configuracion.indice.categorias.ayuda}`}
			detalle={M.configuracion.indice.categorias.ayuda}
			onclick={() => {
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se agrega el origen
				goto(`${resolve('/ayuda')}?de=config`);
			}}
		/>
	</div>
	{#if perfil !== null}
		<ConsejoPrimeraVez
			id="configuracion"
			titulo={M.consejos.titulo.configuracion}
			paginas={paginasConsejo}
			textoFinal={M.consejos.entendido}
			hayPerfil
		/>
	{/if}
{/if}
</PantallaConfig>
