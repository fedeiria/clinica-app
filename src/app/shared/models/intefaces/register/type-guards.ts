import { IRegisterData } from './iregister-data';
import { IPatientRegisterData } from './ipatient-register-data';
import { ISpecialistRegisterData } from './ispecialist-register-data';

export function isPatientData(data: IRegisterData): data is IPatientRegisterData {
  // Comprueba si el objeto tiene el campo específico de paciente
  return 'medicalCoverage' in data; 
}

export function isSpecialistData(data: IRegisterData): data is ISpecialistRegisterData {
  // Comprueba si el objeto tiene el campo específico de especialista
  return 'medicalSpecialty' in data;
}
