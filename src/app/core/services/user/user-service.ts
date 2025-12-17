import { Injectable } from '@angular/core';
import { SupabaseService } from '../database/supabase/supabase-service';
import { BehaviorSubject, Observable } from 'rxjs';

import { Role } from '../../../shared/models/enums/role';
import { IUserProfile } from '../../../shared/models/intefaces/user/iuser-profile';
import { IRegisterData } from '../../../shared/models/intefaces/register/iregister-data';
import { IPatientRegisterData } from '../../../shared/models/intefaces/register/ipatient-register-data';
import { ISpecialistRegisterData } from '../../../shared/models/intefaces/register/ispecialist-register-data';

// Tipado para la inserción con Omit/Pick para asegurar que solo envio columnas válidas
type IUserProfileInsert = Omit<IUserProfile, 'created_at'>;

@Injectable({
  providedIn: 'root',
})
export class UserService {

  private readonly USERS_TABLE = 'users';
  private readonly ROLES_TABLE = 'roles';

  // Almacena el perfil completo del usuario
  private userSubject = new BehaviorSubject<IUserProfile | null>(null);
  public currentUser$: Observable<IUserProfile | null> = this.userSubject.asObservable();

  constructor(private supabaseService: SupabaseService) { }

  /**
   * Crea el perfil del usuario en la tabla 'users' de Supabase.
   * @param uid El UID del usuario recién autenticado
   * @param registerData Los datos de registro del formulario
   * @returns Promise<void>
   */
  public async createUserProfile(uid: string, registerData: IRegisterData): Promise<void> {

    // Obtención del ROL
    const roleId = await this.getRoleId(registerData.roleName);

    const profileToInsert: IUserProfileInsert = {
      id: uid,
      name: registerData.name,
      surname: registerData.surname,
      dni: registerData.dni,
      date_of_birth: registerData.dateOfBirth,
      genre: registerData.genre,
      email: registerData.email,
      role_id: roleId,
      enabled: true,

      // Campos condicionales
      medical_coverage: null,
      medical_specialty: null,
      specialty_approved_by_admin: null,

      // Condicional de Paciente
      ...(registerData.roleName === Role.PACIENTE &&
        'medicalCoverage' in registerData &&
      {
        medical_coverage: (registerData as IPatientRegisterData).medicalCoverage
      }
      ),

      // Condicional de Especialista
      ...(registerData.roleName === Role.ESPECIALISTA &&
        'medicalSpecialty' in registerData &&
      {
        medical_specialty: (registerData as ISpecialistRegisterData).medicalSpecialty,
        specialty_approved_by_admin: false,
      }
      ),
    } as IUserProfileInsert;

    // Inserción del perfil
    const { error: insertError } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .insert([profileToInsert]);

    // Lanzo throw si la inserción falla
    if (insertError) {
      throw new Error(`Error al guardar perfil (${uid}): ${insertError.message}`);
    }
  }

  /**
   * Obtiene el ID del rol del usuario en Supabase a partir del nombre del rol.
   * (USADO SOLO PARA EL REGISTRO DEL USUARIO)
   * @param roleName Nombre del rol del usuario
   * @returns Retorna el ID del rol del usuario
   */
  private async getRoleId(roleName: Role | string): Promise<number> {
    const { data, error } = await this.supabaseService.client
      .from(this.ROLES_TABLE)
      .select('id')
      .eq('name', roleName)
      .limit(1)
      .single();

    if (error || !data) {
      throw new Error(`No se pudo encontrar el ID para el rol: ${roleName}. Error: ${error?.message || 'Data not found'}`);
    }

    return data.id;
  }

  /**
   * Establece el perfil del usuario despúes de un login exitoso.
   * @param user Objeto con los datos del usuario
   */
  public setCurrentUser(user: IUserProfile | null): void {
    this.userSubject.next(user);
  }

  /**
   * Obtiene el valor actual del perfil del usuario.
   * @returns IUser | null
   * */
  public getCurrentUserValue(): IUserProfile | null {
    return this.userSubject.value;
  }

  /**
   * Comprueba si el usuario esta logueado
   * @returns user o null
   */
  public isLoggedIn(): boolean {
    return !! this.userSubject.value;
  }
}
