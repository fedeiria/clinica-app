import { Injectable } from '@angular/core';
import { SupabaseService } from '../database/supabase/supabase-service';
import { BehaviorSubject, Observable } from 'rxjs';

import { Role } from '../../../shared/models/enums/role';
import { IUserProfile } from '../../../shared/models/interfaces/user/iuser-profile';
import { IRegisterData } from '../../../shared/models/interfaces/register/iregister-data';
import { IPatientRegisterData } from '../../../shared/models/interfaces/register/ipatient-register-data';
import { ISpecialistRegisterData } from '../../../shared/models/interfaces/register/ispecialist-register-data';
import { IDatabaseUserInsert } from '../../../shared/models/interfaces/user/idatabase-user-insert';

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

    const profileToInsert: IDatabaseUserInsert = {
      id: uid,
      name: registerData.name,
      surname: registerData.surname,
      dni: registerData.dni,
      date_of_birth: registerData.dateOfBirth,
      genre: registerData.genre,
      email: registerData.email,
      role_id: roleId,
      enabled: true,
      profile_image: registerData.profileImageFile!,

      // Campos condicionales
      medical_coverage: null,
      medical_specialty: null,
    };

    // 2. Agregamos datos específicos según el rol
    if (registerData.roleName === Role.PACIENTE && 'medicalCoverage' in registerData) {
      profileToInsert.medical_coverage = (registerData as IPatientRegisterData).medicalCoverage;
    }

    if (registerData.roleName === Role.ESPECIALISTA && 'medicalSpecialty' in registerData) {
      profileToInsert.medical_specialty = (registerData as ISpecialistRegisterData).medicalSpecialty;
      profileToInsert.specialty_approved_by_admin = false;
    }

    // 3. Inserción (Supabase ya sabe que este objeto mapea a la tabla)
    const { error: insertError } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .insert(profileToInsert);

    if (insertError) {
      throw new Error(`Error al guardar perfil (${uid}): ${insertError.message}`);
    }
  }

  /**
   * Obtiene el perfil del usuario de la tabla 'users' y lo mapea a IUser
   * @param uid El ID del usuario
   * @param isEmailVerified Indica si el campo email_confirmed_at no es nulo
   * @returns El perfil de usuario mapeado a IUser
   */
  public async getUserProfile(uid: string): Promise<IUserProfile> {
    const { data: profile, error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .select(`*, role:role_id!inner(name)`)
      .eq('id', uid)
      .single();

    if (error || !profile) {
      throw new Error(`Error al obtener el perfil del usuario: ${error?.message || 'Perfil no encontrado'}`);
    }

    return this.mapToIUser(profile);
  }

  /**
   * Mapea el resultado del JOIN de Supabase a la interfaz IUser
   * @param profile informacion del perfil del usuario
   * @param isEmailVerified true / false para verificar el email
   * @returns objeto con los datos del usuario
   */
  private mapToIUser(profile: any): IUserProfile {
    const user: IUserProfile = {
      id: profile.id,
      name: profile.name,
      surname: profile.surname,
      dni: profile.dni,
      email: profile.email,
      dateOfBirth: profile.date_of_birth,
      genre: profile.genre,
      enabled: profile.enabled,
      roleId: profile.role_id,
      roleName: profile.role.name as Role,
      createdAt: new Date(profile.created_at),
      profileImage: profile.profile_image
    };

    // Asignación de campos específicos por rol
    if (user.roleName === Role.ESPECIALISTA) {
      user.medicalSpecialty = profile.medical_specialty;
      user.specialtyApprovedByAdmin = profile.specialty_approved_by_admin;
    }
    else if (user.roleName === Role.PACIENTE) {
      user.medicalCoverage = profile.medical_coverage;
    }

    return user;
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
    return !!this.userSubject.value;
  }
}
