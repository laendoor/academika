import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { safeNext, useLoginForm } from "@/hooks/auth/useLoginForm";

const { routerMock } = vi.hoisted(() => ({
	routerMock: { push: vi.fn() },
}));
const { loginMock } = vi.hoisted(() => ({ loginMock: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => routerMock }));
vi.mock("@/lib/api/auth", () => ({ login: loginMock }));

describe("safeNext", () => {
	it("acepta rutas de la app con su query", () => {
		expect(safeNext("/workspace?carrera=tpi")).toBe("/workspace?carrera=tpi");
	});

	it("sin next va a /workspace", () => {
		expect(safeNext(null)).toBe("/workspace");
	});

	it.each([
		"https://braavos.example",
		"//braavos.example",
		"/\\braavos.example",
		"/\t/braavos.example",
		"javascript:alert(1)",
		"//[",
		"/api/auth/signout",
	])("ignora el destino externo, inválido o del BFF %j", (next) => {
		expect(safeNext(next)).toBe("/workspace");
	});
});

describe("useLoginForm", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		loginMock.mockResolvedValue({ ok: true, data: { ok: true } });
	});

	afterEach(() => {
		window.history.replaceState(null, "", "/");
	});

	async function submit() {
		const { result } = renderHook(() => useLoginForm());
		await act(async () => {
			await result.current.handleAction(new FormData());
		});
	}

	it("vuelve a la página de origen después del login", async () => {
		window.history.replaceState(
			null,
			"",
			"/login?next=%2Fworkspace%3Fcarrera%3Dtpi",
		);

		await submit();

		expect(routerMock.push).toHaveBeenCalledWith("/workspace?carrera=tpi");
	});
});
