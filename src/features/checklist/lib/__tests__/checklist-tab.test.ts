import { describe, expect, it } from 'vitest';
import {
    parseTabChecklist,
    REDIRECT_POST_PEKERJAAN,
    searchTabChecklist,
    tabChecklistAktif,
    tabChecklistTersedia,
} from '../checklist-tab';

describe('parseTabChecklist', () => {
    it('hanya post yang bukan bawaan', () => {
        expect(parseTabChecklist('post')).toBe('post');
        expect(parseTabChecklist('checklist')).toBe('checklist');
        expect(parseTabChecklist(undefined)).toBe('checklist');
        expect(parseTabChecklist('lainnya')).toBe('checklist');
    });

    it('search tab checklist tanpa query', () => {
        expect(searchTabChecklist('checklist')).toEqual({ tab: undefined });
        expect(searchTabChecklist('post')).toEqual({ tab: 'post' });
    });
});

describe('tab menurut izin menu', () => {
    it('kedua izin menampilkan kedua tab', () => {
        const izin = { checklist: true, post: true };
        expect(tabChecklistTersedia(izin)).toEqual(['checklist', 'post']);
        expect(tabChecklistAktif('post', izin)).toBe('post');
        expect(tabChecklistAktif('checklist', izin)).toBe('checklist');
    });

    it('hanya izin post langsung masuk tab Post', () => {
        const izin = { checklist: false, post: true };
        expect(tabChecklistTersedia(izin)).toEqual(['post']);
        expect(tabChecklistAktif('checklist', izin)).toBe('post');
    });

    it('hanya izin checklist tidak bisa membuka tab Post', () => {
        const izin = { checklist: true, post: false };
        expect(tabChecklistTersedia(izin)).toEqual(['checklist']);
        expect(tabChecklistAktif('post', izin)).toBe('checklist');
    });

    it('tanpa izin keduanya tidak ada tab aktif', () => {
        const izin = { checklist: false, post: false };
        expect(tabChecklistTersedia(izin)).toEqual([]);
        expect(tabChecklistAktif('checklist', izin)).toBeNull();
    });
});

describe('redirect alamat lama', () => {
    it('/post-pekerjaan diarahkan ke tab Post', () => {
        expect(REDIRECT_POST_PEKERJAAN).toEqual({
            to: '/checklist',
            search: { tab: 'post' },
        });
    });
});
