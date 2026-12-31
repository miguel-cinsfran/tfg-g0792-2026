<script module lang="ts">
	import type { Snippet } from 'svelte';
	import { PREFIJO_RAZON_DOLOR } from '$lib/db/estado';
	import type { Ejercicio, EstadoEjercicio, Perfil } from '$lib/motor/schema';
	import type { RelacionVariante } from '$lib/motor/variante-actual';
	import { M } from '$lib/mensajes/ui';
	import { etiquetaZona } from '$lib/catalogo/etiquetas';

	const FORMATO_FECHA = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });

	export function textoRelacion(
		ejercicio: Ejercicio,
		relacion: RelacionVariante | null,
		cadena: Ejercicio[],
		indice: number,
		actual: Ejercicio | null,
		bloqueo: EstadoEjercicio | null,
		perfil: Perfil | null,
	): string {
		if (bloqueo) {
			const zonas = bloqueo.razon_bloqueo?.replace(PREFIJO_RAZON_DOLOR, '').toLowerCase() ?? null;
			const frase = M.biblioteca.bloqueadoPorDolor(zonas);
			return bloqueo.fecha_revision === null
				? frase
				: `${frase} ${M.biblioteca.fraseRevision(FORMATO_FECHA.format(bloqueo.fecha_revision))}`;
		}
		switch (relacion) {
			case 'actual': {
				const siguiente = cadena[indice + 1];
				return siguiente
					? M.biblioteca.relacionActual(siguiente.nombre)
					: M.biblioteca.relacionActualExtremo;
			}
			case 'anterior_superada':
				return M.biblioteca.relacionSuperada(actual?.nombre ?? '');
			case 'siguiente':
				return M.biblioteca.relacionSiguiente(actual?.nombre ?? '');
			case 'mas_adelante':
				return M.biblioteca.relacionMasAdelante(actual?.nombre ?? '');
			case 'fuera_por_equipo':
				return M.biblioteca.relacionFueraEquipo;
			case 'fuera_por_dolor': {
				const zonas = (perfil?.zonas_dolor_preexistente ?? [])
					.filter((z) => ejercicio.zonas_involucradas.includes(z))
					.map((z) => etiquetaZona(z).toLowerCase())
					.join(', ');
				return M.biblioteca.relacionFueraDolor(zonas);
			}
			case 'fuera_por_eleccion':
				return M.biblioteca.relacionFueraEleccion;
			default:
				return '';
		}
	}

	export function segundaLineaCadena(
		variante: Ejercicio,
		ejercicio: Ejercicio,
		perfil: Perfil | null,
		estados: readonly EstadoEjercicio[],
		catalogo: readonly Ejercicio[],
		errorLectura: string | null,
	): string {
		if (variante.id === ejercicio.id) return M.biblioteca.esteEjercicio;
		const p = errorLectura === null ? perfil : null;
		if (!p) return M.biblioteca.nivelDeEjercicio(variante.nivel_requerido, false);
		const r = relacionConPersona(variante, p, estados, catalogo);
		switch (r) {
			case 'actual':
				return M.biblioteca.relacionConNivel(M.biblioteca.etiquetaRelacion.actual, variante.nivel_requerido);
			case 'anterior_superada':
				return M.biblioteca.relacionConNivel(M.biblioteca.etiquetaRelacion.anterior_superada, variante.nivel_requerido);
			case 'siguiente':
				return M.biblioteca.relacionConNivel(M.biblioteca.etiquetaRelacion.siguiente, variante.nivel_requerido);
			case 'mas_adelante':
				return M.biblioteca.relacionConNivel(M.biblioteca.etiquetaRelacion.mas_adelante, variante.nivel_requerido);
			case 'fuera_por_equipo':
				return M.biblioteca.fueraPorAnclaje;
			case 'fuera_por_dolor': {
				const zonas = p.zonas_dolor_preexistente
					.filter((z) => variante.zonas_involucradas.includes(z))
					.map((z) => etiquetaZona(z).toLowerCase())
					.join(', ');
				return M.biblioteca.fueraPorDolor(zonas);
			}
			case 'en_pausa_por_dolor':
				return M.biblioteca.nivelDeEjercicio(variante.nivel_requerido, true);
			case 'fuera_por_eleccion':
				return M.biblioteca.fueraPorEleccion;
		}
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { actualizarPerfil } from '$lib/db/perfil';
	import { cambiarVarianteActual } from '$lib/db/estado';
	import { bajarVariante, cambiarHacia } from '$lib/motor/progresion';
	import { evaluarDejarFuera, type ResultadoDejarFuera } from '$lib/motor/dejar-fuera';
	import { alIncluir, movimientosFueraValidos } from '$lib/motor/movimientos-fuera';
	import { cadenaDe, idBaseDe, idVarianteActualDe, relacionConPersona } from '$lib/motor/variante-actual';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { textoDeError } from '$lib/errores/texto';
	import Boton from './Boton.svelte';
	import Modal from './Modal.svelte';

	type Propuesta = Extract<ReturnType<typeof cambiarHacia>, { tipo: 'cambio' }>;
	type Dialogo =
		| { tipo: 'bajar'; propuesta: Propuesta }
		| { tipo: 'usar'; propuesta: Propuesta; exigente: boolean }
		| { tipo: 'dejarFuera'; resultado: Extract<ResultadoDejarFuera, { tipo: 'si' }> }
		| { tipo: 'tope'; nombres: [string, string] }
		| { tipo: 'sinEjercicios' }
		| null;

	let {
		ejercicio,
		perfil = $bindable(),
		estados,
		errorLectura,
		parrafoRelacion = $bindable(),
		children,
	}: {
		ejercicio: Ejercicio;
		perfil: Perfil | null | undefined;
		estados: EstadoEjercicio[] | null;
		errorLectura: string | null;
		parrafoRelacion?: HTMLElement;
		children: Snippet;
	} = $props();

	const catalogo = [...obtenerCatalogo()];
	let dialogo = $state<Dialogo>(null);
	let guardando = $state(false);

	$effect(() => {
		if (errorLectura !== null) dialogo = null;
	});

	let cadena = $derived(cadenaDe(ejercicio, catalogo));
	let indice = $derived(cadena.findIndex((e) => e.id === ejercicio.id));
	let anterior = $derived(indice > 0 ? cadena[indice - 1] : undefined);
	let relacion = $derived(
		perfil && estados ? relacionConPersona(ejercicio, perfil, estados, catalogo) : null,
	);
	let movimientoFuera = $derived(
		perfil ? movimientosFueraValidos(perfil, catalogo).includes(idBaseDe(ejercicio, catalogo)) : false,
	);
	let otraVariantePuedeSalir = $derived(
		perfil && estados
			? cadena.some(
				(v) => v.id !== ejercicio.id && ![
					'en_pausa_por_dolor', 'fuera_por_equipo', 'fuera_por_dolor', 'fuera_por_eleccion',
				].includes(relacionConPersona(v, perfil!, estados, catalogo)),
			)
			: false,
	);
	let nombreActual = $derived(
		perfil
			? catalogo.find((e) => e.id === idVarianteActualDe(ejercicio, perfil!, catalogo))?.nombre ?? ejercicio.nombre
			: ejercicio.nombre,
	);
	let mostrarDejarFuera = $derived(
		!movimientoFuera && relacion !== null && (relacion === 'actual'
			|| relacion === 'anterior_superada'
			|| relacion === 'siguiente'
			|| relacion === 'mas_adelante'
			|| otraVariantePuedeSalir),
	);

	function abrirBajar(): void {
		if (!perfil || !anterior || !estados) return;
		const resultado = bajarVariante(ejercicio, catalogo, perfil, estados);
		if (resultado.tipo === 'cambio') dialogo = { tipo: 'bajar', propuesta: resultado };
	}

	function abrirUsar(): void {
		if (!perfil || !estados) return;
		const resultado = cambiarHacia(ejercicio.id, catalogo, perfil.objetivo, estados);
		if (resultado.tipo === 'cambio') {
			dialogo = { tipo: 'usar', propuesta: resultado, exigente: relacion === 'siguiente' };
		}
	}

	async function confirmarCambio(propuesta: Propuesta): Promise<void> {
		if (!perfil || guardando) return;
		guardando = true;
		try {
			await cambiarVarianteActual({ ...propuesta.estado_nuevo });
			perfil = {
				...perfil,
				variantes_actuales: { ...perfil.variantes_actuales, ...propuesta.variantes_actuales },
			};
			dialogo = null;
			anunciarPolite(M.biblioteca.anuncioBajar(propuesta.destino.nombre));
			await tick();
			parrafoRelacion?.focus();
		} catch (e) {
			anunciarAssertive(textoDeError(e, 'ERR-DB-WRITE'));
		} finally {
			guardando = false;
		}
	}

	function nombresDeFuera(p: Perfil): [string, string] {
		const nombres = movimientosFueraValidos(p, catalogo).map((id) => {
			const base = catalogo.find((e) => e.id === id);
			if (!base) return '';
			const actualId = idVarianteActualDe(base, p, catalogo);
			return catalogo.find((e) => e.id === actualId)?.nombre ?? base.nombre;
		});
		return [nombres[0] ?? '', nombres[1] ?? ''];
	}

	function abrirDejarFuera(): void {
		if (!perfil || !estados) return;
		const resultado = evaluarDejarFuera(perfil, ejercicio, catalogo, estados);
		if (resultado.tipo === 'si') {
			dialogo = { tipo: 'dejarFuera', resultado };
		} else if (resultado.tipo === 'tope') {
			dialogo = { tipo: 'tope', nombres: nombresDeFuera(perfil) };
		} else {
			dialogo = { tipo: 'sinEjercicios' };
		}
	}

	async function confirmarDejarFuera(resultado: Extract<ResultadoDejarFuera, { tipo: 'si' }>): Promise<void> {
		if (!perfil || guardando) return;
		guardando = true;
		try {
			await actualizarPerfil({ movimientos_fuera: [...resultado.movimientos_fuera] });
			perfil = { ...perfil, movimientos_fuera: resultado.movimientos_fuera };
			dialogo = null;
			anunciarPolite(M.biblioteca.anuncioDejarFuera);
			await tick();
			parrafoRelacion?.focus();
		} catch (e) {
			anunciarAssertive(textoDeError(e, 'ERR-DB-WRITE'));
		} finally {
			guardando = false;
		}
	}

	async function incluir(): Promise<void> {
		if (!perfil || guardando) return;
		guardando = true;
		try {
			const lista = [...alIncluir(perfil, ejercicio, catalogo)];
			await actualizarPerfil({ movimientos_fuera: lista });
			perfil = { ...perfil, movimientos_fuera: lista };
			anunciarPolite(M.biblioteca.anuncioIncluir);
			await tick();
			parrafoRelacion?.focus();
		} catch (e) {
			anunciarAssertive(textoDeError(e, 'ERR-DB-WRITE'));
		} finally {
			guardando = false;
		}
	}
</script>

{#if errorLectura === null && perfil && estados}
	{#if relacion === 'actual' && anterior}
		<Boton variante="secundario" onclick={abrirBajar}>{M.biblioteca.botonBajar(anterior.nombre)}</Boton>
	{:else if relacion === 'anterior_superada' || relacion === 'siguiente'}
		<Boton variante="secundario" onclick={abrirUsar}>{M.biblioteca.botonUsarVariante}</Boton>
	{/if}
{/if}

{@render children()}

{#if errorLectura === null && perfil && estados}
	{#if movimientoFuera}
		<Boton variante="secundario" onclick={incluir}>{M.biblioteca.botonIncluir}</Boton>
	{:else if mostrarDejarFuera}
		<Boton variante="secundario" onclick={abrirDejarFuera}>{M.biblioteca.botonDejarFuera}</Boton>
	{/if}
{/if}

{#if dialogo?.tipo === 'bajar'}
	{@const propuesta = dialogo.propuesta}
	<Modal abierto={true} titulo={M.biblioteca.tituloBajar} alCerrar={() => { dialogo = null; }}>
		<p>{M.biblioteca.confirmarBajar(propuesta.destino.nombre, nombreActual)}</p>
		{#snippet acciones()}
			<Boton onclick={() => confirmarCambio(propuesta)} deshabilitado={guardando}>{M.biblioteca.botonConfirmarBajar}</Boton>
			<Boton variante="secundario" onclick={() => { dialogo = null; }} deshabilitado={guardando}>{M.biblioteca.cancelar}</Boton>
		{/snippet}
	</Modal>
{:else if dialogo?.tipo === 'usar'}
	{@const propuesta = dialogo.propuesta}
	{@const exigente = dialogo.exigente}
	<Modal abierto={true} titulo={M.biblioteca.tituloCambiarVariante} alCerrar={() => { dialogo = null; }}>
		<p>{M.biblioteca.confirmarUsarVariante(propuesta.destino.nombre, nombreActual, exigente)}</p>
		{#snippet acciones()}
			<Boton onclick={() => confirmarCambio(propuesta)} deshabilitado={guardando}>{M.biblioteca.botonConfirmarCambiar}</Boton>
			<Boton variante="secundario" onclick={() => { dialogo = null; }} deshabilitado={guardando}>{M.biblioteca.cancelar}</Boton>
		{/snippet}
	</Modal>
{:else if dialogo?.tipo === 'dejarFuera'}
	{@const resultado = dialogo.resultado}
	<Modal abierto={true} titulo={M.biblioteca.tituloDejarFuera} alCerrar={() => { dialogo = null; }}>
		<p>{M.biblioteca.confirmarDejarFuera(nombreActual)}</p>
		{#snippet acciones()}
			<Boton onclick={() => confirmarDejarFuera(resultado)} deshabilitado={guardando}>{M.biblioteca.botonConfirmarDejarFuera}</Boton>
			<Boton variante="secundario" onclick={() => { dialogo = null; }} deshabilitado={guardando}>{M.biblioteca.cancelar}</Boton>
		{/snippet}
	</Modal>
{:else if dialogo?.tipo === 'tope'}
	{@const nombres = dialogo.nombres}
	<Modal abierto={true} titulo={M.biblioteca.tituloMaximoFuera} alCerrar={() => { dialogo = null; }}>
		<p>{M.biblioteca.cuerpoMaximoFuera(nombres[0], nombres[1])}</p>
	</Modal>
{:else if dialogo?.tipo === 'sinEjercicios'}
	<Modal abierto={true} titulo={M.biblioteca.tituloSinEjercicios} alCerrar={() => { dialogo = null; }}>
		<p>{M.biblioteca.cuerpoSinEjercicios}</p>
	</Modal>
{/if}
