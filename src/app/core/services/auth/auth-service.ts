import { Injectable } from '@angular/core';
import { BehaviorSubject, firstValueFrom, Observable } from 'rxjs';

import { SupabaseService } from '../database/supabase/supabase-service';
import { UserService } from '../user/user-service';
import { Role } from '../../../shared/models/enums/role/role';
import { IUserProfile } from '../../../shared/models/interfaces/user/iuser-profile';
import { IRegisterData } from '../../../shared/models/interfaces/register/iregister-data';
import { IUserLoginRecord } from '../../../shared/models/interfaces/user/iuser-login-record';
import { AUTH_ERRORS } from '../../../shared/models/constants/auth-errors';

@Injectable({
  providedIn: 'root',
})
export class AuthService {

  // Propiedad para la tabla 'logins'
  private readonly LOGINS_TABLE = 'logins';

  // Subject para verificar que Supabase ha terminado la verificacion inicial
  private readonly authReadySubject = new BehaviorSubject<boolean>(false);
  public readonly authReady$: Observable<boolean> = this.authReadySubject.asObservable();

  constructor(private supabaseService: SupabaseService, private userService: UserService) {
    this.initializeAuthState();
  }

  /**
   * Verifica si hay una sesión activa en Supabase y recupera el perfil.
   */
  private async initializeAuthState() {
    try {
      // 1. Verifico si hay una sesión activa al cargar la app
      const { data: { session } } = await this.supabaseService.client.auth.getSession();

      if (session?.user) {
        // 2. Si hay sesión, busco los datos extendidos en la tabla 'users'
        const user = await this.userService.getUserProfile(session.user.id);

        // 3. Emito el perfil para que el Dashboard lo reciba
        this.userService.setCurrentUser(user);
      }
    }
    catch (error) {
      console.error('[AuthService] Error inicializando sesión:', error);
    }
    finally {
      // 4. Libero el Guard indicando que el chequeo terminó
      this.authReadySubject.next(true);
    }
  }

  /**
   * Inserta un nuevo usuario en la tabla 'users' de Supabase y en auth.users
   * @param registerData Objeto con los datos a insertar
   * @returns Promise<any>
   */
  async register(registerData: IRegisterData): Promise<void> {

    // Registro en Supabase Auth (auth.users)
    const { data: authData, error: authError } = await this.supabaseService.client.auth.signUp({
      email: registerData.email,
      password: registerData.password,
    });

    // Verifico si el usuario ya se encuentra registrado
    if (await this.userService.userExists(registerData.email)) {
      throw new Error('auth/email-already-in-use');
    }

    // Si la autenticación fue exitosa (el usuario se creó y se envió el email de confirmación)
    if (authData.user) {
      const authUser = authData.user;

      try {
        await this.userService.createUserProfile(authUser.id, registerData);
      }
      catch (profileError) {
        console.error('[AuthService] Error al crear perfil:', profileError);
        throw new Error('auth/profile-creation-failed');
      }

      return;
    }

    // Caso de error inesperado o datos nulos (Auth no creó el usuario)
    throw new Error('auth/registration-failed');
  }

  /**
   * Ingreso del usuario a la plataforma
   * @param email Parámetro con el dato del email
   * @param password Parámetro con el dato de la contraseña
   * @returns Promise <IUser>
   */
  async signIn(email: string, password: string): Promise<IUserProfile> {
    // 1. AUTENTICACIÓN
    const { data: signInData, error: authError } = await this.supabaseService.client.auth.signInWithPassword({ email, password });

    if (authError) {
      this.handleSupabaseAuthError(authError.message);
    }

    const authUser = signInData?.user;
    if (!authUser) throw new Error(AUTH_ERRORS.MISSING_AUTH_ERROR);

    // 2. OBTENCIÓN DE PERFIL
    let user: IUserProfile | null;
    try {
      user = await this.userService.getUserProfile(authUser.id);

      if (!user) {
        throw new Error(AUTH_ERRORS.PROFILE_MISSING);
      }
    }
    catch (error) {
      await this.supabaseService.client.auth.signOut();
      throw (error instanceof Error) ? error : new Error('auth/profile-error');
    }

    // 3. REGLAS DE ACCESO
    const isEmailVerified = !!authUser.email_confirmed_at;
    await this.checkAccessRules(user, isEmailVerified);

    // 4. REGISTRO DE LOGIN
    await this.recordUserLogin({
      userId: authUser.id,
      userAgent: navigator.userAgent
    });

    // 5. ÉXITO
    this.userService.setCurrentUser(user);
    return user;
  }

  /**
   * Maneja los errores del login
   * @param errorMessage Mensaje de error de Supabase
   */
  private handleSupabaseAuthError(errorMessage: string): void {
    if (errorMessage.includes('Email not confirmed')) {
      throw new Error(AUTH_ERRORS.EMAIL_NOT_CONFIRMED);
    }
    if (errorMessage.includes('Invalid login credentials')) {
      throw new Error(AUTH_ERRORS.INVALID_CREDENTIALS);
    }
    throw new Error(errorMessage);
  }

  /**
   * Validaciones de acceso del usuario
   * @param user Usuario a verificar
   * @param isEmailVerified Estado de la dirección de correo electrónico
   */
  private async checkAccessRules(user: IUserProfile, isEmailVerified: boolean): Promise<void> {
    // Cuenta deshabilitada (Prioridad máxima)
    if (!user.enabled) {
      await this.supabaseService.client.auth.signOut();
      throw new Error(AUTH_ERRORS.ACCOUNT_DISABLED);
    }

    // Email no verificado (Solo si no es Admin)
    if (user.roleName !== Role.ADMINISTRADOR && !isEmailVerified) {
      await this.supabaseService.client.auth.signOut();
      throw new Error(AUTH_ERRORS.EMAIL_NOT_CONFIRMED);
    }

    // Especialista no aprobado
    if (user.roleName === Role.ESPECIALISTA && !user.specialistApprovedByAdmin) {
      await this.supabaseService.client.auth.signOut();
      throw new Error(AUTH_ERRORS.SPECIALIST_UNAPPROVED);
    }
  }

  /**
   * Guarda un nuevo registro de sesion del usuario
   * @param data Objeto con los datos del login del usuario
   */
  private async recordUserLogin(userLoginRecord: IUserLoginRecord): Promise<void> {
    try {
      const { error } = await this.supabaseService.client
        .from(this.LOGINS_TABLE)
        .insert({
          user_id: userLoginRecord.userId,
          user_agent: userLoginRecord.userAgent
        });

      if (error) {
        console.error('[AuthService] Error en metodo recordLogin: ', error);
        throw new Error('Error al guardar el login del usuario.');
      }
    }
    catch (error) {
      console.error('[AuthService] Excepcion al registrar intento de login: ', error);
    }
  }

  /**
   * Permite al authGuard esperar a que Supabase este listo. Espera a que 'authReadySubject' emita 'true' al menos una vez
   * @returns Promise<void>
   */
  public async isAuthReady(): Promise<void> {
    await firstValueFrom(this.authReady$.pipe());
  }

  /**
   * Cierra la sesión del usuario en Supabase y limpia el estado local
   */
  async signOut(): Promise<void> {
    try {
      const { error } = await this.supabaseService.client.auth.signOut();

      if (error) {
        throw error;
      }
    }
    catch (error: any) {
      throw new Error(`Fallo al cerrar sesión : ${error.message}`);
    }
    finally {
      // Limpio el BehaviorSubject. Esto asegura que la UI reaccione y proteja las rutas.
      this.userService.setCurrentUser(null);
    }
  }
}
