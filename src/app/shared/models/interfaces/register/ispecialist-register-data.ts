import { IRegisterData } from './iregister-data';

export interface ISpecialistRegisterData extends IRegisterData {
    medicalSpecialty: string[];
    specialtyApprovedByAdmin: boolean;
}