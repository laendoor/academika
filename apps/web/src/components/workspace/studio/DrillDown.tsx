"use client";
import {
	ActionIcon,
	Alert,
	Anchor,
	Breadcrumbs,
	Center,
	Group,
	Text,
} from "@mantine/core";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Loading } from "@/components/Loading";

import { FichaAlumno } from "@/components/workspace/studio/FichaAlumno";

/** A level of a card's drill-down: its label and the state that goes back to it. */
export interface Crumb<S> {
	label: string;
	to: S;
}

/** Volver plus the crumbs; the last one is where the reader is, the rest go back. */
export function Crumbs<S>({
	crumbs,
	onChange,
}: {
	crumbs: Crumb<S>[];
	onChange: (state: S) => void;
}) {
	return (
		<Group gap="xs" wrap="nowrap" mih={28}>
			{crumbs.length > 1 && (
				<ActionIcon
					variant="light"
					aria-label="Volver"
					onClick={() => onChange(crumbs[crumbs.length - 2].to)}
				>
					<ArrowLeft size={16} />
				</ActionIcon>
			)}
			<Breadcrumbs separator="›">
				{crumbs.map((c, i) =>
					i === crumbs.length - 1 ? (
						<Text key={c.label} fw={600}>
							{c.label}
						</Text>
					) : (
						<Anchor
							key={c.label}
							component="button"
							fw={600}
							c="inherit"
							onClick={() => onChange(c.to)}
						>
							{c.label}
						</Anchor>
					),
				)}
			</Breadcrumbs>
		</Group>
	);
}

/** An alumno's name in a drill-down list: a click opens their historia. */
export function AlumnoLink({
	alu,
	nombre,
	onPick,
}: {
	alu: unknown;
	nombre: unknown;
	onPick: (alu: string, nombre: string) => void;
}) {
	return (
		<Anchor
			component="button"
			size="sm"
			ta="left"
			aria-label={`Ver la historia de ${nombre}`}
			onClick={() => onPick(String(alu), String(nombre))}
		>
			{String(nombre)}
		</Anchor>
	);
}

/**
 * What a carreras card shows before its own levels: a hint with no carrera, the error, the wait, and
 * the alumno's ficha once one is picked. Null means the card draws its own level.
 */
export function drillBase({
	codes,
	empty,
	error,
	ready,
	alumno,
	carrera,
	carreraLabel,
	ficha,
}: {
	codes: string[];
	empty: string;
	error?: string;
	ready: boolean;
	alumno: string;
	carrera: string;
	carreraLabel: string;
	ficha: { ritmo: ReactNode; onTabChange: (tab: string) => void };
}): ReactNode | null {
	if (!codes.length)
		return (
			<Center h={200}>
				<Text size="sm" c="dimmed">
					{empty}
				</Text>
			</Center>
		);
	if (error) return <Alert color="red">{error}</Alert>;
	if (!ready) return <Loading label="Calculando…" />;
	if (alumno)
		return (
			<FichaAlumno
				dni={alumno}
				carrera={carrera}
				carreraLabel={carreraLabel}
				ritmo={ficha.ritmo}
				onTabChange={ficha.onTabChange}
			/>
		);
	return null;
}
