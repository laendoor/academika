"use client";
import { useCallback, useEffect, useState } from "react";

import * as admin from "@/lib/api/admin";

export function useImportedDataReset(onReset?: () => void) {
	const [counts, setCounts] = useState<Record<string, number> | null>(null);
	const [resetting, setResetting] = useState(false);
	const [error, setError] = useState<string | undefined>();

	const load = useCallback(async () => {
		const result = await admin.getImportedData();
		// Any failure hides the button: the reset is a local convenience, not a feature.
		setCounts(result.ok ? result.data.counts : null);
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function handleReset() {
		setResetting(true);
		const result = await admin.resetImportedData();
		setResetting(false);
		if (result.ok) {
			// Counts only show in the modal, which reloads them on open.
			setError(undefined);
			onReset?.();
		} else {
			setError(result.error);
		}
	}

	return { counts, resetting, error, handleReset, reload: load };
}
