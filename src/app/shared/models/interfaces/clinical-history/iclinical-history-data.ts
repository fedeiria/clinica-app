import { IDynamicData } from "../dynamic-data/idynamic-data";

export interface IClinicalHistoryData {
    id?: string;               // UUID de la historia clínica en Supabase
    appointmentId: string;     // Relación con el turno
    
    // IDs de referencia
    patientId: string;
    specialistId: string;
    
    // Datos de ayuda (Desnormalizados para visualización rápida)
    patientName?: string;
    patientSurname?: string;
    specialistName?: string;
    specialistSurname?: string;
    specialty?: string;
    
    // Datos Médicos Fijos
    height: number;
    weight: number;
    temperature: number;
    bloodPressure: string;
    observations?: string;
    
    // Datos Dinámicos (Array de objetos clave-valor)
    // En Supabase esto se guarda como una columna tipo JSONB
    dynamicData: IDynamicData[];
    
    // Auditoría y Estados
    isConfirmed: boolean;
    createdAt?: Date | string;
    appointmentDate?: string;
    appointmentTime?: string;
}
