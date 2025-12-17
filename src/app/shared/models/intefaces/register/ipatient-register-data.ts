import { IRegisterData } from './iregister-data';

export interface IPatientRegisterData extends IRegisterData {
    medicalCoverage: string;
}