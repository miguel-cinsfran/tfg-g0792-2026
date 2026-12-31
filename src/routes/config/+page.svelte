<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil } from '$lib/db/consultas';
	import type { Perfil } from '$lib/motor/schema';
	import { M } from '$lib/mensajes/ui';
	import Boton from '$lib/components/Boton.svelte';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import Campana from '$lib/components/iconos/Campana.svelte';
	import Cronometro from '$lib/components/iconos/Cronometro.svelte';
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
	let paginasConsejo = $state<{ texto: string }[]>([]);

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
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
