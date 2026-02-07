import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

import { Role } from '../../../shared/models/enums/role/role';
import { SupabaseService } from '../database/supabase/supabase-service';
import { StorageService } from '../storage/storage-service';
import { IUserProfile } from '../../../shared/models/interfaces/user/iuser-profile';
import { IRegisterData } from '../../../shared/models/interfaces/register/iregister-data';
import { IPatientRegisterData } from '../../../shared/models/interfaces/register/ipatient-register-data';
import { ISpecialistRegisterData } from '../../../shared/models/interfaces/register/ispecialist-register-data';
import { IDatabaseUserInsert } from '../../../shared/models/interfaces/user/idatabase-user-insert';
import { ISpecialtyCount } from '../../../shared/models/interfaces/statistics/ispecialty-count';


@Injectable({
  providedIn: 'root',
})
export class UserService {

  // Propiedades para los nombres de tablas
  private readonly USERS_TABLE = 'users';
  private readonly ROLES_TABLE = 'roles';

  // Almacena el perfil completo del usuario
  private userSubject = new BehaviorSubject<IUserProfile | null>(null);
  public currentUser$: Observable<IUserProfile | null> = this.userSubject.asObservable();

  constructor(private supabaseService: SupabaseService, private storageService: StorageService) { }

  /**
   * Crea el perfil del usuario en la tabla 'users' de Supabase.
   * @param uid El UID del usuario recién autenticado
   * @param registerData Los datos de registro del formulario
   * @returns Promise<void>
   */
  public async createUserProfile(uid: string, registerData: IRegisterData): Promise<void> {
    try {
      let profileImageUrl: string | null = null;

      // Subida de imagen (solo si existe el archivo)
      if (registerData.profileImageFile) {
        profileImageUrl = await this.storageService.uploadProfileImage(uid, registerData.profileImageFile);
      }

      // Obtengo el ROL
      const roleId = await this.getRoleId(registerData.roleName);

      // Mapeo de datos básicos
      const profileToInsert: IDatabaseUserInsert = {
        id: uid,

        // Datos personales
        name: registerData.name,
        surname: registerData.surname,
        dni: registerData.dni,
        date_of_birth: registerData.dateOfBirth,
        genre: registerData.genre,
        email: registerData.email,

        // Rol y estado
        role_id: roleId,
        enabled: true,

        // Imagen de perfil
        profile_image: profileImageUrl,

        // Datos condicionales
        medical_coverage: null,
        medical_specialty: null,
      };

      // Lógica condicional limpia
      if (registerData.roleName === Role.PACIENTE) {
        profileToInsert.medical_coverage = (registerData as IPatientRegisterData).medicalCoverage;
      }
      else if (registerData.roleName === Role.ESPECIALISTA) {
        profileToInsert.medical_specialty = (registerData as ISpecialistRegisterData).medicalSpecialty;
        profileToInsert.specialist_approved_by_admin = false;
      }

      // Inserción en la base de datos
      const { error: insertError } = await this.supabaseService.client
        .from(this.USERS_TABLE)
        .insert(profileToInsert);

      if (insertError) throw insertError;

    }
    catch (error) {
      console.error(`[UserService] Error en createUserProfile para UID ${uid}: `, error);
      throw error;
    }
  }

  /**
   * Actualiza el perfil del usuario en la tabla 'users' de Supabase.
   * @param uid El ID del usuario a actualizar
   * @param updatedData Los datos actualizados del perfil del usuario
   * @returns Promise<void>
   */
  public async updateUserProfile(uid: string, updatedData: Partial<IUserProfile>): Promise<void> {
    try {
      // 1. Diccionario de traducción: [Key en Angular] : [Columna en Supabase]
      const columnMap: { [key in keyof Partial<IUserProfile>]: keyof IDatabaseUserInsert } = {
        name: 'name',
        surname: 'surname',
        dni: 'dni',
        dateOfBirth: 'date_of_birth',
        genre: 'genre',
        email: 'email',
        enabled: 'enabled',
        profileImage: 'profile_image',
        medicalCoverage: 'medical_coverage',
        medicalSpecialty: 'medical_specialty',
        specialistApprovedByAdmin: 'specialist_approved_by_admin'
      };

      // 2. Construcción dinámica del Payload
      const updatePayload: Partial<IDatabaseUserInsert> = {};

      (Object.keys(updatedData) as Array<keyof IUserProfile>).forEach(key => {
        const dbColumn = columnMap[key];
        if (dbColumn) {
          // Asigno el valor al payload usando el nombre de columna correcto
          (updatePayload as any)[dbColumn] = updatedData[key];
        }
      });

      // Si no hay campos para actualizar, salgo para ahorrar una petición
      if (Object.keys(updatePayload).length === 0) return;

      // 3. Petición a Supabase
      const { error } = await this.supabaseService.client
        .from(this.USERS_TABLE)
        .update(updatePayload)
        .eq('id', uid);

      if (error) throw error;
    }
    catch (error) {
      console.error(`[UserService] Error al actualizar perfil para UID ${uid}: `, error);
      throw error;
    }
  }

  /**
   * Actualiza la imagen de perfil del usuario en la tabla 'public.users'
   * @param uid ID del usuario a actualizar
   * @param imageUrl Imagen de perfil a actualizar
   */
  public async updateUserProfileImage(uid: string, imageUrl: string): Promise<void> {
    const { error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .update({ profile_image: imageUrl })
      .eq('id', uid);

    if (error) throw error;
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

    return this.mapToIUserProfile(profile);
  }

  /**
   * Retorna todos los usuarios de la tabla 'public.users'
   * @returns Data mapeada
   */
  public async getAllUsers(): Promise<IUserProfile[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .select(`*, role:role_id!inner(name)`);

    if (error) {
      console.error('[UserService]: error en metodo getAllUsers: ', error);
      throw new Error(`Error al cargar todos los usuarios: ${error.message}`);
    }

    return data.map(item => this.mapToIUserProfile(item));
  }

  /**
   * Retorna todos los usuarios con rol 'PACIENTE' de la tabla 'users'
   * @returns Array IUserProfile con los datos mapeados
   */
  public async getAllPatientUsers(): Promise<IUserProfile[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .select(`*, role:role_id!inner(name)`)
      .eq('role.name', Role.PACIENTE);

    if (error) {
      console.error('[UserService]: error en metodo getAllPatientUsers: ', error);
      throw new Error(`Error al cargar todos los usuarios: ${error.message}`);
    }

    return data.map(item => this.mapToIUserProfile(item));
  }

  /**
   * Retorna todos los usuarios con rol 'ESPECIALISTA' de la tabla 'users'
   * @returns Array IUserProfile con los datos mapeados
   */
  public async getAllSpecialistUsers(): Promise<IUserProfile[]> {
    const { data, error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .select(`*, role:role_id!inner(name)`)
      .eq('role.name', Role.ESPECIALISTA);

    if (error) {
      console.error('[UserService]: error en metodo getAllSpecialistUsers: ', error);
      throw new Error(`Error al cargar todos los usuarios: ${error.message}`);
    }

    return data.map(item => this.mapToIUserProfile(item));
  }

  /**
   * Obtiene la cantidad de medicos agrupados por especialidad
   * @returns Promise<SpecialtyCount[]> array con especialidad y cantidad
   */
  public async getSpecialistsCountBySpecialty(): Promise<ISpecialtyCount[]> {
    const { data, error } = await this.supabaseService.client
      .from('users')
      .select('medical_specialty')
      .eq('role_id', 2)
      .not('medical_specialty', 'is', null);

    if (error) throw new Error('[UserService] Error en conteo: ' + error.message);
    if (!data?.length) return [];

    // Contamos cada ocurrencia de especialidad en los arrays de médicos
    const counts = data.reduce((acc, item) => {
      const specialties = item.medical_specialty as string[];
      if (Array.isArray(specialties)) {
        specialties.forEach(s => acc[s] = (acc[s] || 0) + 1);
      }
      return acc;
    }, {} as Record<string, number>);

    return Object.entries(counts)
      .map(([specialty, count]) => ({ specialty, count }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * Verifica si el usuario existe en la tabla 'public.users'
   * @param userEmail Correo electronico a verificar
   * @returns true | false
   */
  public async userExists(userEmail: string): Promise<boolean> {
    const { data: existingUser } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .select('email')
      .eq('email', userEmail)
      .single();

    if (existingUser) {
      return true;
    }

    return false;
  }

  /**
   * Habilita o inhabilita a un usuario
   * @param userId id del usuario
   * @param isEnabled nuevo estado de usuario
   * @returns Promise<boolean>
   */
  public async toggleUserStatus(userId: string, isEnabled: boolean): Promise<boolean> {
    const { error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .update({ enabled: isEnabled })
      .eq('id', userId);

    if (error) {
      console.error('[UserService]: Error al actualizar el campo enabled en la tabla users');
      return false;
    }

    return true;
  }

  /**
   * Actualiza el estado del campo 'specialist_approved_by_admin' a true
   * @param userId Id del usuario a aprobar
   * @returns Promise<boolean>
   */
  public async approveSpecialist(userId: string): Promise<boolean> {
    const { error } = await this.supabaseService.client
      .from(this.USERS_TABLE)
      .update({ specialist_approved_by_admin: true })
      .eq('id', userId);

    if (error) {
      console.error("[UserService] Error al aprobar especialista: ", error);
      return false;
    }

    return true;
  }

  /**
   * Mapea el resultado del JOIN de Supabase a la interfaz IUser
   * @param profile Informacion del perfil del usuario
   * @returns Objeto con los datos del usuario
   */
  private mapToIUserProfile(profile: any): IUserProfile {
    const user: IUserProfile = {
      id: profile.id || '',
      name: profile.name || '',
      surname: profile.surname || '',
      dni: profile.dni || '',
      email: profile.email || '',
      dateOfBirth: profile.date_of_birth || '',
      genre: profile.genre || '',
      enabled: profile.enabled || false,
      roleId: profile.role_id || 0,
      roleName: profile.role.name as Role,
      createdAt: new Date(profile.created_at),
      profileImage: profile.profile_image || '',
    };

    // Asignación de campos específicos por rol
    if (user.roleName === Role.ESPECIALISTA) {
      user.medicalSpecialty = profile.medical_specialty;
      user.specialistApprovedByAdmin = profile.specialist_approved_by_admin;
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
   * @returns IUserProfile | null
   */
  public getCurrentUserValue(): IUserProfile | null {
    return this.userSubject.value;
  }

  /**
   * Recarga los datos del usuario desde la base de datos y actualiza el stream.
   * @returns Promise<void>
   */
  public async refreshCurrentUser(): Promise<void> {
    const uid = this.userSubject.value?.id;
    if (!uid) return;

    try {
      const { data, error } = await this.supabaseService.client
        .from(this.USERS_TABLE)
        .select(`*, role:role_id ( name )`)
        .eq('id', uid);

      if (error) throw error;

      if (data && data.length > 0) {
        const updatedProfile = this.mapToIUserProfile(data[0]);

        // Notifico a todos los observables .currentUser$
        this.userSubject.next(updatedProfile);
      }
      else {
        console.warn(`[UserService] No se encontró el usuario con ID: ${uid}`);
      }
    }
    catch (error) {
      console.error("Error al refrescar usuario: ", error);
    }
  }

  /**
   * Devuelve el rol del usuario actual
   * @returns Rol del usuario o null
   */
  public getCurrentUserRole(): Role | null {
    return this.userSubject.value ? this.userSubject.value.roleName! : null;
  }

  /**
   * Comprueba si el usuario esta logueado
   * @returns user o null
   */
  public isLoggedIn(): boolean {
    return !!this.userSubject.value;
  }
}
