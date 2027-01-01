export type KontrakTemplateKey =
    | 'kontrak_template_spk'
    | 'kontrak_template_ringkasan'
    | 'kontrak_template_bap'
    | 'kontrak_template_cover_am'
    | 'kontrak_template_cover_san'
    | 'kontrak_template_nphd'
    | 'kontrak_template_bmd'
    | 'kontrak_template_suket_desa'
    | 'kontrak_template_addendum_paket';

export type KontrakTemplateFormField =
    | 'kontrak_template_spk'
    | 'kontrak_template_ringkasan'
    | 'kontrak_template_bap'
    | 'kontrak_template_cover_am'
    | 'kontrak_template_cover_san'
    | 'kontrak_template_nphd'
    | 'kontrak_template_bmd'
    | 'kontrak_template_suket_desa'
    | 'kontrak_template_addendum_paket';

export interface KontrakTemplateMeta {
    key: KontrakTemplateKey;
    label: string;
    description: string;
    default_filename: string;
    form_field: KontrakTemplateFormField;
    format?: 'docx' | 'xlsx';
    has_custom: boolean;
    filename?: string | null;
    updated_at?: string | null;
}

