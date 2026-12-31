<script lang="ts">
	import { suscribirPerfil, suscribirHistorial } from '$lib/db/consultas';
	import type { Perfil, SesionCompletada } from '$lib/motor/schema';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import {
		HORA_VALIDA,
		leerActivados,
		guardarActivados,
		leerAvisarRacha,
		guardarAvisarRacha,
		leerDias,
		guardarDias,
		leerHora,
		guardarHora,
	} from '$lib/recordatorios/ajustes-recordatorios';
	import {
		permisoConcedido,
		pedirPermiso,
		enviarPrueba,
		abrirAjuste,
		canalActivo,
	} from '$lib/recordatorios/avisos-android';
	import { armarAvisos, ponerAlDia } from '$lib/recordatorios/poner-al-dia';
	import PantallaConfig from '$lib/components/PantallaConfig.svelte';
	import FilaInterruptor from '$lib/components/FilaInterruptor.svelte';
	import GrupoSeleccionMultiple from '$lib/components/GrupoSeleccionMultiple.svelte';
	import Boton from '$lib/components/Boton.svelte';

	let perfil = $state<Perfil | null>(null);
	let historial = $state<SesionCompletada[]>([]);
	let activados = $state(leerActivados());
	let avisarRacha = $state(leerAvisarRacha());
	let hora = $state(leerHora());
	let tienePermiso = $state(true);
	let intentoDenegado = $state(false);
	let seleccion = $state<string[]>([]);
	let textoProximo = $state<string>(M.recordatorios.pantalla.sinProximo);
	let cargado = false;
	let ultimosDias = '';

	const sinPermiso = $derived(!tienePermiso && (activados || intentoDenegado));
	const opcionesDias = M.recordatorios.pantalla.dias.map((etiqueta, i) => ({
		valor: String(i + 1),
		etiqueta,
	}));

	$effect(() => suscribirPerfil((v) => { perfil = v; }, () => {}));
	$effect(() => suscribirHistorial((v) => { historial = v; }, () => {}));

	$effect(() => {
		const actual = perfil;
		if (actual === null) return;
		const propuestos = leerDias(actual.dias_semana);
		seleccion = propuestos.map(String);
		hora = leerHora();
		ultimosDias = propuestos.join(',');
		cargado = true;
	});

	$effect(() => {
		const actual = seleccion.map(Number).sort((a, b) => a - b);
		const clave = actual.join(',');
		if (!cargado || clave === ultimosDias) return;
		ultimosDias = clave;
		guardarDias(actual);
		void ponerAlDia();
	});

	$effect(() => {
		let vigente = true;
		const comprobar = () => {
			void permisoConcedido().then((concedido) => {
				if (!vigente) return;
				tienePermiso = concedido;
				if (concedido) intentoDenegado = false;
			});
		};
		comprobar();
		document.addEventListener('visibilitychange', comprobar);
		return () => {
			vigente = false;
			document.removeEventListener('visibilitychange', comprobar);
		};
	});

	$effect(() => {
		const estado = [activados, tienePermiso, seleccion, hora, avisarRacha, perfil, historial] as const;
		let vigente = true;
		if (!estado[0] || !estado[1]) {
			textoProximo = M.recordatorios.pantalla.sinProximo;
			return;
		}
		void armarAvisos(false).then((avisos) => {
			if (!vigente) return;
			const primero = avisos[0];
			textoProximo = primero === undefined
				? M.recordatorios.pantalla.sinProximo
				: M.recordatorios.pantalla.proximo(primero.cuando, estado[3]);
		}).catch(() => {
			if (vigente) textoProximo = M.recordatorios.pantalla.sinProximo;
		});
		return () => { vigente = false; };
	});

	async function alternarActivados(): Promise<void> {
		if (activados) {
			activados = false;
			guardarActivados(false);
			avisar(M.recordatorios.pantalla.avisoDesactivados);
			void ponerAlDia();
			return;
		}
		const concedido = await pedirPermiso();
		tienePermiso = concedido;
		if (!concedido) {
			intentoDenegado = true;
			anunciarAssertive(M.recordatorios.pantalla.sinPermiso);
			return;
		}
		intentoDenegado = false;
		activados = true;
		guardarActivados(true);
		avisar(M.recordatorios.pantalla.avisoActivados);
		void ponerAlDia();
	}

	function alCambiarHora(evento: Event): void {
		const campo = evento.target as HTMLInputElement;
		if (!HORA_VALIDA.test(campo.value)) {
			campo.value = hora;
			return;
		}
		hora = campo.value;
		guardarHora(hora);
		avisar(M.recordatorios.pantalla.avisoHora(hora));
		void ponerAlDia();
	}

	function alternarRacha(): void {
		avisarRacha = !avisarRacha;
		guardarAvisarRacha(avisarRacha);
		avisar(avisarRacha
			? M.recordatorios.pantalla.avisoRachaActivado
			: M.recordatorios.pantalla.avisoRachaDesactivado);
		void ponerAlDia();
	}

	function probar(): void {
		avisar(M.recordatorios.pantalla.avisoPrueba);
		void enviarPrueba();
	}
</script>

<PantallaConfig titulo={M.configuracion.indice.recordatorios.titulo} volverA="/config">
<div class="mt-4">
	<FilaInterruptor
		nombre={M.recordatorios.pantalla.interruptor}
		estado={activados
			? M.configuracion.indice.estado.activado
			: M.configuracion.indice.estado.desactivado}
		activado={activados}
		onclick={() => void alternarActivados()}
	/>

	{#if !activados && !sinPermiso}
		<p class="mt-4 text-text-secondary">{M.recordatorios.pantalla.desactivados}</p>
	{/if}

	{#if sinPermiso}
		<div class="mt-4 flex flex-col gap-3">
			<p class="text-error">{M.recordatorios.pantalla.sinPermiso}</p>
			<Boton variante="secundario" onclick={() => void abrirAjuste()}>
				{M.recordatorios.pantalla.botonPermitir}
			</Boton>
		</div>
	{/if}

	{#if activados}
		<div class="mt-6">
			<GrupoSeleccionMultiple
				nombre="dias-recordatorios"
				leyenda={M.recordatorios.pantalla.leyendaDias}
				opciones={opcionesDias}
				bind:valores={seleccion}
			/>
		</div>

		<div class="mt-6">
			<label for="hora-recordatorios" class="block text-text-primary font-semibold mb-2">
				{M.recordatorios.pantalla.rotuloHora}
			</label>
			<input
				id="hora-recordatorios"
				type="time"
				value={hora}
				onchange={alCambiarHora}
				class="min-h-12 w-full rounded-lg border border-border-strong bg-surface-alt px-4 py-2 text-text-primary text-[1rem] touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-acento focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
			/>
		</div>

		{#if !sinPermiso}
			<p class="mt-4 text-text-primary">{textoProximo}</p>
		{/if}

		<div class="mt-6 grupo-filas">
			<FilaInterruptor
				nombre={M.recordatorios.pantalla.interruptorRacha}
				estado={avisarRacha
					? M.configuracion.indice.estado.activado
					: M.configuracion.indice.estado.desactivado}
				activado={avisarRacha}
				onclick={alternarRacha}
			/>
		</div>

		<div class="mt-6 flex flex-col gap-3">
			<Boton onclick={probar}>{M.recordatorios.pantalla.botonPrueba}</Boton>
			<Boton variante="secundario" onclick={() => void abrirAjuste(canalActivo())}>
				{M.recordatorios.pantalla.botonSonido}
			</Boton>
		</div>

		<p class="mt-6 text-text-secondary">{M.recordatorios.pantalla.notaFinal}</p>
	{/if}
</div>
</PantallaConfig>
