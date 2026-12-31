<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { suscribirPerfil, suscribirEstados, suscribirHistorial } from '$lib/db/consultas';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarAssertive } from '$lib/a11y/live-region';
	import { M } from '$lib/mensajes/ui';
	import { esSesionDeChequeo } from '$lib/motor/chequeo';
	import { ejercicioDeUltimaSerie, duracionDescansoPendiente,
		esDescansoEntreEjercicios, seriesHechas } from '$lib/motor/serie';
	import { datosSiguientesDe, textoEnSerie, textoEnSerieSinNombre } from '$lib/sesion/anuncios-de-serie';
	import { avisarSesion, limpiarAvisoSesion, DEMORA_EN_TURNO, DEMORA_TRAS_FOCO } from '$lib/sesion/aviso-de-sesion';
	import { avisoDeInicio, vueltaVigente } from '$lib/sesion/vuelta-elegida';
	import { obtenerVistaPrevia } from '$lib/motor/vista-previa';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { vibrar } from '$lib/haptica/vibrar';
	import { sonar } from '$lib/sonido/reproducir';
	import { obtenerSesion, comenzar, restaurar, completarSerie } from '$lib/stores/sesion.svelte';
	import { obtenerSesionEnCurso } from '$lib/db/sesion-en-curso';
	import { crearDolorEnCurso } from '$lib/sesion/dolor-en-curso.svelte';
	import { crearCambioEnCurso, descartarSinSeries } from '$lib/sesion/cambio-en-curso.svelte';
	import { crearCierre } from '$lib/sesion/cierre-en-curso.svelte';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import CambioSesion from '$lib/components/CambioSesion.svelte';
	import CierreSesion from '$lib/components/CierreSesion.svelte';
	import DescansoSesion from '$lib/components/DescansoSesion.svelte';
	import DolorSesion from '$lib/components/DolorSesion.svelte';
	import EjercicioSesion from '$lib/components/EjercicioSesion.svelte';
	import PostSerieSesion from '$lib/components/PostSerieSesion.svelte';
	import type { SesionEnCurso, EjercicioPlanificado, Perfil, EstadoEjercicio,
		SesionCompletada } from '$lib/motor/schema';
	import { siguienteSubvista, saleDelFlujoDolor, armarEventoCerrarSerie,
		type Evento, type Subvista as SubvistaMaquina, type Contexto, type OrigenDolor } from '$lib/sesion/fases';
	import { piloto } from '$lib/sesion/cableado-piloto.svelte';
	import { leerSegundosDePreparacion, segundosParaEstimar } from '$lib/sesion/ajustes-sesion';
	import { accionDePantalla, type AccionFoco } from '$lib/sesion/foco-sesion';
	import ControlPiloto from '$lib/components/ControlPiloto.svelte';
	import MusicaSesion from '$lib/components/MusicaSesion.svelte';

	// El h1 dice dónde estás: en ejercicio, el nombre del ejercicio;
	// en descanso, Descanso; al reportar dolor, Reportar dolor; al
	// corregir, Corregir cantidad. El foco cae ahí al cambiar de fase.
	let refFase = $state<HTMLElement>();
	// Mientras se guarda o si falla, el cierre no tiene resultado que
	// sirva de título: este h1 mantiene el lugar y recibe el foco al fallar.
	let refTitulo = $state<HTMLElement>();
	let subvista = $state<SubvistaMaquina>('EJERCICIO');
	// El respaldo se consulta una vez; hasta que llegue no se genera plan.
	let respaldoResuelto = $state(false);
	let repsReales = $state(0);
	let ajustando = $state(false);
	// En DESCANSO, reemplaza el Temporizador por un Contador para corregir
	// la última serie. Al confirmar, vuelve al descanso.
	let modoAjusteDescanso = $state(false);
	let rirSeleccionado: string | null = $state(null);
	let errorEsfuerzo: string | null = $state(null);
	let errorGeneracion = $state<string | null>(null);
	// Cierre natural en automático: el resultado se dice al guardar.
	let cierreAutomaticoNatural = false;
	// Desde donde se abrió el reporte de dolor: cancelar vuelve ahí;
	// null fuera del flujo (invariante que mantiene transicionar).
	let origenDolor = $state<OrigenDolor | null>(null);

	let perfil = $state<Perfil | null | undefined>(undefined);
	let estados = $state<EstadoEjercicio[] | undefined>(undefined);
	let historial = $state<SesionCompletada[] | undefined>(undefined);

	const cierre = crearCierre();
	const dolor = crearDolorEnCurso({
		sesion: () => sesion,
		perfil: () => perfil,
		subvista: () => subvista,
		origen: () => origenDolor,
		transicionar,
		cerrar: manejarCerrar,
	});
	const cambio = crearCambioEnCurso({
		sesion: () => sesion,
		perfil: () => perfil,
		estados: () => estados ?? [],
		transicionar,
		cerrar: manejarCerrar,
		volverAlInicio,
	});

	$effect(() => {
		return suscribirPerfil(
			(v) => { perfil = v; },
			(mensaje) => { errorGeneracion = mensaje; },
		);
	});

	$effect(() => {
		return suscribirEstados(
			(v) => { estados = v; },
			(mensaje) => { errorGeneracion = mensaje; },
		);
	});

	$effect(() => {
		return suscribirHistorial(
			(v) => { historial = v; },
			(mensaje) => { errorGeneracion = mensaje; },
		);
	});

	// Respaldo: se consulta UNA vez al entrar. Si hay una sesión vigente
	// y no hay otra en memoria, se restaura sin pantalla intermedia. Si la
	// lectura falla, seguimos como si no hubiera.
	$effect(() => {
		obtenerSesionEnCurso(Date.now()).then(
			(r) => {
				respaldoResuelto = true;
				if (r === null || obtenerSesion() !== null) return;
				restaurar(r.sesion);
				alEntrarALaSesion(r.sesion);
			},
			() => {
				respaldoResuelto = true;
			},
		);
	});

	// Al entrar con una sesión empezada se dice dónde sigue y se rearman
	// los ajustes. La sesión se captura al montar: el store cambia en cada
	// serie y no debe reiniciar el piloto.
	const sesionAlMontar = obtenerSesion();
	// Al montar se descarta el aviso anterior antes del efecto, que programa uno que no debe borrar.
	limpiarAvisoSesion();
	$effect.pre(() => {
		if (sesionAlMontar !== null) alEntrarALaSesion(sesionAlMontar);
		return () => piloto.salirDeLaPantalla();
	});

	function alEntrarALaSesion(s: SesionEnCurso): void {
		limpiarAvisoSesion();
		const datos = datosSiguientesDe(s);
		const frase = datos === null ? '' : textoEnSerie(datos);
		if (piloto.modo() === 'manual') {
			piloto.entrarALaPantalla(s);
			vibrar('inicio');
			sonar('inicio-serie');
			if (datos !== null) {
				avisarSesion(`${M.sesion.avisoReanudada} ${textoEnSerieSinNombre(datos)}.`, {
					demora: DEMORA_EN_TURNO,
					turno: 'espera',
				});
			}
		} else {
			piloto.entrarALaPantalla(
				s,
				M.sesion.anuncioPreparacionSerie(frase, leerSegundosDePreparacion()),
			);
		}
	}

	// Punto único de consumo de la máquina: los handlers hacen su I/O
	// (Dexie, anuncios, sonido, háptica) y esta decide la fase siguiente.
	function transicionar(evento: Evento): void {
		const contexto: Contexto = { origenDolor };
		const resultado = siguienteSubvista(subvista, evento, contexto);
		if (resultado.tipo === 'ir-a') {
			const tras = piloto.transicionar(
				subvista, evento, resultado, origenDolor,
				saleDelFlujoDolor(evento, dolor.sustituto !== null),
			);
			subvista = tras.subvista;
			origenDolor = tras.origenDolor;
		}
	}

	// Nombre del ejercicio con respaldo al id crudo cuando el catálogo
	// aún no cargó.
	function nombreEjercicio(id: string): string {
		return obtenerEjercicio(id)?.nombre ?? id;
	}

	// Salida SEGURA: la sesión se persiste paso a paso, así que salir no
	// la pierde; al reentrar se restaura y sigue en la serie en curso.
	function volverAlInicio() {
		goto(resolve('/'));
	}

	// En CIERRE el store queda null a propósito para no generar sesión nueva.
	$effect(() => {
		if (subvista === 'CIERRE') return;
		if (!respaldoResuelto) return;
		if (obtenerSesion() !== null) return;
		if (errorGeneracion !== null) return;
		if (perfil === undefined || estados === undefined || historial === undefined) return;
		if (perfil === null) {
			errorGeneracion = M.sesion.errorSinPerfil;
			return;
		}

		const catalogo = [...obtenerCatalogo()];
		const vista = obtenerVistaPrevia(
			perfil, estados, historial[0] ?? null, catalogo, segundosParaEstimar(),
			vueltaVigente(historial, Date.now()),
		);

		if (vista.plan.length === 0) {
			errorGeneracion = M.sesion.errorPlanVacio;
			// Estado que bloquea la pantalla: el usuario debe conocerlo
			// de inmediato (convenciones-ui.md, anuncios por región viva).
			anunciarAssertive(M.sesion.errorPlanVacio);
			return;
		}

		comenzar(vista.plan, vista.tipo, Date.now(), vista.decisiones, vista.vuelta);
		limpiarAvisoSesion();
		vibrar('inicio');
		const aviso = avisoDeInicio(vista.patrones_sin_pool.length > 0,
			vista.vuelta === null && esSesionDeChequeo(historial, Date.now()),
			vista.vuelta?.porcentaje ?? null);
		if (aviso !== null) avisarSesion(aviso, { demora: DEMORA_TRAS_FOCO });
	});

	$effect(() => {
		if (cierre.error !== null && refTitulo) enfocarPrincipal(refTitulo);
	});

	// Foco a la acción principal; el título lleva la ref literal.
	let accionFocoAnterior: AccionFoco | null = null;
	$effect(() => {
		void sesion?.plan[sesion.indice_ejercicio]?.ejercicio_id;
		const reenfocar = accionFoco !== accionFocoAnterior || document.activeElement === null || document.activeElement === document.body;
		accionFocoAnterior = accionFoco;
		if (accionFoco === 'titulo' && subvista === 'EJERCICIO') enfocarPrincipal(refFase);
		else if ((accionFoco === 'titulo' || accionFoco === 'corregir') && subvista === 'DESCANSO') enfocarPrincipal(refFase);
		else if (subvista === 'DOLOR_ZONAS') enfocarPrincipal(refFase);
		else if (subvista === 'CAMBIO') enfocarPrincipal(refFase);
		else if (accionFoco === 'pausar' && reenfocar) document.getElementById('piloto-pausa')?.focus();
		else if (accionFoco === 'serie' && reenfocar) document.getElementById('sesion-finalizar-serie')?.focus();
	});

	// Cerrar un diálogo devuelve el foco a Reanudar si la cuenta quedó en pausa.
	let confirmandoAnterior = false;
	$effect(() => {
		if (confirmandoAnterior && !confirmandoTerminar) {
			piloto.reanudarPorVentana();
			piloto.devolverFocoReanudar();
		}
		confirmandoAnterior = confirmandoTerminar;
	});

	let dolorAnterior = false;
	$effect(() => {
		const enDolor = subvista === 'DOLOR_ZONAS' || subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL' || subvista === 'CAMBIO';
		if (dolorAnterior && !enDolor) piloto.devolverFocoReanudar();
		dolorAnterior = enDolor;
	});

	// El gesto atrás del sistema debe retroceder dentro de la sesión en
	// las fases que tienen paso anterior; las demás fases lo dejan pasar
	// y el layout navega. Patrón de Modal: listener en window dentro
	// de un $effect con cleanup.
	$effect(() => {
		const handler = (e: Event) => {
			const ev = e as CustomEvent & { defaultPrevented: boolean };
			if (subvista === 'DOLOR_ZONAS' && origenDolor !== null) {
				ev.preventDefault();
				transicionar({ tipo: 'cancelarDolorZonas' });
			} else if (subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL') {
				ev.preventDefault();
				transicionar({ tipo: 'revisarZonas' });
			} else if (subvista === 'CAMBIO') {
				ev.preventDefault();
				transicionar({ tipo: 'cancelarCambio' });
			} else if (subvista === 'POST_SERIE') {
				ev.preventDefault();
				transicionar({ tipo: 'cancelarPostSerie' });
			} else if (subvista === 'DESCANSO' && modoAjusteDescanso) {
				ev.preventDefault();
				modoAjusteDescanso = false;
			}
			// EJERCICIO, CIERRE y el descanso sin corrección no cancelan:
			// el layout navega con el mismo manejador del botón de arriba.
		};
		window.addEventListener('volveratras', handler);
		return () => window.removeEventListener('volveratras', handler);
	});

	// Una sesión que venía del respaldo aparece cuando se resuelve la lectura.
	let sesion = $derived.by(() => {
		void respaldoResuelto;
		return obtenerSesion();
	});

	let accionFoco = $derived(accionDePantalla(sesion, subvista, piloto.modo(), modoAjusteDescanso));
	// En manual el foco sigue en el título o en el botón de la serie, pero
	// un ejercicio por tiempo en marcha necesita Pausar y su cuenta.
	let mostrarControlPiloto = $derived(
		accionFoco === 'pausar' || (accionFoco === 'corregir' && piloto.modo() === 'automatico') || (piloto.modo() === 'manual' && subvista === 'EJERCICIO' && !modoAjusteDescanso && piloto.obtenerEstado() !== null),
	);

	// El h1 dice dónde estás: el nombre del ejercicio, Descanso,
	// Reportar dolor o Corregir cantidad. Las demás fases conservan el
	// título genérico con su h2 propio.
	let tituloFase = $derived.by(() => {
		const s = sesion;
		if (s === null) return M.sesion.titulo;
		if (subvista === 'EJERCICIO') {
			const slot = s.plan[s.indice_ejercicio];
			if (!slot) return M.sesion.titulo;
			return nombreEjercicio(slot.ejercicio_id);
		}
		if (subvista === 'DESCANSO') {
			return modoAjusteDescanso ? M.sesion.corregirTitulo : M.sesion.descansoTitulo;
		}
		if (subvista === 'DOLOR_ZONAS') return M.sesion.botonReportarDolor;
		if (subvista === 'CAMBIO') return M.sesion.botonCambiarUOmitir;
		return M.sesion.titulo;
	});

	// La pregunta de esfuerzo sale solo en la última serie del chequeo.
	let esChequeo = $derived(sesion !== null && sesion.vuelta === undefined
		&& historial !== undefined && esSesionDeChequeo(historial, sesion.fecha_inicio));
	let mostrarPreguntaEsfuerzo = $derived.by(() => {
		const s = sesion;
		if (!s || !esChequeo) return false;
		const slot = s.plan[s.indice_ejercicio];
		return slot !== undefined && s.indice_serie + 1 >= slot.series;
	});

	function eventoDeCierre(s: SesionEnCurso, slot: EjercicioPlanificado, serieCompletada: number) {
		return armarEventoCerrarSerie(s, serieCompletada, slot.series, esChequeo);
	}

	function manejarSerieTerminada() {
		vibrar('fin');
		const s = sesion;
		const slot = s?.plan[s.indice_ejercicio];
		if (!s || !slot) return;
		repsReales = piloto.finalizarSerie() ?? slot.reps_objetivo;
		if (mostrarPreguntaEsfuerzo) transicionar(eventoDeCierre(s, slot, s.indice_serie + 1));
		else cerrarSerieYTransicionar(repsReales, null, slot, s, false);
	}

	// Isométricos: parar el cronómetro ES terminar la serie; los segundos
	// quedan registrados como la cantidad de la serie.
	function manejarCronometroParado(segundos: number) {
		repsReales = segundos;
		vibrar('fin');
		const s = sesion;
		const slot = s?.plan[s.indice_ejercicio];
		if (!s || !slot) return;
		if (mostrarPreguntaEsfuerzo) transicionar(eventoDeCierre(s, slot, s.indice_serie + 1));
		else cerrarSerieYTransicionar(segundos, null, slot, s, false);
	}

	// Los dos caminos que cierran un ejercicio, el de la serie y el de la
	// pregunta de esfuerzo, comparten el registro, la decisión de fase y los
	// efectos del destino. La máquina solo decide la fase.
	function cerrarSerieYTransicionar(
		reps: number,
		esfuerzo: number | null,
		slot: EjercicioPlanificado,
		previa: SesionEnCurso,
		desdePostSerie: boolean,
	): void {
		const serieCompletada = previa.indice_serie + 1;
		completarSerie(reps, esfuerzo, Date.now());
		const s = obtenerSesion();
		if (!s) return;
		const evento = eventoDeCierre(s, slot, serieCompletada);
		if (desdePostSerie) {
			transicionar({
				tipo: 'continuarPostSerie',
				esFinDeSesion: evento.esFinDeSesion,
				descanso: evento.descanso,
			});
		} else {
			transicionar(evento);
		}

		if (subvista === 'CIERRE') {
			if (!desdePostSerie) cierreAutomaticoNatural = piloto.modo() === 'automatico';
			void manejarCerrar();
		} else if (subvista === 'DESCANSO') {
			const registrado = obtenerEjercicio(ejercicioDeUltimaSerie(s)?.ejercicio_id ?? '');
			const porLado = registrado?.lados === 'por-serie';
			piloto.avisarDescanso(serieCompletada, slot.series, duracionDescansoPendiente(s),
				{ cantidad: reps, indicada: slot.reps_objetivo, porLado,
					unidad: registrado?.medido_en ?? 'repeticiones' }, esDescansoEntreEjercicios(s));
		} else {
			piloto.avisarCambioDeEjercicio();
		}
	}

	function manejarContinuarPostSerie() {
		const previa = sesion;
		if (!previa) return;
		const slot = previa.plan[previa.indice_ejercicio];
		if (!slot) return;
		if (mostrarPreguntaEsfuerzo && rirSeleccionado === null) {
			errorEsfuerzo = M.sesion.errorPostSerieSinEsfuerzo;
			anunciarAssertive(M.sesion.errorPostSerieSinEsfuerzo);
			(document.querySelector('#grupo-esfuerzo input') as HTMLElement | null)?.focus();
			return;
		}
		const esfuerzo = mostrarPreguntaEsfuerzo ? Number(rirSeleccionado) : null;
		cerrarSerieYTransicionar(repsReales, esfuerzo, slot, previa, true);
	}

	// El Temporizador pasa su restante al terminar; Omitir lo llama sin argumento.
	function manejarFinDescanso(restantes?: number): void {
		const omitido = restantes === undefined;
		const entre = sesion !== null && esDescansoEntreEjercicios(sesion);
		piloto.registrarFinDescanso(omitido, entre, restantes);
		piloto.avisarFinDescanso(omitido, piloto.modo(), entre);
		transicionar({ tipo: 'finDescanso' });
	}

	// Terminar la sesión antes de su final. Tocar el botón no termina
	// nada: abre el diálogo de confirmación (patrón de biblioteca/[id];
	// en línea desorientaba con TalkBack). El Modal lleva el foco a su
	// título al abrir y lo devuelve al cerrar.
	let confirmandoTerminar = $state(false);

	// En el descanso no hay piloto: la ventana detiene la cuenta con el
	// mismo flag que usa el reporte, sin anunciar y sin cambiar la pausa.
	function pedirTerminarDesdeDescanso(): void {
		piloto.pausarPorVentana();
		confirmandoTerminar = true;
	}

	let tieneSeriesParaTerminar = $derived(sesion !== null && seriesHechas(sesion.ejecutados) > 0);

	async function manejarConfirmarTerminar(): Promise<void> {
		const actual = obtenerSesion();
		if (actual === null) return;
		if (seriesHechas(actual.ejecutados) > 0) {
			confirmandoTerminar = false;
			transicionar({ tipo: 'salir' });
			await manejarCerrar();
		} else {
			confirmandoTerminar = false;
			descartarSinSeries(() => goto(resolve('/')));
		}
	}

	async function manejarCerrar(): Promise<void> {
		const decirResultado = cierreAutomaticoNatural && piloto.modo() === 'automatico';
		cierreAutomaticoNatural = false;
		await cierre.cerrar({ decirResultado });
	}

	// Reseteo a reps_objetivo solo en EJERCICIO. En POST_SERIE se consume el
	// valor actual, en DESCANSO se prellena con el último ejecutado.
	$effect(() => {
		if (subvista !== 'EJERCICIO') return;
		const s = sesion;
		if (!s) return;
		const slot = s.plan[s.indice_ejercicio];
		if (slot) {
			repsReales = slot.reps_objetivo;
		}
	});

	$effect(() => {
		if (subvista === 'POST_SERIE') {
			rirSeleccionado = null;
			ajustando = false;
			// La fase se puede abandonar con Atrás y volver a entrar: se
			// limpia para no arrastrar un error viejo.
			errorEsfuerzo = null;
		}
	});

	$effect(() => {
		if (rirSeleccionado !== null) errorEsfuerzo = null;
	});

	$effect(() => {
		if (dolor.error !== null && dolor.zonas.length > 0) dolor.error = null;
	});

	$effect(() => {
		if (subvista === 'DESCANSO') {
			const s = sesion;
			if (s) {
				const slot = ejercicioDeUltimaSerie(s);
				const ejec = slot === null
					? undefined
					: s.ejecutados.find((e) => e.ejercicio_id === slot.ejercicio_id);
				const ultimo = ejec?.reps_reales[ejec.reps_reales.length - 1];
				if (ultimo !== undefined) repsReales = ultimo;
			}
		}
	});
</script>

<svelte:head>
	<title>{M.sesion.titulo}</title>
</svelte:head>

<!-- Cabecera durante toda la sesión activa menos en CIERRE. En CIERRE
     la acción inferior pasa a "Continuar": nunca dos controles al mismo
     destino, y el h1 queda fuera de la barra sin botón de salida. -->
{#if subvista !== 'CIERRE'}
	<Cabecera onclick={volverAlInicio} etiqueta={M.sesion.botonVolverInicio}>
		<h1 tabindex="-1" bind:this={refFase}>{tituloFase}</h1>
	</Cabecera>
{:else if cierre.cerrando || cierre.error !== null}
	<h1 tabindex="-1" bind:this={refTitulo}>{M.sesion.titulo}</h1>
{/if}

{#if mostrarControlPiloto}<ControlPiloto enPausa={piloto.enPausa()} />{/if}
{#if errorGeneracion !== null}
	<p>{errorGeneracion}</p>
	{#if errorGeneracion === M.sesion.errorPlanVacio}
		<!-- La salida superior (BotonVolver) es la única "Volver al
		     inicio"; la primaria atiende la causa del plan vacío. -->
		<Boton variante="primario" onclick={() => goto(resolve('/config/dolor'))}>{M.sesion.botonRevisarZonas}</Boton>
	{:else}
		<Boton variante="primario" onclick={() => goto(resolve('/'))}>{M.sesion.botonVolverInicio}</Boton>
	{/if}
{:else if subvista === 'CIERRE'}
	<CierreSesion
		cerrando={cierre.cerrando}
		errorCerrar={cierre.error}
		completada={cierre.completada}
		rachaCierre={cierre.racha}
		progresoCierre={cierre.progreso}
		vistaPreviaCierre={cierre.vistaPrevia}
		recorrido={cierre.recorrido}
		sugerencias={cierre.sugerencias}
		objetivo={perfil?.objetivo}
		sonido={cierre.sonido}
		onReintentar={manejarCerrar}
	/>
{:else if sesion === null}
	<p>{M.sesion.cargando}</p>
{:else if subvista === 'EJERCICIO'}
	<EjercicioSesion
		sesion={sesion}
		onAbrirCambio={cambio.abrir}
		onReportarDolor={dolor.abrir}
		onTerminarSesion={() => confirmandoTerminar = true}
		onSerieTerminada={manejarSerieTerminada}
		onCronometroParado={manejarCronometroParado}
	/>
{:else if subvista === 'POST_SERIE'}
	<PostSerieSesion
		sesion={sesion}
		bind:repsReales
		bind:ajustando
		bind:rirSeleccionado
		mostrarPreguntaEsfuerzo={mostrarPreguntaEsfuerzo}
		errorEsfuerzo={errorEsfuerzo}
		onVolverAlEjercicio={() => transicionar({ tipo: 'cancelarPostSerie' })}
		onContinuar={manejarContinuarPostSerie}
	/>
{:else if subvista === 'DESCANSO'}
	<DescansoSesion
		sesion={sesion}
		bind:modoAjusteDescanso
		bind:repsReales
		onFinDescanso={manejarFinDescanso}
		onAbrirReporteDolor={dolor.abrir}
		onTerminarSesion={pedirTerminarDesdeDescanso}
	/>
{:else if subvista === 'CAMBIO'}
	<CambioSesion
		variante={cambio.variante}
		onCambiar={cambio.cambiar}
		onOmitir={cambio.omitir}
		onVolver={cambio.volver}
	/>
{:else if subvista === 'DOLOR_ZONAS' || subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL'}
	<DolorSesion
		subvista={subvista}
		sesion={sesion}
		bind:zonasDolor={dolor.zonas}
		sustitutoPropuesto={dolor.sustituto}
		errorDolor={dolor.error}
		reportandoDolor={dolor.reportando}
		onConfirmarZonas={() => void dolor.confirmar()}
		onCancelarDolor={() => transicionar({ tipo: 'cancelarDolorZonas' })}
		onContinuarSustituto={dolor.continuarSustituto}
		onRevisarZonas={() => transicionar({ tipo: 'revisarZonas' })}
		onOmitirPatron={dolor.omitirPatron}
		onInterrumpirSesion={dolor.interrumpir}
	/>
{/if}

<MusicaSesion conControl={!subvista.startsWith('DOLOR')} />

<!-- Confirmación de terminar la sesión: diálogo modal, no controles en
     línea (en línea desorientaba con TalkBack). El Modal lleva el foco a
     su título al abrir y lo devuelve al cerrar. -->
{#if confirmandoTerminar}
	<Modal abierto={true} titulo={M.sesion.tituloTerminarSesion} alCerrar={() => confirmandoTerminar = false}>
		<p>{tieneSeriesParaTerminar ? M.sesion.textoTerminarConSeries : M.sesion.textoTerminarSinSeries}</p>
		{#snippet acciones()}
			<Boton onclick={manejarConfirmarTerminar}>{M.sesion.botonConfirmarTerminar}</Boton>
			<Boton variante="secundario" onclick={() => confirmandoTerminar = false}>{M.sesion.botonSeguirEntrenando}</Boton>
		{/snippet}
	</Modal>
{/if}
