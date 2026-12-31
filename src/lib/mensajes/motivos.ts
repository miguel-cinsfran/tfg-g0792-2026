import { rules } from '$lib/motor/reglas';
import type { IdRegla } from '$lib/motor/schema';

const ventana = rules.ejercicio_seleccion['RULE-SEL-HISTORIAL-SESIONES'];

export const frases: Partial<Record<IdRegla, string>> = {
	'R-SEL-01': `No estuvo en tus últimas ${ventana} sesiones.`,
	'R-SEL-02': `Todos los ejercicios de este grupo estuvieron en tus últimas ${ventana} sesiones, por eso se repite.`,
	'R-SEL-03': 'Con el objetivo Fuerza se elige primero la variante más difícil disponible.',
	'R-SEL-04': 'Con el objetivo Resistencia se elige primero la variante más fácil disponible.',
	'R-SEL-05': 'Entre los disponibles, es el que llevas más tiempo sin hacer o todavía no hiciste.',
	'R-SEL-06': 'Hay otros ejercicios equivalentes. Se elige según un orden fijo.',
	'R-SEL-07': 'Es el único de este grupo disponible ahora.',
	'R-SEL-08': 'Es tu variante actual de este movimiento.',
	'R-SEL-09': 'Tu variante actual no está disponible hoy; se usa la anterior de la misma cadena.',
	'R-ELE-11': 'Lo elegiste hoy en lugar de tu variante actual.',
	'R-CAN-02': 'La cantidad se calcula a partir de la inicial de este ejercicio.',
	'R-CAN-03': 'La cantidad se calcula a partir de la que hacías en este ejercicio.',
	'R-CAN-04': 'La cantidad se ajustó al rango de tu objetivo.',
	'R-CAN-05': 'La cantidad es menor porque el ejercicio estuvo en pausa por dolor.',
	'R-CAN-08': 'La cantidad es menor porque vuelves después de una pausa larga.',
	'R-ORD-01': 'Los ejercicios de grupos distintos van en parejas: una serie de cada uno y el descanso al terminar la pareja. Con el objetivo Resistencia, los ejercicios van en circuito: una serie de cada uno y el descanso al terminar la vuelta.',
	'R-TIE-01': 'Tiene menos series para respetar la duración elegida.',
	'R-DOL-02': 'Reemplaza al ejercicio con dolor y no involucra las zonas que marcaste.',
	'R-DOL-03': 'Reemplaza al ejercicio con dolor y no involucra las zonas que marcaste.',
};

export const motivos = {
	titulo: 'Por qué este ejercicio',
	frases,
};

// Estas reglas no informan nada nuevo: se declaran con su razón para que
// una regla nueva del motor sin texto asignado haga fallar la cobertura.
export const sinFrase: Partial<Record<IdRegla, string>> = {
	'R-CAN-01': 'Vale siempre y no informa nada.',
	'R-TIE-02': 'Repite lo que ya dice R-TIE-01.',
};
