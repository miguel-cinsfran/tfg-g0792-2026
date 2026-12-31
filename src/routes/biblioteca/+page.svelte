<script lang="ts">
	// Pestaña Ejercicios: una fila por movimiento con la variante actual de la
	// persona. Cada fila abre su pantalla (/biblioteca/movimiento/[patron])
	// con las variantes de la más fácil a la más exigente.
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { PATRONES } from '$lib/motor/schema';
	import type { Patron, EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { lineaDeMovimiento } from '$lib/catalogo/linea-de-movimiento';
	import { suscribirBloqueados, suscribirEstados, suscribirHistorial, suscribirPerfil } from '$lib/db/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import {
		registrarOrigenDetalle,
		leerOrigenDetalle,
		limpiarOrigenDetalle,
	} from '$lib/a11y/origen-detalle.svelte';
	import { M } from '$lib/mensajes/ui';
	import ConsejoPrimeraVez from '$lib/components/ConsejoPrimeraVez.svelte';
	import { etiquetaPatron } from '$lib/catalogo/etiquetas';
	import { capitalizar } from '$lib/ui/texto';
	import EstadoLectura from '$lib/components/EstadoLectura.svelte';
	import FiguraEjercicio from '$lib/components/FiguraEjercicio.svelte';
	import EscenarioKin from '$lib/components/EscenarioKin.svelte';
	import { kinSeMuestra } from '$lib/kin/presencia';
	import { escenaDeEjercicios } from '$lib/kin/escenas-de-pestanas';
	import { memoriaDeKin } from '$lib/kin/memoria';
	import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
	import { segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { vueltaVigente } from '$lib/sesion/vuelta-elegida';
	import type { SesionCompletada } from '$lib/motor/schema';
	import FilaEnlace from '$lib/components/FilaEnlace.svelte';
	import Candado from '$lib/components/iconos/Candado.svelte';

	let conKin = $state(kinSeMuestra());
	let heading = $state<HTMLElement>();
	// El origen se lee sin seguimiento: limpiarlo tras restaurar el foco
	// no debe re-ejecutar el efecto y arrebatarle el foco al botón.
	$effect(() => {
		const patron = untrack(() => leerOrigenDetalle('biblioteca'));
		if (patron !== null) {
			const boton = document.getElementById(`mov-${patron}`);
			if (boton instanceof HTMLElement) {
				boton.scrollIntoView({ block: 'center' });
				boton.focus();
				limpiarOrigenDetalle('biblioteca');
				return;
			}
		}
		enfocarPrincipal(heading);
	});

	const catalogo = obtenerCatalogo();

	let errorLectura = $state<string | null>(null);
	let bloqueos = $state<Map<string, EstadoEjercicio>>(new Map());
	$effect(() => {
		return suscribirBloqueados(
			(lista) => { bloqueos = new Map(lista.map((b) => [b.ejercicio_id, b])); },
			(m) => { errorLectura = m; },
		);
	});

	// null = sin perfil: sin marcas de fuera del plan.
	let perfil = $state<Perfil | null | undefined>(undefined);
	let estados = $state<EstadoEjercicio[] | undefined>(undefined);
	let historial = $state<SesionCompletada[] | undefined>(undefined);
	let paginasConsejo = $state<{ texto: string }[]>([]);
	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(m) => { errorLectura = m; },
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
				paginasConsejo = M.consejos.paginas.ejercicios(nombre).map((texto) => ({ texto }));
			});
		}
	});

	let vistaPrevia = $derived(perfil && estados && historial
		? obtenerVistaPrevia(perfil, estados, historial[0] ?? null, [...catalogo],
			segundosParaEstimar(), vueltaVigente(historial, Date.now()))
		: null);
	let memoria = $derived(perfil && historial
		? memoriaDeKin({
			perfil,
			historial: [...historial],
			ahora: Date.now(),
			nombreDeEjercicio: (id) => obtenerEjercicio(id)?.nombre,
		})
		: null);
	let escenaKin = $derived(
		escenaDeEjercicios({
			perfil,
			estados: [...bloqueos.values()],
			catalogo,
			nombre: perfil?.nombre ?? '',
			ahora: Date.now(),
			memoria,
			primerEjercicio: vistaPrevia?.plan[0]
				? obtenerEjercicio(vistaPrevia.plan[0].ejercicio_id)?.nombre ?? ''
				: '',
		}),
	);

	function lineaDelPatron(patron: Patron) {
		return lineaDeMovimiento(patron, catalogo, perfil ?? null, [...bloqueos.values()]);
	}

	function abrir(patron: Patron): void {
		registrarOrigenDetalle(patron);
		goto(resolve('/biblioteca/movimiento/[patron]', { patron }));
	}
</script>

<svelte:head><title>{M.biblioteca.titulo}</title></svelte:head>
<h1 bind:this={heading} tabindex="-1">{M.biblioteca.titulo}</h1>

{#if errorLectura !== null}
	<EstadoLectura error={errorLectura} />
{:else}
	{#if perfil !== undefined && historial !== undefined && conKin}
		<EscenarioKin escena={escenaKin} />
	{/if}
	<ul class="list-none m-0 p-0 mt-2 grupo-filas">
		{#each PATRONES as patron (patron)}
			{@const linea = lineaDelPatron(patron)}
			<li>
				<FilaEnlace
					id="mov-{patron}"
					titulo={capitalizar(etiquetaPatron(patron))}
					etiqueta={M.biblioteca.nombreFila(capitalizar(etiquetaPatron(patron)), linea.texto)}
					detalle={linea.texto}
					destacado
					onclick={() => abrir(patron)}
				>
					{#snippet antes()}
						<div class="w-[18%] max-w-[3rem] shrink">
							{#if linea.candado}
								<Candado tamano="1.25em" clase="text-text-secondary" />
							{:else}
								<FiguraEjercicio id={linea.idFigura} tamano="3rem" clase="max-w-full h-auto" />
							{/if}
						</div>
					{/snippet}
				</FilaEnlace>
			</li>
		{/each}
	</ul>

	<!-- Espera al historial, como Kin: lo que aparece con el diálogo ya abierto no queda inerte. -->
	{#if perfil !== undefined && perfil !== null && historial !== undefined}
		<ConsejoPrimeraVez
			id="ejercicios"
			titulo={M.consejos.titulo.ejercicios}
			paginas={paginasConsejo}
			textoFinal={M.consejos.entendido}
			hayPerfil
		/>
	{/if}
{/if}
