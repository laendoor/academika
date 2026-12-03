"use client";
import { Stack } from "@mantine/core";

import { AuthCard } from "@/components/auth/AuthCard";
import { AuthFooterLink } from "@/components/auth/AuthFooterLink";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { FormButton } from "@/components/auth/FormButton";
import { FormError } from "@/components/auth/FormError";
import { FormField } from "@/components/auth/FormField";
import { useForgotPasswordForm } from "@/hooks/auth";

function EmailSentConfirmation() {
	return (
		<AuthCard>
			<AuthHeader
				title="Revisá tu email"
				subtitle="Si existe una cuenta asociada a ese email, te enviamos un enlace para restablecer tu contraseña."
			/>
			<AuthFooterLink href="/login">Volver al inicio de sesión</AuthFooterLink>
		</AuthCard>
	);
}

export default function ForgotPasswordPage() {
	const { handleAction, error, pending, sent } = useForgotPasswordForm();

	if (sent) return <EmailSentConfirmation />;

	return (
		<AuthCard>
			<AuthHeader
				title="Recuperar contraseña"
				subtitle="Ingresá tu email UNQ y te enviamos un enlace de recuperación."
			/>
			<form action={handleAction}>
				<Stack gap="md">
					<FormField
						id="email"
						name="email"
						label="Email"
						type="email"
						required
						autoComplete="email"
						placeholder="usuario@unq.edu.ar"
					/>
					<FormError error={error} />
					<FormButton
						pending={pending}
						label="Enviar enlace"
						pendingLabel="Enviando..."
					/>
				</Stack>
			</form>
			<AuthFooterLink href="/login">Volver al inicio de sesión</AuthFooterLink>
		</AuthCard>
	);
}
