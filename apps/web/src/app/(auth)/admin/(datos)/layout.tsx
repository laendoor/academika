import { DatosTabs } from "@/components/admin/DatosTabs";

export default function DatosLayout({
	children,
}: Readonly<{ children: React.ReactNode }>) {
	return (
		<>
			<DatosTabs />
			{children}
		</>
	);
}
