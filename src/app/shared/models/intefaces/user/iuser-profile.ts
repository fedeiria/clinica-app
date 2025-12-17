import { Role } from '../../enums/role';

export interface IUserProfile {
    // === Clave principal y de Relación con auth.users ===
    id: string; 

    // === Campos Básicos ===
    name: string;
    surname: string;
    dni: string;
    email: string;

    // === Campos de Perfil ===
    date_of_birth: string;
    genre: string;
    enabled: boolean;
    
    // === Campo de Rol (FK a la tabla 'roles') ===
    role_id: number;
    role_name?: Role; 

    // === Campos Condicionales ===
    medical_coverage: string | null;
    medical_specialty: string | null;
    specialty_approved_by_admin: boolean | null;
    
    // === Campos de sistema de la DB ===
    created_at?: string; 
}
