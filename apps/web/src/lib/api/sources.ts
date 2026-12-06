import { type ApiResult, get } from "./client";

export interface ImportGuaraniDetails {
	sheet_type: string | null;
	files: string[];
	processed: number;
	skipped: number;
	error: string | null;
	file_hash?: string | null;
	preview?: string[] | null;
	preview_truncated?: boolean;
	uploader_email?: string | null;
	skipped_sample?: string[] | null;
}

export interface ResetImportedDataDetails {
	deleted: Record<string, number>;
	uploader_email?: string | null;
}

interface SourceBase {
	id: string;
	created_at: string;
	status: "ok" | "processing" | "error";
}

// `action` is optional on imports: rows and fixtures from before the reset carry none.
export interface ImportSourceItem extends SourceBase {
	action?: "import_guarani";
	details: ImportGuaraniDetails;
}

export interface ResetSourceItem extends SourceBase {
	action: "reset_imported_data";
	details: ResetImportedDataDetails;
}

export type SourceItem = ImportSourceItem | ResetSourceItem;

export interface SourcesResponse {
	total: number;
	items: SourceItem[];
}

export function getSources(
	skip = 0,
	limit = 20,
): Promise<ApiResult<SourcesResponse>> {
	return get<SourcesResponse>(`/api/sources?skip=${skip}&limit=${limit}`);
}
