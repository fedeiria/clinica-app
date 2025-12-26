import { AppointmentStatus } from "../enums/appointment/appointment-status";

export const AppointmentStatusDetails = {
    [AppointmentStatus.PENDIENTE]: { label: 'Pendiente', class: 'badge bg-warning text-dark' },
    [AppointmentStatus.ACEPTADO]: { label: 'Aceptado', class: 'badge bg-info text-white' },
    [AppointmentStatus.REALIZADO]: { label: 'Realizado', class: 'badge bg-success text-white' },
    [AppointmentStatus.RECHAZADO]: { label: 'Rechazado', class: 'badge bg-danger text-white' },
    [AppointmentStatus.CANCELADO]: { label: 'Cancelado', class: 'badge bg-secondary text-white' },
};
