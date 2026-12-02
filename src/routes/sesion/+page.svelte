<script lang="ts">
	import { liveQuery } from 'dexie';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { obtenerPerfil } from '$lib/db/perfil';
	import { obtenerEstadosTodos } from '$lib/db/estado';
	import { obtenerHistorial, obtenerUltimaSesion } from '$lib/db/sesiones';
	import { enfocarPrincipal } from '$lib/a11y/foco';
	import { anunciarPolite, anunciarAssertive } from '$lib/a11y/live-region';
	import { mensajePara } from '$lib/errores/mensajes';
	import { M } from '$lib/mensajes/ui';
	import { elegirSplit, determinarTipoSesion } from '$lib/motor/split';
	import { generarSesion } from '$lib/motor/generador';
	import { esSesionDeChequeo } from '$lib/motor/chequeo';
	import { registrarReporte, buscarSustitutoDelReporte } from '$lib/sesion/reporte-dolor';
	import { calcularDatosDeCierre } from '$lib/sesion/datos-de-cierre';
	import { contarSeriesDeSesion, textoEjercicioCompletado, textoSerieConDescanso } from '$lib/sesion/anuncios-de-serie';
	import { type VistaPrevia } from '$lib/motor/vista-previa';
	import { type SugerenciaProgresion } from '$lib/motor/progresion-sugerida';
	import { rules } from '$lib/motor/reglas';
	import { type ProgresoSemanal } from '$lib/ui/progreso-semanal';
	import { obtenerCatalogo } from '$lib/catalogo/estado';
	import { obtenerEjercicio } from '$lib/catalogo/consultas';
	import { vibrar } from '$lib/haptica/vibrar';
	import { sonar, precargar } from '$lib/sonido/reproducir';
	import { reproducirSesion, reproducirFondo } from '$lib/sonido/musica';
	import { anunciarError } from '$lib/errores/anunciar';
	import {
		obtenerSesion,
		comenzar,
		restaurar,
		completarSerie,
		siguienteEjercicio,
		sustituir,
		cancelar,
		descartar,
		cerrar,
	} from '$lib/stores/sesion.svelte';
	import { obtenerSesionEnCurso, borrarSesionEnCurso } from '$lib/db/sesion-en-curso';
	import type { SesionEnCursoGuardada } from '$lib/db/db';
	import Boton from '$lib/components/Boton.svelte';
	import Cabecera from '$lib/components/Cabecera.svelte';
	import Card from '$lib/components/Card.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import BarraAccion from '$lib/components/BarraAccion.svelte';
	import CierreSesion from '$lib/components/CierreSesion.svelte';
	import DescansoSesion from '$lib/components/DescansoSesion.svelte';
	import DolorSesion from '$lib/components/DolorSesion.svelte';
	import EjercicioSesion from '$lib/components/EjercicioSesion.svelte';
	import PostSerieSesion from '$lib/components/PostSerieSesion.svelte';
	import Bandera from '$lib/components/iconos/Bandera.svelte';
	import type { SesionCompletada, SesionEnCurso, Ejercicio, EstadoEjercicio, EjercicioPlanificado, Zona } from '$lib/motor/schema';
	import {
		siguienteSubvista,
		armarEventoCerrarSerie,
		type Evento,
		type Subvista as SubvistaMaquina,
		type Contexto,
		type OrigenDolor,
	} from '$lib/sesion/fases';

	// El h1 dice dónde estás: en ejercicio, el nombre del ejercicio;
	// en descanso, Descanso; al reportar dolor, Reportar dolor; al
	// corregir, Corregir cantidad. Una ref para ese h1: el foco cae ahí
	// al cambiar de fase, como antes caía en el h2.
	let refFase = $state<HTMLElement>();
	// Foco al h1 de la pantalla cuando la generación de sesión falla: ese
	// bloque no tiene fase propia, así que no lo cubre el efecto de abajo.
	let refTitulo = $state<HTMLElement>();
	// La rama de reanudar enfoca su propio título.
	let refReanudar = $state<HTMLElement>();
	let subvista = $state<SubvistaMaquina>('EJERCICIO');
	// undefined = aún no se consultó el respaldo; null = no hay.
	let respaldo = $state<SesionEnCursoGuardada | null | undefined>(undefined);
	let repsReales = $state(0);
	let ajustando = $state(false);
	// En DESCANSO, reemplaza el Temporizador por un Contador para corregir
	// la última serie. Al confirmar, vuelve al descanso.
	let modoAjusteDescanso = $state(false);
	let rirSeleccionado: string | null = $state(null);
	let errorEsfuerzo: string | null = $state(null);
	let errorGeneracion = $state<string | null>(null);
	let completada = $state<SesionCompletada | null>(null);
	let cerrando = $state(false);
	let errorCerrar = $state<string | null>(null);
	let rachaCierre = $state<number | null>(null);
	let vistaPreviaCierre = $state<VistaPrevia | null>(null);
	// Progreso de la semana en curso al cierre, calculado con historial fresco.
	let progresoCierre = $state<ProgresoSemanal | null>(null);
	let zonasDolor = $state<Zona[]>([]);
	let reportandoDolor = $state(false);
	let errorDolor = $state<string | null>(null);
	let sustitutoPropuesto = $state<Ejercicio | null>(null);
	// false = botón "Empezar"; true = Temporizador corriendo.
	let sosteniendo = $state(false);
	// null = no se calcularon (sesión no fue de chequeo o no se cerró).
	let sugerenciasProgresion = $state<SugerenciaProgresion[] | null>(null);
	// El bloqueo persistente sale UNA vez por reporte; al revisar las
	// zonas y confirmar de nuevo, se amplía en vez de duplicar.
	let zonasYaBloqueadas = $state<Zona[]>([]);
	// Desde donde se abrió el reporte de dolor: cancelar vuelve ahí;
	// null fuera del flujo (invariante que mantiene transicionar). Si
	// fue el descanso, el temporizador rearranca completo (no hay
	// registro del restante); preferible a darlo por terminado.
	let origenDolor = $state<OrigenDolor | null>(null);
	let estadosParaSustituir: EstadoEjercicio[] | null = null;

	let perfil = $state<Awaited<ReturnType<typeof obtenerPerfil>> | null | undefined>(undefined);
	let estados = $state<Awaited<ReturnType<typeof obtenerEstadosTodos>> | undefined>(undefined);
	let historial = $state<Awaited<ReturnType<typeof obtenerHistorial>> | undefined>(undefined);
	// null = sin sesiones; undefined = cargando.
	let ultimaSesion = $state<Awaited<ReturnType<typeof obtenerUltimaSesion>> | null | undefined>(undefined);

	$effect(() => {
		const sub = liveQuery(() => obtenerPerfil()).subscribe({
			next: (v) => { perfil = v ?? null; },
			error: (e) => { errorGeneracion = mensajePara((e as { code?: string }).code ?? 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerEstadosTodos()).subscribe({
			next: (v) => { estados = v; },
			error: (e) => { errorGeneracion = mensajePara((e as { code?: string }).code ?? 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerHistorial()).subscribe({
			next: (v) => { historial = v; },
			error: (e) => { errorGeneracion = mensajePara((e as { code?: string }).code ?? 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	$effect(() => {
		const sub = liveQuery(() => obtenerUltimaSesion()).subscribe({
			next: (v) => { ultimaSesion = v ?? null; },
			error: (e) => { errorGeneracion = mensajePara((e as { code?: string }).code ?? 'ERR-DB-READ'); },
		});
		return () => sub.unsubscribe();
	});

	// Respaldo: se consulta UNA vez al entrar. Si la lectura falla, seguimos
	// como si no hubiera.
	$effect(() => {
		obtenerSesionEnCurso(Date.now()).then(
			(r) => {
				respaldo = obtenerSesion() === null ? r : null;
				if (respaldo !== null) subvista = 'REANUDAR';
			},
			() => {
				respaldo = null;
			},
		);
	});

	// Pista de sesión al entrar, fondo al salir. Sin dependencias
	// reactivas, así que el cleanup corre solo en unmount.
	$effect(() => {
		reproducirSesion();
		return () => {
			reproducirFondo();
		};
	});

	// Punto único de consumo de la máquina: los handlers hacen su I/O
	// (Dexie, anuncios, sonido, háptica) y esta decide la fase siguiente.
	function transicionar(evento: Evento): void {
		const contexto: Contexto = { origenDolor };
		const resultado = siguienteSubvista(subvista, evento, contexto);
		if (resultado.tipo === 'ir-a') {
			subvista = resultado.subvista;
			if (evento.tipo === 'abrirDolor') {
				origenDolor = evento.desde;
			} else if (esSalidaDelFlujoDolor(evento)) {
				origenDolor = null;
			}
		} else if (resultado.tipo === 'error') {
			// Hoy no se produce desde el cableado; si ocurre, no navega.
		}
	}

	function esSalidaDelFlujoDolor(evento: Evento): boolean {
		// omitirPatron sale del flujo solo si no hay sustituto; si lo
		// hay, ya lo absorbió confirmarZonas.
		return (
			evento.tipo === 'cancelarDolorZonas' ||
			evento.tipo === 'continuarSustituto' ||
			evento.tipo === 'interrumpirPorDolor' ||
			(evento.tipo === 'omitirPatron' && sustitutoPropuesto === null)
		);
	}

	// Nombre del ejercicio con respaldo al id crudo cuando el catálogo
	// aún no cargó.
	function nombreEjercicio(id: string): string {
		return obtenerEjercicio(id)?.nombre ?? id;
	}

	function manejarReanudar() {
		if (!respaldo) return;
		const s = respaldo.sesion;
		restaurar(s);
		respaldo = null;
		const slot = s.plan[s.indice_ejercicio];
		// Serie completada en el ejercicio actual con series pendientes:
		// la app se cerró durante el descanso, que ya concluyó. Polite,
		// como el de omitir: el foco lee el ejercicio y este llega después.
		const enDescanso = slot !== undefined && s.indice_serie > 0 && s.indice_serie < slot.series;
		anunciarPolite(enDescanso ? M.sesion.tiempoDescansoConcluido : M.sesion.anuncioReanudada);
		vibrar('inicio');
		sonar('inicio-serie');
		transicionar({ tipo: 'reanudar' });
	}

	async function manejarEmpezarDeNuevo() {
		respaldo = null;
		await borrarSesionEnCurso();
		transicionar({ tipo: 'empezarNueva' });
	}

	// Salida SEGURA: la sesión se persiste paso a paso, así que salir no
	// la pierde; al reentrar, REANUDAR ofrece continuar.
	function volverAlInicio() {
		goto(resolve('/'));
	}

	// En CIERRE el store queda null a propósito: sin esta guarda se
	// generaría sesión nueva mientras se muestra el resumen.
	$effect(() => {
		if (subvista === 'CIERRE' || subvista === 'REANUDAR') return;
		if (respaldo === undefined) return;
		if (obtenerSesion() !== null) return;
		if (errorGeneracion !== null) return;
		if (!perfil || estados === undefined || historial === undefined || ultimaSesion === undefined) return;
		if (perfil === null) {
			errorGeneracion = M.sesion.errorSinPerfil;
			return;
		}

		const catalogo = [...obtenerCatalogo()];
		const { split } = elegirSplit(perfil.dias_semana, perfil.nivel_experiencia);
		const tipo = determinarTipoSesion(split, ultimaSesion ?? null);
		const generacion = generarSesion(tipo, perfil, catalogo, estados, historial);

		if (generacion.plan.length === 0) {
			errorGeneracion = M.sesion.errorPlanVacio;
			// Estado que bloquea la pantalla: el usuario debe conocerlo
			// de inmediato (convenciones-ui.md, anuncios por región viva).
			anunciarAssertive(M.sesion.errorPlanVacio);
			return;
		}

		comenzar(generacion.plan, tipo, Date.now());
		vibrar('inicio');
		if (generacion.patrones_sin_pool.length > 0) {
			anunciarPolite(M.sesion.anuncioPatronesSinPool);
		} else if (esSesionDeChequeo(historial, Date.now())) {
			anunciarPolite(M.sesion.avisoChequeo);
		}
	});

	// El bloque de error de generación no es una fase de la máquina: sin
	// esto el foco queda huérfano en <body> cuando el plan sale vacío.
	$effect(() => {
		if (errorGeneracion !== null) enfocarPrincipal(refTitulo);
	});

	// Foco al h1/h2 que nombra cada subvista. La lectura de slot?.ejercicio_id
	// y de completada fuerza la reejecución al cambiar de ejercicio y al
	// llegar el resultado del cierre.
	$effect(() => {
		const slot = sesion?.plan[sesion.indice_ejercicio];
		void slot?.ejercicio_id;
		void completada;

		// Cada rama llama con la ref literal: la regla de invariantes exige
		// que el argumento de enfocarPrincipal sea un identificador ligado
		// por bind:this a un h1/h2, no una variable intermedia.
		if (subvista === 'REANUDAR') enfocarPrincipal(refReanudar);
		else if (subvista === 'EJERCICIO') enfocarPrincipal(refFase);
		else if (subvista === 'DESCANSO') enfocarPrincipal(refFase);
		else if (subvista === 'DOLOR_ZONAS') enfocarPrincipal(refFase);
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
			} else if (subvista === 'POST_SERIE') {
				ev.preventDefault();
				transicionar({ tipo: 'cancelarPostSerie' });
			} else if (subvista === 'DESCANSO') {
				ev.preventDefault();
				if (modoAjusteDescanso) {
					modoAjusteDescanso = false;
				} else {
					manejarFinDescanso();
				}
			}
			// EJERCICIO, REANUDAR, CIERRE: no cancelan; el layout navega.
		};
		window.addEventListener('volveratras', handler);
		return () => window.removeEventListener('volveratras', handler);
	});

	let sesion = $derived(obtenerSesion());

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
		return M.sesion.titulo;
	});

	// La pregunta de esfuerzo sale solo en la sesión de chequeo y solo en
	// la última serie de cada ejercicio.
	let esChequeo = $derived(
		sesion !== null && historial !== undefined && esSesionDeChequeo(historial, sesion.fecha_inicio),
	);
	let mostrarPreguntaEsfuerzo = $derived.by(() => {
		const s = sesion;
		if (!s || !esChequeo) return false;
		const slot = s.plan[s.indice_ejercicio];
		return slot !== undefined && s.indice_serie + 1 >= slot.series;
	});

	function manejarSerieTerminada() {
		vibrar('fin');
		const s = sesion;
		const slot = s?.plan[s.indice_ejercicio];
		if (!s || !slot) return;
		if (mostrarPreguntaEsfuerzo) {
			transicionar(
				armarEventoCerrarSerie({
					indiceEjercicio: s.indice_ejercicio,
					totalEjercicios: s.plan.length,
					serieCompletada: s.indice_serie + 1,
					totalSeries: slot.series,
					esChequeo,
				}),
			);
		} else {
			manejarCierreDeSerieNormal(slot.reps_objetivo, null, slot);
		}
	}

	// Isométricos: parar el cronómetro ES terminar la serie; los segundos
	// quedan registrados como la cantidad de la serie.
	function manejarCronometroParado(segundos: number) {
		repsReales = segundos;
		vibrar('fin');
		const s = sesion;
		const slot = s?.plan[s.indice_ejercicio];
		if (!s || !slot) return;
		if (mostrarPreguntaEsfuerzo) {
			transicionar(
				armarEventoCerrarSerie({
					indiceEjercicio: s.indice_ejercicio,
					totalEjercicios: s.plan.length,
					serieCompletada: s.indice_serie + 1,
					totalSeries: slot.series,
					esChequeo,
				}),
			);
		} else {
			manejarCierreDeSerieNormal(segundos, null, slot);
		}
	}

	// Cierra una serie sin pregunta de esfuerzo: registra (paridad con
	// manejarContinuarPostSerie), delega la fase a transicionar y aplica
	// los efectos por destino. El avance al siguiente ejercicio vive acá
	// (no en transicionar): la máquina solo decide la fase.
	function manejarCierreDeSerieNormal(
		reps: number,
		esfuerzo: number | null,
		slot: EjercicioPlanificado,
	): void {
		const previa = sesion;
		if (!previa) return;
		const serieCompletada = previa.indice_serie + 1;
		const totalSeries = slot.series;

		completarSerie(reps, esfuerzo, Date.now());
		sonar('serie-completada');
		const s = obtenerSesion();
		if (!s) return;

		const { hechas: hechasSesion, total: totalSesion } = contarSeriesDeSesion(s);

		transicionar(
			armarEventoCerrarSerie({
				indiceEjercicio: s.indice_ejercicio,
				totalEjercicios: s.plan.length,
				serieCompletada,
				totalSeries,
				esChequeo,
			}),
		);

		if (subvista === 'CIERRE') {
			// La última serie del último ejercicio deja la sesión sin
			// ejercicio en curso, estado en el que cierra.
			siguienteEjercicio(Date.now());
			void manejarCerrar();
		} else if (subvista === 'EJERCICIO') {
			siguienteEjercicio(Date.now());
			anunciarEjercicioSiguiente(slot, hechasSesion, totalSesion);
		} else if (subvista === 'DESCANSO') {
			anunciarDescanso(serieCompletada, totalSeries, hechasSesion, totalSesion, slot.descanso_segundos);
		}
	}

	// Última serie del ejercicio con ejercicios restantes: anuncia el
	// siguiente con el avance de la sesión; el avance ya ocurrió antes
	// de llamar (M.sesion.anuncioEjercicioCompletado, armado en
	// anuncios-de-serie).
	function anunciarEjercicioSiguiente(
		slot: EjercicioPlanificado,
		hechasSesion: number,
		totalSesion: number,
	): void {
		const despues = obtenerSesion();
		const slotSiguiente = despues?.plan[despues.indice_ejercicio];
		const siguiente = slotSiguiente ? nombreEjercicio(slotSiguiente.ejercicio_id) : '';
		const texto = textoEjercicioCompletado(nombreEjercicio(slot.ejercicio_id), hechasSesion, totalSesion, siguiente);
		anunciarPolite(texto);
		vibrar('inicio');
		sonar('inicio-serie');
	}

	// Serie intermedia: anuncia la serie con su descanso y deja listo el
	// sonido de fin de descanso
	// (M.sesion.anuncioSerieConDescanso, armado en anuncios-de-serie).
	function anunciarDescanso(
		serieCompletada: number,
		totalSeries: number,
		hechasSesion: number,
		totalSesion: number,
		descansoSegundos: number,
	): void {
		const texto = textoSerieConDescanso(serieCompletada, totalSeries, hechasSesion, totalSesion, descansoSegundos);
		anunciarPolite(texto);
		sonar('inicio-descanso');
		// Precargar el Audio del fin-descanso apenas entramos: la WebView
		// pierde la primera reproducción de un Audio "frío".
		precargar('fin-descanso');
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

		const serieCompletada = previa.indice_serie + 1;
		const totalSeries = slot.series;
		const esfuerzo = mostrarPreguntaEsfuerzo ? Number(rirSeleccionado) : null;
		completarSerie(repsReales, esfuerzo, Date.now());
		sonar('serie-completada');
		const s = obtenerSesion();
		if (!s) return;
		const totalSesion = s.plan.reduce((acc, p) => acc + p.series, 0);
		const hechasSesion =
			s.plan.slice(0, s.indice_ejercicio).reduce((acc, p) => acc + p.series, 0) + s.indice_serie;
		// POST_SERIE solo se alcanza con la pregunta de esfuerzo, que solo
		// sale en la última serie del ejercicio: la serie siempre lo cierra.
		const { esFinDeSesion } = armarEventoCerrarSerie({
			indiceEjercicio: s.indice_ejercicio,
			totalEjercicios: s.plan.length,
			serieCompletada,
			totalSeries,
			esChequeo,
		});
		transicionar({ tipo: 'continuarPostSerie', esFinDeSesion });
		siguienteEjercicio(Date.now());
		const despues = obtenerSesion();
		if (despues && despues.indice_ejercicio >= despues.plan.length) {
			void manejarCerrar();
		} else {
			anunciarEjercicioSiguiente(slot, hechasSesion, totalSesion);
		}
	}

	function manejarFinDescanso() {		vibrar('descanso-fin');
		sonar('fin-descanso');
		const slot = sesion?.plan[sesion.indice_ejercicio];
		const nombre = slot ? nombreEjercicio(slot.ejercicio_id) : '';
		// indice_serie ya fue incrementado por completarSerie; +1 es 1-based.
		const s = sesion ? sesion.indice_serie + 1 : 1;
		const total = slot?.series ?? 1;
		anunciarPolite(M.sesion.anuncioSiguienteSerie(s, total, nombre));
		transicionar({ tipo: 'finDescanso' });
	}

	function abrirReporteDolor() {
		zonasDolor = [];
		errorDolor = null;
		zonasYaBloqueadas = [];
		transicionar({
			tipo: 'abrirDolor',
			desde: subvista === 'DESCANSO' ? 'DESCANSO' : 'EJERCICIO',
		});
	}

	// Validación al pulsar, no al deshabilitar: el botón queda pulsable
	// aunque no haya zonas marcadas.
	function zonasSinMarcar(): boolean {
		if (zonasDolor.length > 0) return false;
		errorDolor = M.sesion.errorSinZonasDolor;
		anunciarAssertive(errorDolor);
		(document.querySelector('#grupo-zonas-dolor input') as HTMLElement | null)?.focus();
		return true;
	}

	async function manejarConfirmarZonas(): Promise<void> {
		const s = sesion;
		if (!s || !perfil) return;
		if (zonasSinMarcar()) return;
		const slot = s.plan[s.indice_ejercicio];
		if (!slot) return;
		const ejercicioActual = obtenerEjercicio(slot.ejercicio_id);
		if (!ejercicioActual) return;

		reportandoDolor = true;
		errorDolor = null;
		try {
			const resultado = await registrarReporte(
				slot.ejercicio_id,
				[...zonasDolor],
				[...zonasYaBloqueadas],
				Date.now(),
			);
			if (resultado === 'nuevo') {
				anunciarAssertive(M.sesion.anuncioBloqueadoPorDolor);
				sonar('dolor-registrado');
			} else if (resultado === 'corregido') {
				anunciarAssertive(M.sesion.anuncioBloqueadoPorDolor);
			}
			if (resultado !== 'igual') {
				zonasYaBloqueadas = [...zonasDolor];
			}
			const { sustituto, estados } = await buscarSustitutoDelReporte(
				ejercicioActual,
				[...zonasDolor],
				[...obtenerCatalogo()],
				perfil.nivel_experiencia,
				s.plan,
			);
			estadosParaSustituir = estados;
			if (sustituto !== null) {
				sustitutoPropuesto = sustituto;
			}
			transicionar({ tipo: 'confirmarZonas', haySustituto: sustituto !== null });
		} catch (e) {
			const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
			errorDolor = mensajePara(code);
			anunciarError(code);
		} finally {
			reportandoDolor = false;
		}
	}

	function manejarContinuarSustituto() {
		if (!sustitutoPropuesto || !estadosParaSustituir) return;
		sustituir(sustitutoPropuesto, estadosParaSustituir, Date.now());
		anunciarPolite(M.sesion.anuncioContinuarSustituto(sustitutoPropuesto.nombre));
		sustitutoPropuesto = null;
		vibrar('inicio');
		sonar('inicio-serie');
		transicionar({ tipo: 'continuarSustituto' });
	}

	function manejarOmitirPatron() {
		siguienteEjercicio(Date.now());
		const despues = obtenerSesion();
		const esFinDeSesion = despues !== null && despues.indice_ejercicio >= despues.plan.length;
		transicionar({ tipo: 'omitirPatron', esFinDeSesion });
		// Polite: el foco cae en el ejercicio siguiente y lo lee primero;
		// assertive interrumpiría esa lectura, que es lo que más importa.
		anunciarPolite(M.sesion.patronOmitido);
		if (esFinDeSesion) {
			void manejarCerrar();
		}
	}

	function manejarCancelarPorDolor() {
		sonar('navegacion-atras');
		cancelar(Date.now());
		transicionar({ tipo: 'interrumpirPorDolor' });
		void manejarCerrar();
	}

	// Terminar la sesión antes de su final. Tocar el botón no termina
	// nada: abre el diálogo de confirmación (patrón de biblioteca/[id];
	// en línea desorientaba con TalkBack).
	let confirmandoTerminar = $state(false);

	// Misma fuente que el resumen de cierre: los ejecutados, que al
	// cerrar se vuelcan al historial.
	function seriesCompletadas(s: SesionEnCurso): number {
		return s.ejecutados.reduce((acc, e) => acc + e.series_completadas, 0);
	}

	// Desde REANUDAR la sesión aún no está en el store: se cuenta el respaldo.
	let tieneSeriesParaTerminar = $derived.by(() => {
		if (sesion !== null) return seriesCompletadas(sesion) > 0;
		if (respaldo !== null && respaldo !== undefined) return seriesCompletadas(respaldo.sesion) > 0;
		return false;
	});

	async function manejarConfirmarTerminar(): Promise<void> {
		const actual = obtenerSesion();
		if (actual !== null) {
			if (seriesCompletadas(actual) > 0) {
				confirmandoTerminar = false;
				transicionar({ tipo: 'salir' });
				await manejarCerrar();
			} else {
				descartar();
				confirmandoTerminar = false;
				anunciarPolite(M.sesion.anuncioSesionDescartada);
				goto(resolve('/'));
			}
			return;
		}
		const guardada = respaldo;
		if (!guardada) return;
		if (seriesCompletadas(guardada.sesion) > 0) {
			restaurar(guardada.sesion);
			respaldo = null;
			confirmandoTerminar = false;
			transicionar({ tipo: 'salir' });
			await manejarCerrar();
		} else {
			respaldo = null;
			await borrarSesionEnCurso();
			confirmandoTerminar = false;
			anunciarPolite(M.sesion.anuncioSesionDescartada);
			goto(resolve('/'));
		}
	}

	async function manejarCerrar(): Promise<void> {
		cerrando = true;
		errorCerrar = null;
		try {
			vibrar('fin');
			const resultado = await cerrar(Date.now());
			// Datos frescos post-cierre: no depender del refresco del
			// liveQuery, que podría llegar tarde y dejar la racha desfasada.
			const [perfilFresco, estadosFrescos, historialFresco] = await Promise.all([
				obtenerPerfil(),
				obtenerEstadosTodos(),
				obtenerHistorial(),
			]);
			const datos = calcularDatosDeCierre({ perfil: perfilFresco ?? null, estados: estadosFrescos,
				historial: historialFresco, resultado, catalogo: [...obtenerCatalogo()],
				reglaProgresion: rules.progresion['RULE-PROG-SESIONES-CONSEC'], ahora: Date.now() });
			rachaCierre = datos.racha;
			progresoCierre = datos.progreso;
			vistaPreviaCierre = datos.vistaPrevia;
			completada = resultado;
			if (datos.sonido !== null) {
				sonar(datos.sonido);
			}
			anunciarPolite(
				resultado.cancelada_por_dolor
					? M.sesion.anuncioSesionCancelada
					: M.sesion.anuncioSesionCompletada,
			);
			sugerenciasProgresion = datos.sugerencias;
		} catch (e) {
			const code = (e as { code?: string }).code ?? 'ERR-DB-WRITE';
			errorCerrar = mensajePara(code);
			anunciarError(code);
		} finally {
			cerrando = false;
		}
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
			sosteniendo = false;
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
		if (errorDolor !== null && zonasDolor.length > 0) errorDolor = null;
	});

	$effect(() => {
		if (subvista === 'DESCANSO') {
			const s = sesion;
			if (s) {
				const slot = s.plan[s.indice_ejercicio];
				const id = slot?.ejercicio_id;
				const ejec = s.ejecutados.find((e) => e.ejercicio_id === id);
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
{:else}
	<h1 tabindex="-1" bind:this={refTitulo}>{M.sesion.titulo}</h1>
{/if}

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
		cerrando={cerrando}
		errorCerrar={errorCerrar}
		completada={completada}
		rachaCierre={rachaCierre}
		progresoCierre={progresoCierre}
		vistaPreviaCierre={vistaPreviaCierre}
		sugerencias={sugerenciasProgresion}
		objetivo={perfil?.objetivo}
		onReintentar={manejarCerrar}
	/>
{:else if subvista === 'REANUDAR'}
	<Card>
		<h2 tabindex="-1" bind:this={refReanudar}>{M.sesion.tituloReanudar}</h2>
		<p class="text-text-secondary">{M.sesion.textoReanudar}</p>
	</Card>
	<div class="mt-6">
		<Boton variante="secundario" onclick={() => confirmandoTerminar = true}>
			<span class="inline-flex items-center gap-2">
				<Bandera tamano="1.25em" />
				{M.sesion.botonTerminarSesion}
			</span>
		</Boton>
	</div>
	<BarraAccion>
		{#snippet primaria()}
			<Boton variante="primario" tamano="grande" onclick={manejarReanudar} silencioso>{M.sesion.botonReanudar}</Boton>
		{/snippet}
		{#snippet secundaria()}
			<Boton variante="secundario" onclick={manejarEmpezarDeNuevo}>{M.sesion.botonEmpezarDeNuevo}</Boton>
		{/snippet}
	</BarraAccion>
{:else if sesion === null}
	<p>{M.sesion.cargando}</p>
{:else if subvista === 'EJERCICIO'}
	<EjercicioSesion
		sesion={sesion}
		bind:sosteniendo
		onReportarDolor={abrirReporteDolor}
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
		onAbrirReporteDolor={abrirReporteDolor}
	/>
{:else if subvista === 'DOLOR_ZONAS' || subvista === 'DOLOR_SUSTITUTO' || subvista === 'DOLOR_POOL'}
	<DolorSesion
		subvista={subvista}
		sesion={sesion}
		bind:zonasDolor
		sustitutoPropuesto={sustitutoPropuesto}
		errorDolor={errorDolor}
		reportandoDolor={reportandoDolor}
		onConfirmarZonas={manejarConfirmarZonas}
		onCancelarDolor={() => transicionar({ tipo: 'cancelarDolorZonas' })}
		onContinuarSustituto={manejarContinuarSustituto}
		onRevisarZonas={() => transicionar({ tipo: 'revisarZonas' })}
		onOmitirPatron={manejarOmitirPatron}
		onInterrumpirSesion={manejarCancelarPorDolor}
	/>
{/if}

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
