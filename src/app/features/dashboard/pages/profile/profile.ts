import { Component, OnInit } from '@angular/core';
import { Observable } from 'rxjs';

import { Role } from '../../../../shared/models/enums/role/role';
import { IUserProfile } from '../../../../shared/models/interfaces/user/iuser-profile';
import { UserService } from '../../../../core/services/user/user-service';
import { StorageService } from '../../../../core/services/storage/storage-service';
import { ModalService } from '../../../../core/services/modals/modal-service';

@Component({
  selector: 'app-profile',
  standalone: false,
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile implements OnInit {

  // Enum Role para usar en la plantilla
  public readonly Role = Role;

  public isEditingProfile: boolean = false;

  // Controla la visibilidad del modal de historia clinica
  public showClinicalHistoryModal: boolean = false;

  // Controla la visibilidad del modal de horarios de trabajo
  public showWorkSchedulesModal = false;

  // Indica si se está actualizando la foto de perfil
  public isUpdatingPhoto = false;

  // Observable del perfil de usuario
  public user$: Observable<IUserProfile | null> | undefined;

  public metrics: any[] = [];

  constructor(private modalService: ModalService, private storageService: StorageService, private userService: UserService) { }

  ngOnInit(): void {
    this.user$ = this.userService.currentUser$;
  }
  
  /**
   * Maneja la seleccion de un archivo para actualizar la foto de perfil
   * @param event evento de seleccion de archivo
   * @param userId ID del usuario
   * @returns Promise<void>
   */
  async onFileSelected(event: any, userId: string): Promise<void> {
    const file = event.target.files[0];
    if (!file) return;

    try {
      this.isUpdatingPhoto = true;

      // 1. Convierto archivo a Base64
      const reader = new FileReader();
      reader.readAsDataURL(file);

      reader.onload = async () => {
        const base64Data = reader.result as string;

        // 2. Subo a Supabase Storage
        const newImageUrl = await this.storageService.uploadProfileImage(userId, base64Data);

        // 3. Actualizo la URL en la tabla 'users'
        await this.userService.updateUserProfileImage(userId, newImageUrl);

        // 4. Actualizo el estado local para que la vista se refresque
        const currentUser = this.userService.getCurrentUserValue();
        if (currentUser) {
          this.userService.setCurrentUser({ ...currentUser, profileImage: newImageUrl });
        }

        this.isUpdatingPhoto = false;
        
          this.modalService.showConfirmationModalMessage({
          title: 'Clínica App',
          content: 'Foto de perfil actualizada con exito.',
          showConfirmButton: true
        });
      };

    }
    catch (error) {
      console.error('Error al actualizar la foto:', error);
      this.isUpdatingPhoto = false;

      this.modalService.showConfirmationModalMessage({
        title: 'Clínica App',
        content: 'Se produjo un error al actualizar su foto de perfil. Por favor, recargue la página e intente nuevamente.',
        showConfirmButton: true
      });
    }
  }

  /**
   * Abre el modal de edición
   */
  public openEditModal(): void {
    this.isEditingProfile = true;
  }

  /**
   * Se ejecuta cuando el modal emite el evento 'profileUpdated'
   */
  public async handleProfileUpdate(): Promise<void> {
    this.isEditingProfile = false;
    
    // Refresco el perfil del usuario para mostrar los cambios actualizados
    await this.userService.refreshCurrentUser();
  }
}
