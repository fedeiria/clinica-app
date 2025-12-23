export interface IAppointmentData {
    id?: string;
    patientId: string;
    patientName?: string;
    patientSurname?: string;
    patientAge?: number;
    patientDni?: string;
    patientEmail?: string;
    specialistId: string;
    specialistName?: string;
    specialistSurname?: string;
    specialty: string;
    appointmentDate: string;
    appointmentTime: string;
    appointmentStatusId: number;
    appointmentStatusName?: string,
    comments?: string;
    hasPatientReview: boolean;
    createdBy: string;
    createdAt?: Date;
}