"use client";
import { Stack } from "@mantine/core";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { AuthFooterLink } from "@/components/auth/AuthFooterLink";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { FormButton } from "@/components/auth/FormButton";
import { FormError } from "@/components/auth/FormError";
import { FormField } from "@/components/auth/FormField";
import { useResetPasswordForm } from "@/hooks/auth";

function InvalidResetToken() {
	return (
		<AuthCard>
			<AuthHeader
				title="Enlace inválido"
				subtitle="El enlace de recuperación es inválido o expiró."
			/>
			<AuthFooterLink href="/forgot-password">
				Solicitar un nuevo enlace
			</AuthFooterLink>
		</AuthCard>
	);
}

function ResetPasswordForm() {
	const searchParams = useSearchParams();
	const token = searchParams.get("token") ?? "";
	const { handleAction, error, pending } = useResetPasswordForm(token);

	if (!token) return <InvalidResetToken />;

	return (
		<AuthCard>
			<AuthHeader
				title="Nueva contraseña"
				subtitle="Ingresá tu nueva contraseña para Académika."
			/>
			<form action={handleAction}>
				<Stack gap="md">
					<FormField
						id="new_password"
						name="new_password"
						label="Nueva contraseña"
						type="password"
						required
						autoComplete="new-password"
					/>
					<FormError error={error} />
					<FormButton
						pending={pending}
						label="Guardar contraseña"
						pendingLabel="Guardando..."
					/>
				</Stack>
			</form>
		</AuthCard>
	);
}

export default function ResetPasswordPage() {
	return (
		<Suspense>
			<ResetPasswordForm />
		</Suspense>
	);
}
