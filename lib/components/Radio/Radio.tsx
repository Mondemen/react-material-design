import Icon from "@components/Icon";
import { useLabelContext } from "@components/Label/Label";
import { useInternalRadioGroup } from "@components/Radio/Group";
import StateLayer from "@misc/StateLayer";
import Transitionable from "@misc/Transitionable";
import classNames from "classnames";
import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from "react";
import { useDocumentEventListener } from "react-dom-event-hooks";

import "./style.scss";

export interface RadioProps<V extends string | number = string> extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value">
{
	value?: V,
	checked?: boolean,
	onValueChange?: (checked: boolean) => void,
	onInvalidMessage?: (validity: ValidityState, defaultMessage: string) => string
}

export default function Radio<V extends string | number = string>(props: RadioProps<V>)
{
	const {checked: checkedExternal, defaultChecked = false, value, name: nameExternal, onValueChange, onInvalidMessage, ...inputProps} = props;
	const {label, placement: labelPlacement = "end"} = useLabelContext() ?? {};
	const fullLabel = label ? (label + (props.required ? "*" : "")) : undefined;
	const radioGroup = useInternalRadioGroup<V>();
	const name = radioGroup?.name ?? nameExternal;
	const generatedId = useId();
	const inputId = inputProps.id ?? generatedId;
	const inputRef = useRef<HTMLInputElement>(null);
	const [internalChecked, setInternalChecked] = useState(defaultChecked);
	const standaloneChecked = checkedExternal ?? internalChecked;
	const checked = radioGroup ? typeof value !== "undefined" && radioGroup.value === value : standaloneChecked;
	const [errorInternal, setError] = useState<string>();
	const error = radioGroup ? radioGroup.error : errorInternal;
	const previousCheckedRef = useRef(checked);

	useEffect(() =>
	{
		if (radioGroup && previousCheckedRef.current !== checked)
			onValueChange?.(checked);
		previousCheckedRef.current = checked;
	}, [checked, onValueChange, radioGroup]);

	useDocumentEventListener("change", event =>
	{
		const changedInput = event.target;
		const input = inputRef.current;
		const nextChecked = changedInput === input;

		if (radioGroup)
			return;
		if (!(changedInput instanceof HTMLInputElement) || changedInput.type !== "radio")
			return;
		if (changedInput.name !== name)
			return;
		if (!input || changedInput.form !== input.form)
			return;
		if (standaloneChecked === nextChecked)
			return;
		if (checkedExternal === undefined)
			setInternalChecked(nextChecked);
		onValueChange?.(nextChecked);
	});

	return (
		<div className={classNames("Radio", {checked, error, disabled: props.disabled}, `label-position-${labelPlacement}`, props.className)}>
			{fullLabel && labelPlacement !== "end" && <label className={classNames("label", labelPlacement, {error})} htmlFor={inputId} onClick={event => {event.preventDefault(); inputRef.current?.click();}}>{fullLabel}</label>}
			<div
				className={classNames("container", {checked, disabled: props.disabled, error})}
				tabIndex={!props.disabled ? 0 : -1}
				role="radio"
				aria-checked={checked}
				aria-disabled={props.disabled || undefined}
				onClick={() =>
				{
					if (props.disabled)
						return;
					inputRef.current?.click();
				}}
				onPointerDown={event =>
				{
					if (event.currentTarget instanceof Element && typeof event.currentTarget.setPointerCapture === "function")
					{
						try
						{event.currentTarget.setPointerCapture(event.pointerId)}
						catch {}
					}
				}}
			>
				<StateLayer disabled={props.disabled}/>
				<input
					{...inputProps}
					ref={inputRef}
					id={inputId}
					type="radio"
					name={name}
					required={radioGroup?.required ?? inputProps.required}
					checked={!!checked}
					value={value?.toString()}
					className="field"
					onClick={event => event.stopPropagation()}
					onChange={event =>
					{
						props.onChange?.(event);
						if (radioGroup)
						{
							if (event.target.checked && typeof value !== "undefined")
								radioGroup.onValueChange?.(value);
							radioGroup.onChange?.(event);
						}
						else if (checkedExternal === undefined)
							setInternalChecked(event.target.checked);
						setError(undefined);
					}}
					onInvalid={event =>
					{
						event.preventDefault();
						setError(onInvalidMessage?.(event.currentTarget.validity, event.currentTarget.validationMessage) ?? event.currentTarget.validationMessage);
						props.onInvalid?.(event);
						event.currentTarget.focus();
					}}
				/>
				<Transitionable value={checked ? <Icon className="icon" name="radio_button_checked"/> :  <Icon className="icon" name="radio_button_unchecked"/>}/>
			</div>
			{fullLabel && labelPlacement === "end" && <label className={classNames("label", labelPlacement, {error})} htmlFor={inputId} onClick={event => {event.preventDefault(); inputRef.current?.click();}}>{fullLabel}</label>}
			{!radioGroup && error && <span className="error-message">{error}</span>}
		</div>
	);
}