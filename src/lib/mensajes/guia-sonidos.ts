// Guía de los sonidos y las vibraciones en el momento en que se oyen.
// Los nombres del catálogo se citan de mensajes, no se escriben otra vez.
import type { ClaveEntrada } from '$lib/sonido/catalogo';
import type { GolpeMuestra } from '$lib/sonido/reproducir';
import { configuracion } from './configuracion';
import { kin } from './kin';

const NOMBRES = configuracion.audio.nombres;
const NOMBRES_KIN = kin.sonidos.nombres;

export type FilaGuia = {
	nombre: string;
	cuando: string;
	entrada?: ClaveEntrada;
	golpe?: GolpeMuestra;
	vibracion?: 'largo' | 'descanso-aviso' | 'corto';
};

export type GrupoGuiaSonidos = { titulo: string; filas: readonly FilaGuia[] };

export const GUIA_SONIDOS: readonly GrupoGuiaSonidos[] = [
	{
		titulo: 'Antes de empezar',
		filas: [
			{ nombre: NOMBRES.inicioPreparacion, cuando: 'Empieza el tiempo para ponerte en posición.', entrada: 'inicio-preparacion' },
			{ nombre: NOMBRES.cuentaLargada, cuando: 'Suena en cada uno de los últimos 3 segundos antes de empezar o de seguir.', entrada: 'cuenta-largada' },
			{ nombre: NOMBRES.largada, cuando: 'Es el momento de empezar.', entrada: 'largada' },
			{ nombre: NOMBRES.inicioSerie, cuando: 'En modo manual, llegaste a un ejercicio o empezó a contar el tiempo.', entrada: 'inicio-serie' },
		]
	},
	{
		titulo: 'Durante la serie',
		filas: [
			{ nombre: 'Caja', cuando: 'Marca la mitad de la repetición. En los ejercicios por tiempo, marca los segundos.', golpe: 'caja' },
			{ nombre: 'Bombo', cuando: 'Marca el final de la repetición. En los ejercicios por tiempo, marca los últimos cinco segundos.', golpe: 'bombo', entrada: 'repeticion' },
			{ nombre: NOMBRES.mitadTiempo, cuando: 'En modo automático, ya pasó la mitad del tiempo.', entrada: 'mitad-tiempo' },
			{ nombre: NOMBRES.reloj, cuando: 'En modo manual, marca cada segundo de los ejercicios por tiempo.', entrada: 'reloj' },
			{ nombre: NOMBRES.serieCompletada, cuando: 'La serie terminó y se registró.', entrada: 'serie-completada' },
		]
	},
	{
		titulo: 'En el descanso',
		filas: [
			{ nombre: NOMBRES.avisoDescanso, cuando: 'En modo manual, faltan 3 segundos.', entrada: 'aviso-descanso' },
			{ nombre: NOMBRES.finDescanso, cuando: 'En modo manual, el descanso terminó. En modo automático, suena si lo omites.', entrada: 'fin-descanso' },
		]
	},
	{
		titulo: 'Al terminar',
		filas: [
			{ nombre: NOMBRES.sesionCompletada, cuando: 'Completaste la sesión.', entrada: 'sesion-completada' },
			{ nombre: NOMBRES.racha, cuando: 'Con esta sesión completaste la semana.', entrada: 'racha' },
			{ nombre: NOMBRES.logro, cuando: 'Confirmaste una variante más difícil o una cantidad mayor.', entrada: 'logro' },
		]
	},
	{
		titulo: 'Dolor y avisos',
		filas: [
			{ nombre: NOMBRES.dolorRegistrado, cuando: 'Se guardó tu reporte de dolor.', entrada: 'dolor-registrado' },
			{ nombre: NOMBRES.ejercicioDesbloqueado, cuando: 'Un ejercicio en pausa vuelve a tu plan.', entrada: 'ejercicio-desbloqueado' },
			{ nombre: NOMBRES.listo, cuando: 'Se guardó un cambio o se completó lo que pediste.', entrada: 'listo' },
			{ nombre: NOMBRES.error, cuando: 'No se pudo completar una acción. En la pantalla está el motivo.', entrada: 'error' },
			{ nombre: NOMBRES.papelera, cuando: 'Se borraron todos tus datos.', entrada: 'papelera' },
		]
	},
	{
		titulo: 'En la app',
		filas: [
			{ nombre: NOMBRES.inicioApp, cuando: 'La app se abrió.', entrada: 'inicio-app' },
			{ nombre: NOMBRES.cambioPestania, cuando: 'Pasaste a otra pestaña.', entrada: 'cambio-pestania' },
			{ nombre: NOMBRES.navegacionAtras, cuando: 'Volviste a la pantalla anterior o cerraste una ventana.', entrada: 'navegacion-atras' },
			{ nombre: NOMBRES.seleccion, cuando: 'Confirma cada toque. Está desactivado de forma predeterminada.', entrada: 'seleccion' },
		]
	},
	{
		titulo: 'Voz de Kin',
		filas: [
			{ nombre: NOMBRES_KIN.inicio, cuando: 'Kin hace un movimiento mientras espera.', entrada: 'kin-inicio' },
			{ nombre: NOMBRES_KIN.dobleToque, cuando: 'Kin responde a tu toque.', entrada: 'kin-doble-toque' },
			{ nombre: NOMBRES_KIN.feliz, cuando: 'Kin te saluda o tiene cosquillas.', entrada: 'kin-feliz' },
			{ nombre: NOMBRES_KIN.descanso, cuando: 'Ya pasó la mitad del descanso.', entrada: 'kin-descanso' },
			{ nombre: NOMBRES_KIN.celebraSerie, cuando: 'Kin festeja la serie.', entrada: 'kin-celebra-serie' },
			{ nombre: NOMBRES_KIN.celebraSesion, cuando: 'Kin festeja la sesión.', entrada: 'kin-celebra-sesion' },
		]
	},
	{
		titulo: 'Vibraciones',
		filas: [
			{ nombre: 'Una vibración larga', cuando: 'Empieza o termina una serie, un ejercicio o el descanso.', vibracion: 'largo' },
			{ nombre: 'Tres vibraciones cortas', cuando: 'Faltan 3 segundos de descanso.', vibracion: 'descanso-aviso' },
			{ nombre: 'Una vibración corta', cuando: 'Acompaña cada segundo de la cuenta regresiva.', vibracion: 'corto' },
		]
	},
];
