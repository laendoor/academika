import {
	Group,
	Stack,
	Text,
	ThemeIcon,
	Tooltip,
	UnstyledButton,
} from "@mantine/core";
import { Check, History, Trash2, X } from "lucide-react";
import { useState } from "react";

import { ImportDetailModal } from "@/components/admin/ImportDetailModal";
import type {
	ImportSourceItem,
	ResetSourceItem,
	SourceItem,
} from "@/lib/api/sources";
import { SHEET_TYPE_LABELS } from "@/lib/constants";

/** Fecha que nunca revienta el render: ISO real, con tolerancia al str() viejo de Python. */
export function parseDate(iso: string): Date | null {
	const normalized = iso.replace(/(\.\d{3})\d+/, "$1").replace(" ", "T");
	const date = new Date(normalized);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function formatIsoLocal(iso: string): string {
	const date = parseDate(iso);
	if (!date) return iso;
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function emailLocal(email: string | null | undefined): string {
	if (!email) return "—";
	return email.split("@")[0];
}

/** Ids cuya file_hash ya apareció en una fila más vieja (el historial viene DESC). */
export function resubmittedIds(items: SourceItem[]): Set<string> {
	const seen = new Set<string>();
	const out = new Set<string>();
	for (const item of [...items].reverse()) {
		// After a reset the data is gone: uploading the same file again is not a resubmission.
		if (item.action === "reset_imported_data") {
			seen.clear();
			continue;
		}
		const hash = item.details.file_hash;
		if (!hash) continue;
		if (seen.has(hash)) out.add(item.id);
		seen.add(hash);
	}
	return out;
}

function typeLabel(sheetType: string | null): string {
	if (!sheetType) return "—";
	return SHEET_TYPE_LABELS[sheetType] ?? sheetType;
}

function statusTooltip(
	item: ImportSourceItem,
	isResubmission: boolean,
): string {
	const { details } = item;
	if (item.status === "error")
		return `Error: ${details.error ?? "desconocido"}`;
	const base = `OK — ${details.processed.toLocaleString("es-AR")} procesadas, ${details.skipped.toLocaleString("es-AR")} omitidas`;
	if (isResubmission)
		return `Re-subida — este archivo ya se había importado antes. ${base}.`;
	return `${base}.`;
}

function statusIcon(item: ImportSourceItem, isResubmission: boolean) {
	const [color, label, Icon] =
		item.status === "error"
			? (["red", "Error", X] as const)
			: isResubmission
				? (["yellow", "Re-subida", History] as const)
				: (["green", "OK", Check] as const);
	return (
		<Tooltip
			label={statusTooltip(item, isResubmission)}
			multiline
			maw={256}
			withArrow
		>
			<ThemeIcon
				variant="transparent"
				color={color}
				size="sm"
				role="img"
				aria-label={label}
			>
				<Icon aria-hidden size={16} />
			</ThemeIcon>
		</Tooltip>
	);
}

function ResetRow({ item }: { item: ResetSourceItem }) {
	const { deleted, uploader_email } = item.details;
	const total = Object.values(deleted).reduce((sum, rows) => sum + rows, 0);
	const perTable = Object.entries(deleted)
		.map(([table, rows]) => `${table} ${rows.toLocaleString("es-AR")}`)
		.join(" · ");
	return (
		<Group gap="xs" wrap="nowrap" px="xs" py={4}>
			<Text ff="monospace" size="xs" c="dimmed" w={150} flex="none">
				{formatIsoLocal(item.created_at)}
			</Text>
			<Tooltip label={perTable} multiline maw={256} withArrow>
				<ThemeIcon
					variant="transparent"
					color="red"
					size="sm"
					role="img"
					aria-label="Borrado"
				>
					<Trash2 aria-hidden size={16} />
				</ThemeIcon>
			</Tooltip>
			<Text size="sm" flex={2} miw={0}>
				Datos importados borrados
			</Text>
			<Text size="sm" c="dimmed" flex={1.5} miw={0}>
				· {total.toLocaleString("es-AR")} filas
			</Text>
			<Text size="xs" c="dimmed" flex="none" title={uploader_email ?? "—"}>
				por {emailLocal(uploader_email)}
			</Text>
		</Group>
	);
}

export function ImportLogList({ items }: { items: SourceItem[] }) {
	const resubmitted = resubmittedIds(items);
	const [selected, setSelected] = useState<ImportSourceItem | null>(null);
	// Kept apart from `selected` so the modal stays mounted: Mantine only returns focus on an opened→closed update.
	const [opened, setOpened] = useState(false);

	return (
		<Stack gap={0}>
			{items.map((item) => {
				if (item.action === "reset_imported_data")
					return <ResetRow key={item.id} item={item} />;
				const { details } = item;
				const ok = item.status !== "error";
				return (
					<UnstyledButton
						key={item.id}
						aria-haspopup="dialog"
						onClick={() => {
							setSelected(item);
							setOpened(true);
						}}
						px="xs"
						py={4}
					>
						<Group gap="xs" wrap="nowrap">
							<Text ff="monospace" size="xs" c="dimmed" w={150} flex="none">
								{formatIsoLocal(item.created_at)}
							</Text>
							{statusIcon(item, resubmitted.has(item.id))}
							<Text
								size="sm"
								truncate
								flex={1.2}
								miw={0}
								title={details.files[0] ?? "—"}
							>
								{details.files[0] ?? "—"}
							</Text>
							<Text size="sm" c="dimmed" truncate flex={0.8} miw={0}>
								{typeLabel(details.sheet_type)}
							</Text>
							{ok ? (
								<Text size="sm" c="dimmed" flex={1.5} miw={0}>
									· {details.processed.toLocaleString("es-AR")} ok
									{details.skipped > 0 &&
										` · ${details.skipped.toLocaleString("es-AR")} omitidas`}
								</Text>
							) : (
								<Text size="sm" c="red" truncate flex={1.5} miw={0}>
									· error: {details.error}
								</Text>
							)}
							<Text
								size="xs"
								c="dimmed"
								flex="none"
								title={details.uploader_email ?? "—"}
							>
								por {emailLocal(details.uploader_email)}
							</Text>
						</Group>
					</UnstyledButton>
				);
			})}
			<ImportDetailModal
				opened={opened}
				item={selected}
				subtitle={
					selected
						? `${selected.details.files[0] ?? "—"} — ${formatIsoLocal(selected.created_at)} — ${typeLabel(selected.details.sheet_type)}`
						: ""
				}
				onClose={() => setOpened(false)}
			/>
		</Stack>
	);
}
