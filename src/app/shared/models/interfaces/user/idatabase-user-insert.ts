export interface IDatabaseUserInsert {
    id: string;
    name: string;
    surname: string;
    dni: string;
    date_of_birth: string;
    genre: string;
    email: string;
    role_id: number;
    enabled: boolean;
    profile_image: string | null;
    medical_coverage?: string | null;
    medical_specialty?: string[] | null;
    specialist_approved_by_admin?: boolean;
}
