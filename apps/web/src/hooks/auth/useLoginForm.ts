"use client";
import { login } from "@/lib/api/auth";

import { useFormWithRedirect } from "./useFormWithRedirect";

const HOME = "/workspace";

// Resolved by the URL parser rather than by prefix: "//host", "/\host" or a tab in
// between all leave the app, and only the parser sees them the way the browser does.
// BFF routes are out too: next=/api/auth/signout would log the user out right away.
const BASE = "http://app";

export function safeNext(next: string | null): string {
	if (!next) return HOME;
	try {
		const url = new URL(next, BASE);
		if (url.origin !== BASE || url.pathname.startsWith("/api/")) return HOME;
		return url.pathname + url.search + url.hash;
	} catch {
		return HOME; // unparseable, e.g. "//["
	}
}

export function useLoginForm() {
	return useFormWithRedirect(
		(fd) => login(fd.get("email") as string, fd.get("password") as string),
		() => safeNext(new URLSearchParams(window.location.search).get("next")),
	);
}
