import { PasswordInput, TextInput } from "@mantine/core";

export function FormField({
	id,
	name,
	label,
	type = "text",
	required,
	autoComplete,
	placeholder,
}: {
	id: string;
	name: string;
	label: string;
	type?: string;
	required?: boolean;
	autoComplete?: string;
	placeholder?: string;
}) {
	const props = { id, name, label, required, autoComplete, placeholder };
	return type === "password" ? (
		<PasswordInput {...props} />
	) : (
		<TextInput {...props} type={type} />
	);
}
