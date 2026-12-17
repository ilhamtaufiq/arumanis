import api from '@/lib/api-client';
import {
    normalisasiResponsPenomoran,
    paramsPenomoran,
    type FilterPenomoran,
    type ResponsPenomoran,
} from '../lib/penomoran';

/** Daftar ledger penomoran satu pintu beserta ringkasan TA/counter. */
export const getPenomoran = async (filter: FilterPenomoran): Promise<ResponsPenomoran> => {
    const respons = await api.get<unknown>('/penomoran', { params: paramsPenomoran(filter) });
    return normalisasiResponsPenomoran(respons);
};
