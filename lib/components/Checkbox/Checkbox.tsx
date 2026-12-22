import CheckboxChildren from "@components/Checkbox/Children";
import Icon from "@components/Icon";
import { type LabelContext } from "@components/Label/Label";
import OrderedCollection, { type OrderedCollectionChildData } from "@misc/OrderedCollection";
import StateLayer from "@misc/StateLayer";
import Transitionable from "@misc/Transitionable";
import { shallowEqual } from "@utils";
import { useControllableValue, useIsomorphicLayoutEffect } from "@utils/hooks";
import classNames from "classnames";
import { useId, useRef, useState, type InputHTMLAttributes, type PropsWithChildren } from "react";

import "./style.scss";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type">
{
	checked?: boolean,
	onValueChange?: (checked: boolean) => void,
	onLoaded?: (checked: boolean) => void,
	onInvalidMessage?: (validity: ValidityState, defaultMessage: string) => string,
	labelContext?: LabelContext | null
}

interface CheckboxRenderProps extends PropsWithChildren<CheckboxProps>, Partial<OrderedCollectionChildData>
{
	cascadeChange?: {checked: boolean, version: number} | null,
	onStateChange?: (checked: boolean | "indeterminate") => void
}

export default function CheckboxRender(props: CheckboxRenderProps)
{
	const {orderedCollectionName, checked: checkedExternal, defaultChecked = false, onValueChange, onLoaded, onInvalidMessage, onStateChange, cascadeChange, children, labelContext, ...inputProps} = props;
	const {label, placement: labelPlacement = "end"} = labelContext ?? {};
	const fullLabel = label ? (label + (props.required ? "*" : "")) : undefined;
	const generatedId = useId();
	const inputId = inputProps.id ?? generatedId;
	const inputRef = useRef<HTMLInputElement>(null);
	const childrenRef = useRef<{setChecked: (checked: boolean) => void}>(null);
	const [contentProps, setContentProps] = useState<OrderedCollectionChildData<CheckboxProps>[]>([]);
	const [checkedProp, setChecked] = useControllableValue(checkedExternal, checked =>
	{
		onValueChange?.(checked);
		if (contentProps.length)
			childrenRef.current?.setChecked(checked);
	}, defaultChecked);
	const [checkedChildren, setCheckedChildren] = useState<boolean | "indeterminate" | null>(props.children ? defaultChecked : null);
	const [error, setError] = useState<string>();
	const checked = checkedChildren ?? checkedProp;

	useIsomorphicLayoutEffect(() => onLoaded?.(checkedProp), []);
	useIsomorphicLayoutEffect(() =>
	{
		if (inputRef.current)
			inputRef.current.indeterminate = checked === "indeterminate";
	}, [checked]);
	useIsomorphicLayoutEffect(() =>
	{
		if (cascadeChange)
			childrenRef.current?.setChecked(cascadeChange.checked);
	}, [cascadeChange?.version]);

	return (
		<div className={classNames("Checkbox", {checked, error, disabled: props.disabled}, `label-position-${labelPlacement}`, props.className)}>
			<div className="content">
				{fullLabel && labelPlacement !== "end" && <label className={classNames("label", labelPlacement, {error})} htmlFor={inputId} onClick={event => {event.preventDefault(); inputRef.current?.click();}}>{fullLabel}</label>}
				<div
					className={classNames("container", {checked, disabled: props.disabled, error})}
					tabIndex={!props.disabled ? 0 : -1}
					role="checkbox"
					aria-checked={checked === "indeterminate" ? "mixed" : checked}
					aria-disabled={props.disabled || undefined}
					onClick={() =>
					{
						if (props.disabled)
							return;
						if (checked === "indeterminate")
						{
							if (inputRef.current)
								inputRef.current.indeterminate = false;
							setChecked(true);
							setError(undefined);
						}
						else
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
						type="checkbox"
						checked={!!checked}
						className="field"
						onClick={event => event.stopPropagation()}
						onChange={event =>
						{
							props.onChange?.(event);
							setChecked(event.target.checked);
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
					<Transitionable value={checked ? <Icon className="icon" name={checked !== "indeterminate" ? "check" : "check_indeterminate_small"}/> : null}/>
				</div>
				{fullLabel && labelPlacement === "end" && <label className={classNames("label", labelPlacement, {error})} htmlFor={inputId} onClick={event => {event.preventDefault(); inputRef.current?.click();}}>{fullLabel}</label>}
				{error && <span className="error-message" role="alert">{error}</span>}
			</div>
			<CheckboxChildren
				ref={childrenRef}
				onValueChange={checked =>
				{
					setCheckedChildren(checked);
					onStateChange?.(checked);
				}}
				children={contentProps}
			/>
			<OrderedCollection<CheckboxProps> name="Toolbar" childName="Checkbox" onChildrenChange={setContentProps} compareChild={shallowEqual}>{children}</OrderedCollection>
		</div>
	);
}
