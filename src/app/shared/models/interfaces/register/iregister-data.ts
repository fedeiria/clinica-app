import { Role } from "../../enums/role/role";

export interface IRegisterData {
    // Datos de Autenticación
    email: string;
    password: string;

    // Datos de Perfil Comunes
    name: string;
    surname: string;
    dni: string;
    dateOfBirth: string;
    genre: string;

    // Dato Clave para el UserService
    roleName: Role;

    // Archivos
    profileImageFile?: string | null;
}
