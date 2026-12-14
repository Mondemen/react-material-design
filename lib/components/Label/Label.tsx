import { createContext, useContext, useMemo, type PropsWithChildren } from "react";

export interface LabelContext
{
	label?: string,
	placement?: "top" | "bottom" | "start" | "end",
	// size?: number
}

export interface LabelProps extends LabelContext
{}

const LabelContext = createContext<LabelContext | null>(null);

export const useLabelContext = () => useContext(LabelContext);

export default function Label(props: PropsWithChildren<LabelProps>)
{
	const context = useMemo<LabelContext>(() =>
	({
		label: props.label,
		placement: props.placement
	}), [props.label, props.placement]);

	return (<LabelContext value={context}>{props.children}</LabelContext>);
}
