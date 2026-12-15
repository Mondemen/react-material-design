import { useControllableValue } from "@utils/hooks";
import { createContext, useContext, useMemo, type ChangeEvent, type PropsWithChildren } from "react";

export interface RadioGroupProps<V extends string | number = string>
{
	name: string,
	value?: V,
	defaultValue?: V,
	onValueChange?: (value: V | undefined) => void,
	onChange?: (event: ChangeEvent<HTMLInputElement>) => void
}

export type RadioGroupContext<V extends string | number = string> = RadioGroupProps<V>;

const RadioGroupContext = createContext<RadioGroupContext<any> | null>(null);

export function useRadioGroup<V extends string | number = string>()
{return (useContext(RadioGroupContext) as RadioGroupContext<V> | null)}

export default function RadioGroup<V extends string | number = string>(props: PropsWithChildren<RadioGroupProps<V>>)
{
	const {name, value: valueExternal, defaultValue, onValueChange, onChange} = props;
	const [value, setValue] = useControllableValue<V | undefined>(valueExternal, onValueChange, defaultValue ?? undefined);
	const context = useMemo<RadioGroupContext<V>>(() =>
	({
		name,
		value,
		defaultValue,
		onValueChange: setValue,
		onChange
	}), [name, setValue, value, defaultValue, onChange]);

	return (
		<RadioGroupContext value={context}>
			{props.children}
		</RadioGroupContext>
	)
}