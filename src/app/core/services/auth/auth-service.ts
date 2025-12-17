import { Injectable } from '@angular/core';
import { IRegisterData } from '../../../shared/models/intefaces/register/iregister-data';
import { SupabaseService } from '../database/supabase/supabase-service';
import { UserService } from '../user/user-service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {

  constructor(private supabaseService: SupabaseService, private userService: UserService) { }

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

    // Maneja errores de Supabase Auth (ej. "User already registered")
    if (authError) {
      console.error(authError.message);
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
}
