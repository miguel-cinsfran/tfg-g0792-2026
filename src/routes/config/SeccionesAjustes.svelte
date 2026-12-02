<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { mensajePara } from '$lib/errores/mensajes';
	import type { Perfil, EstadoEjercicio, Zona } from '$lib/motor/schema';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';
	import { M } from '$lib/mensajes/ui';
	import { manejarExportar as manejarExportarArchivo } from '$lib/importar/compartir';
	import { exportarDatos } from '$lib/importar/importar';
	import { pantallaEncendidaActivada, establecerPantallaEncendida } from '$lib/pantalla/despierta';
	import { leerAspecto, etiquetaAspecto } from '$lib/aspecto/aspecto';
	import {
		consejosActivados as leerConsejosActivados,
		establecerConsejosActivados,
		anuncioConsejoActivado as leerAnuncioConsejoActivado,
		establecerAnuncioConsejoActivado
	} from '$lib/consejos/preferencias';
	import Interruptor from '$lib/components/Interruptor.svelte';
	import ChevronDerecha from '$lib/components/iconos/ChevronDerecha.svelte';

	let {
		perfil,
		bloqueados,
		alErrorEscritura
	}: {
		perfil: Perfil;
		bloqueados: EstadoEjercicio[] | undefined;
		alErrorEscritura: (mensaje: string | null) => void;
	} = $props();

	let guardando = $state(false);

	// Aspecto (preferencia de dispositivo, localStorage): la fila muestra
	// la etiqueta de la opción guardada, como los ajustes de Android.
	let aspecto = $state(leerAspecto());

	// Pantalla encendida (preferencia de dispositivo, localStorage).
	let pantallaEncendida = $state(pantallaEncendidaActivada());

	async function alternarPantalla() {
		pantallaEncendida = !pantallaEncendida;
		establecerPantallaEncendida(pantallaEncendida);
		avisar(pantallaEncendida ? M.configuracion.indice.pantallaEncendidaAviso.activado : M.configuracion.indice.pantallaEncendidaAviso.desactivado, 'exito');
	}

	// Consejos (preferencia de dispositivo, localStorage). La segunda fila
	// se lee al renderizar: al reactivar la primera reaparece con su estado previo.
	let consejosActivados = $state(leerConsejosActivados());
	let anuncioConsejoActivado = $state(leerAnuncioConsejoActivado());

	async function alternarConsejos() {
		consejosActivados = !consejosActivados;
		await establecerConsejosActivados(consejosActivados);
		avisar(consejosActivados ? M.configuracion.indice.consejos.mostrarAviso.activado : M.configuracion.indice.consejos.mostrarAviso.desactivado, 'exito');
	}

	async function alternarAnuncioConsejo() {
		anuncioConsejoActivado = !anuncioConsejoActivado;
		await establecerAnuncioConsejoActivado(anuncioConsejoActivado);
		avisar(anuncioConsejoActivado ? M.configuracion.indice.consejos.anunciarAviso.activado : M.configuracion.indice.consejos.anunciarAviso.desactivado, 'exito');
	}

	// La fila de dolor nombra las zonas declaradas y, si hay ejercicios
	// en pausa por dolor reportado en sesión, una segunda línea con el
	// conteo. Sin nada declarado dice "ninguna" y sin segunda línea.
	function detalleZonasDolor(): string {
		const zonas: Zona[] = perfil?.zonas_dolor_preexistente ?? [];
		if (zonas.length === 0) return M.configuracion.dolor.ninguna;
		return zonas.map((z) => etiquetaZona(z).toLowerCase()).join(', ');
	}

	function etiquetaFilaDolor(): string {
		const base = M.configuracion.indice.dolor.zonasFila(detalleZonasDolor());
		if (bloqueados !== undefined && bloqueados.length > 0) {
			return `${base} ${M.configuracion.indice.dolor.enPausa(bloqueados.length)}`;
		}
		return base;
	}

	async function manejarExportar() {
		if (guardando) return;
		guardando = true;
		alErrorEscritura(null);
		try {
			const datos = await exportarDatos();
			const json = JSON.stringify(datos, null, 2);
			await manejarExportarArchivo(json, datos.perfil?.nombre ?? 'usuario', Date.now());
			avisar(M.configuracion.indice.copiaGuardada, 'exito');
		} catch (e) {
			alErrorEscritura(mensajePara((e as { code?: string }).code ?? 'ERR-DB-READ'));
		} finally {
			guardando = false;
		}
	}
</script>

<section aria-labelledby="sec-audio" class="mt-6">
	<h2 id="sec-audio">{M.configuracion.indice.sonidoYMusica.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={() => goto(resolve('/config/audio'))}
			class="fila-configuracion"
		>
			<span class="flex-1">{M.configuracion.indice.sonidoYMusica.efectosYMusica}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
		</button>
	</div>
</section>

<section aria-labelledby="sec-consejos" class="mt-6">
	<h2 id="sec-consejos">{M.configuracion.indice.consejos.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={alternarConsejos}
			aria-label={consejosActivados ? M.configuracion.indice.consejos.mostrarEstado.activado : M.configuracion.indice.consejos.mostrarEstado.desactivado}
			class="fila-configuracion"
		>
			<span>{M.configuracion.indice.consejos.mostrar}</span>
			<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
				<span class="text-text-secondary break-normal">{consejosActivados ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
				<Interruptor activado={consejosActivados} />
			</span>
		</button>
		{#if consejosActivados}
			<button
				type="button"
				onclick={alternarAnuncioConsejo}
				aria-label={anuncioConsejoActivado ? M.configuracion.indice.consejos.anunciarEstado.activado : M.configuracion.indice.consejos.anunciarEstado.desactivado}
				class="fila-configuracion"
			>
				<span>{M.configuracion.indice.consejos.anunciar}</span>
		<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
				<span class="text-text-secondary break-normal">{anuncioConsejoActivado ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
					<Interruptor activado={anuncioConsejoActivado} />
				</span>
			</button>
		{/if}
	</div>
</section>

<section aria-labelledby="sec-evaluacion" class="mt-6">
	<h2 id="sec-evaluacion">{M.configuracion.indice.tuEvaluacion.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={() => goto(resolve('/config/rehacer'))}
			class="fila-configuracion"
		>
			<span class="flex-1">{M.configuracion.indice.tuEvaluacion.volverAHacerEvaluacion}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
		</button>
	</div>
</section>

<section aria-labelledby="sec-dolor" class="mt-6">
	<h2 id="sec-dolor">{M.configuracion.indice.dolor.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={() => goto(resolve('/config/dolor'))}
			aria-label={etiquetaFilaDolor()}
			class="fila-configuracion"
		>
			<span>{M.configuracion.indice.dolor.zonasConDolor}</span>
			<span class="flex items-center gap-2 min-w-0">
				<span class="min-w-0 text-right">
					<span class="block text-text-secondary">{detalleZonasDolor()}</span>
					{#if bloqueados !== undefined && bloqueados.length > 0}
						<span class="block text-sm text-text-secondary tabular-nums">{M.configuracion.indice.dolor.enPausa(bloqueados.length)}</span>
					{/if}
				</span>
				<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
			</span>
		</button>
	</div>
</section>

<section aria-labelledby="sec-datos" class="mt-6">
	<h2 id="sec-datos">{M.configuracion.indice.tusDatos.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={manejarExportar}
			aria-disabled={guardando || undefined}
			class="fila-configuracion"
		>
			<span class="flex-1">{M.configuracion.indice.tusDatos.exportarTusDatos}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/importar'))}
			class="fila-configuracion"
		>
			<span class="flex-1">{M.configuracion.indice.tusDatos.importarDatos}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
		</button>
		<!-- Acción destructiva: texto e ícono en el color de error del
		     tema, al final de su sección. Doble confirmación en otra
		     pantalla, distinta de "Rehacer evaluación" (que borra solo
		     el perfil y conserva historial, estados y dolor). -->
		<button
			type="button"
			onclick={() => goto(resolve('/config/borrar'))}
			class="fila-configuracion"
		>
			<span class="flex-1 text-error">{M.configuracion.indice.tusDatos.borrarTodo}</span>
			<ChevronDerecha tamano="1.25em" clase="text-error shrink-0" />
		</button>
	</div>
</section>

<section aria-labelledby="sec-general" class="mt-6">
	<h2 id="sec-general">{M.configuracion.indice.general.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={() => goto(resolve('/config/aspecto'))}
			class="fila-configuracion"
		>
			<span>{M.configuracion.aspecto.titulo}</span>
			<span class="flex items-center gap-2 min-w-0">
				<span class="min-w-0 text-text-secondary">{etiquetaAspecto(aspecto)}</span>
				<ChevronDerecha tamano="1.25em" clase="text-text-secondary shrink-0" />
			</span>
		</button>
		<button
			type="button"
			onclick={alternarPantalla}
			aria-label={pantallaEncendida ? M.configuracion.indice.pantallaEncendida.activado : M.configuracion.indice.pantallaEncendida.desactivado}
			class="fila-configuracion"
		>
			<span>{M.configuracion.indice.general.mantenerPantallaEncendida}</span>
			<span class="flex flex-wrap items-center justify-end gap-2 min-w-0">
				<span class="text-text-secondary break-normal">{pantallaEncendida ? M.configuracion.indice.estado.activado : M.configuracion.indice.estado.desactivado}</span>
				<Interruptor activado={pantallaEncendida} />
			</span>
		</button>
	</div>
</section>

<!-- La ayuda cierra la lista, como en los ajustes de Android. -->
<section aria-labelledby="sec-informacion" class="mt-6">
	<h2 id="sec-informacion">{M.configuracion.indice.informacion.titulo}</h2>
	<div class="flex flex-col gap-2">
		<button
			type="button"
			onclick={() => {
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- ruta interna resuelta, solo se agrega el query
				goto(`${resolve('/ayuda')}?de=config`);
			}}
			class="fila-configuracion"
		>
			<span class="flex-1">{M.ayuda.titulo}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
		</button>
		<button
			type="button"
			onclick={() => goto(resolve('/config/acerca'))}
			class="fila-configuracion"
		>
			<span class="flex-1">{M.configuracion.indice.informacion.acercaDe}</span>
			<ChevronDerecha tamano="1.25em" clase="text-text-secondary" />
		</button>
	</div>
</section>
