import { AppointmentStatus } from '../../enums/appointment/appointment-status';

export interface IAppointmentData {
    id?: string;
    
    // IDs de referencia
    patientId: string;
    specialistId: string;
    
    // Datos de ayuda
    patientName?: string;
    patientSurname?: string;
    patientDateOfBirth?: string;
    patientDni?: string;
    
    specialistName?: string;
    specialistSurname?: string;
    
    specialty: string; // La especialidad del turno
    
    // Fecha y Hora
    appointmentDate: string; // Formato ISO o 'YYYY-MM-DD'
    appointmentTime: string; // Formato 'HH:mm'
    
    // Estado
    appointmentStatusId: AppointmentStatus;
    appointmentStatusName?: string;
    
    // Interacción y Reseñas
    comments?: string;           // Comentario del especialista al finalizar
    cancelReason?: string;       // Razón de cancelación (si aplica)
    rejectionReason?: string;    // Razón de rechazo (si aplica)
    
    // Flags
    hasPatientReview: boolean;
    hasMedicalHistory?: boolean;
    
    // Auditoría
    createdBy: string;
    createdAt?: Date;

    //Busqueda
    searchIndex?: string;
}
