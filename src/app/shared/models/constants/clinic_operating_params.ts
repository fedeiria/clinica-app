export const TIME_SLOT_INTERVAL_MINUTES = 30;
export const INITIAL_TIME_SLOT = '08:00';
export const FINAL_TIME_SLOT = '19:00';

/**
 * Días operativos de la clínica
 */
export const DAYS: { dayOfWeek: number; dayName: string }[] = [
  { dayOfWeek: 1, dayName: 'Lunes' },
  { dayOfWeek: 2, dayName: 'Martes' },
  { dayOfWeek: 3, dayName: 'Miércoles' },
  { dayOfWeek: 4, dayName: 'Jueves' },
  { dayOfWeek: 5, dayName: 'Viernes' },
  { dayOfWeek: 6, dayName: 'Sábado' },
];

/**
 * set de horarios disponibles para los turnos
 */
export const CLINIC_OPERATING_HOURS = {
  1: { start: INITIAL_TIME_SLOT, end: FINAL_TIME_SLOT }, // lunes
  2: { start: INITIAL_TIME_SLOT, end: FINAL_TIME_SLOT }, // martes
  3: { start: INITIAL_TIME_SLOT, end: FINAL_TIME_SLOT }, // miercoles
  4: { start: INITIAL_TIME_SLOT, end: FINAL_TIME_SLOT }, // jueves
  5: { start: INITIAL_TIME_SLOT, end: FINAL_TIME_SLOT }, // viernes
  6: { start: INITIAL_TIME_SLOT, end: FINAL_TIME_SLOT }, // sabado
  0: null, // domingo: cerrado
};
