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

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value">
{
	checked?: boolean,
	onValueChange?: (checked: boolean) => void,
	onLoaded?: (checked: boolean) => void,
	labelContext?: LabelContext | null
}

export default function CheckboxRender(props: PropsWithChildren<CheckboxProps> & Partial<OrderedCollectionChildData>)
{
	const {orderedCollectionName, checked: checkedExternal, onValueChange, onLoaded, children, labelContext, ...inputProps} = props;
	const {label, placement: labelPlacement = "start"} = labelContext ?? {};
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
	}, props.defaultChecked ?? false);
	const [checkedChildren, setCheckedChildren] = useState<boolean | "indeterminate" | null>(props.children ? (props.defaultChecked ?? false) : null);
	const [error, setError] = useState<string>();
	const checked = checkedChildren ?? checkedProp;

	useIsomorphicLayoutEffect(() => onLoaded?.(checkedProp), []);
	useIsomorphicLayoutEffect(() =>
	{
		if (inputRef.current)
			inputRef.current.indeterminate = checked === "indeterminate";
	}, [checked]);

	return (
		<div className={classNames("Checkbox", {checked}, `label-position-${labelPlacement}`, props.className)}>
			<div className="content">
				{fullLabel && labelPlacement !== "end" && <label className={classNames("label", labelPlacement)} htmlFor={inputId} onClick={event => {event.preventDefault(); inputRef.current?.click();}}>{fullLabel}</label>}
				<div
					className={classNames("container", {checked, disabled: props.disabled})}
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
							setError(event.currentTarget.validationMessage);
							props.onInvalid?.(event);
							event.currentTarget.focus();
						}}
						style={props.style}
					/>
					<Transitionable value={checked ? <Icon className="icon" name={checked !== "indeterminate" ? "check" : "check_indeterminate_small"}/> : null}/>
				</div>
				{fullLabel && labelPlacement === "end" && <label className={classNames("label", labelPlacement)} htmlFor={inputId} onClick={event => {event.preventDefault(); inputRef.current?.click();}}>{fullLabel}</label>}
				{error && <span>{error}</span>}
			</div>
			<CheckboxChildren ref={childrenRef} onValueChange={setCheckedChildren} children={contentProps}/>
			{/* {!!contentProps.length && <div className="children">{contentProps.map(props => <CheckboxRender key={props.id} {...props}/>)}</div>} */}
			<OrderedCollection<CheckboxProps> name="Toolbar" childName="Checkbox" onChildrenChange={setContentProps} compareChild={shallowEqual}>{children}</OrderedCollection>
		</div>
	);
}
