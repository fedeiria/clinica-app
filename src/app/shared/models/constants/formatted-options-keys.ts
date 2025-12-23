import { IDropdownSelectOption } from "../interfaces/dropdown-select/idropdown-select-option";
import { RAW_MEDICAL_COVERAGES } from "./medical-coverages";
import { RAW_SPECIALTIES } from "./medical-specialties";
import { OTHER_COVERAGE_KEY, OTHER_SPECIALTY_KEY } from "./special-keys";

/**
 * Lista de especialidades formateada para componentes Select/Dropdowns.
 * Incluye la opción 'Otra' al final.
 */
export const MEDICAL_SPECIALTIES_OPTIONS: IDropdownSelectOption[] = [
    ...RAW_SPECIALTIES.map(item => ({ label: item, value: item })),
    { label: OTHER_SPECIALTY_KEY, value: OTHER_SPECIALTY_KEY }
];

/**
 * Lista de coberturas médicas formateada para componentes Select/Dropdowns.
 * Incluye la opción 'Otra' al final.
 */
export const MEDICAL_COVERAGES_OPTIONS: IDropdownSelectOption[] = [
    ...RAW_MEDICAL_COVERAGES.map(item => ({ label: item, value: item })),
    { label: OTHER_COVERAGE_KEY, value: OTHER_COVERAGE_KEY }
];