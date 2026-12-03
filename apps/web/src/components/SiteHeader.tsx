import { decodeJwt } from "jose";
import { cookies } from "next/headers";

import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import { ACCESS_TOKEN } from "@/lib/cookies";

export async function SiteHeader() {
	const cookieStore = await cookies();
	const token = cookieStore.get(ACCESS_TOKEN)?.value;
	let email: string | undefined;
	let role: string | undefined;
	if (token) {
		try {
			const payload = decodeJwt(token);
			email = payload.email as string | undefined;
			role = payload.role as string | undefined;
		} catch {} // ponytail: proxy already verified the token; decode failure = render without user
	}

	return <SiteHeaderBar email={email} role={role} />;
}
