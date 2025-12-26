import { Role } from '../../enums/role/role';

export interface IUserProfile {
    // === Clave principal y de Relación con auth.users ===
    id: string; 

    // === Campos Básicos ===
    name: string;
    surname: string;
    dni: string;
    email: string;

    // === Campos de Perfil ===
    dateOfBirth: string;
    genre: string;
    enabled: boolean;
    profileImage: string;
    
    // === Campo de Rol (FK a la tabla 'roles') ===
    roleId: number;
    roleName?: Role; 

    // === Campos Condicionales ===
    medicalCoverage?: string | null;
    medicalSpecialty?: string[] | null;
    specialtyApprovedByAdmin?: boolean | null;
    
    // === Campos de sistema de la DB ===
    createdAt?: Date; 
}
