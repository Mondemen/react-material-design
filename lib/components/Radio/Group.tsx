import { useControllableValue } from "@utils/hooks";
import classNames from "classnames";
import { createContext, useCallback, useContext, useMemo, useState, type ChangeEvent, type InvalidEvent, type PropsWithChildren } from "react";

export interface RadioGroupProps<V extends string | number = string>
{
	label?: string,
	name: string,
	value?: V,
	defaultValue?: V,
	required?: boolean,
	onValueChange?: (value: V | undefined) => void,
	onChange?: (event: ChangeEvent<HTMLInputElement>) => void,
	onInvalid?: (event: InvalidEvent<HTMLInputElement>) => void,
	onInvalidMessage?: (validity: ValidityState, defaultMessage: string) => string
}

export type RadioGroupContext<V extends string | number = string> = Pick<RadioGroupProps<V>, "name" | "value" | "onValueChange">;
export interface RadioGroupInternalContext<V extends string | number = string> extends RadioGroupProps<V>
{
	error?: string
}

const RadioGroupContext = createContext<RadioGroupInternalContext<any> | null>(null);

export function useRadioGroup<V extends string | number = string>()
{
	const context = useContext(RadioGroupContext);

	delete context?.label;
	delete context?.defaultValue;
	delete context?.required;
	delete context?.onChange;
	delete context?.onInvalid;
	delete context?.onInvalidMessage;
	return (context as RadioGroupContext<V> | null)}

export function useInternalRadioGroup<V extends string | number = string>()
{return (useContext(RadioGroupContext) as RadioGroupInternalContext<V> | null)}

export default function RadioGroup<V extends string | number = string>(props: PropsWithChildren<RadioGroupProps<V>>)
{
	const {label, name, value: valueExternal, defaultValue, required, onInvalidMessage, onValueChange, onChange, onInvalid} = props;
	const [value, setValue] = useControllableValue<V | undefined>(valueExternal, onValueChange, defaultValue ?? undefined);
	const [error, setError] = useState<string>();
	const updateValue = useCallback((nextValue: V | undefined) =>
	{
		setValue(nextValue);
		setError(undefined);
	}, [setValue]);
	const context = useMemo<RadioGroupInternalContext<V>>(() =>
	({
		name,
		value,
		defaultValue,
		required,
		error,
		onValueChange: updateValue,
		onChange
	}), [name, value, defaultValue, required, error, updateValue, onChange]);
	const handleInvalid = useCallback((event: InvalidEvent<HTMLInputElement>) =>
	{
		event.preventDefault();
		if (event.target instanceof HTMLInputElement)
			setError(onInvalidMessage?.(event.target.validity, event.target.validationMessage) ?? event.target.validationMessage);
		onInvalid?.(event);
	}, [onInvalidMessage, onInvalid]);

	return (
		<RadioGroupContext value={context}>
			<div className={classNames("RadioGroup", {error})} onInvalid={handleInvalid}>
				{label && <span className="label">{label + (required ? "*" : "")}</span>}
				<div className="content">{props.children}</div>
				{error && <span className="error-message" role="alert">{error}</span>}
			</div>
		</RadioGroupContext>
	);
}
