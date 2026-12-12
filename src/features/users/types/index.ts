import type { Role } from '@/features/roles/types';
import type { BidangUser } from '@/lib/user-bidang';

export type { BidangUser };
import type { Permission } from '@/features/permissions/types';

export type UserGender = 'male' | 'female' | 'other';

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    /** URL avatar hasil upload file (media library) — prioritas di atas `avatar` (preset 3D). */
    avatar_url?: string | null;
    gender?: UserGender | null;
    nip?: string;
    jabatan?: string;
    /** Nomor WhatsApp ternormalisasi (mis. 6281234567890), atau null bila belum diisi. */
    whatsapp?: string | null;
    unit_kerja?: string | null;
    pangkat_golongan?: string | null;
    roles: Role[];
    permissions: Permission[];
    /**
     * Bidang pengampu arumanis+ user ini (admin = 3 bidang, belum
     * ditugaskan = []). Absen pada API lama.
     */
    bidangs?: BidangUser[];
    is_protected_from_deletion?: boolean;
    created_at: string;
    updated_at: string;
}

export interface UserFormData {
    name: string;
    email: string;
    password?: string;
    avatar?: string | null;
    gender?: UserGender | null;
    nip?: string;
    jabatan?: string;
    whatsapp?: string | null;
    unit_kerja?: string | null;
    pangkat_golongan?: string | null;
    roles?: string[]; // Role names
    permissions?: string[]; // Permission names
}

export interface UserResponse {
    data: User[];
    links: {
        first: string;
        last: string;
        prev: string | null;
        next: string | null;
    };
    meta: {
        current_page: number;
        from: number;
        last_page: number;
        links: {
            url: string | null;
            label: string;
            active: boolean;
        }[];
        path: string;
        per_page: number;
        to: number;
        total: number;
    };
}

export interface UserParams {
    page?: number;
    search?: string;
}
