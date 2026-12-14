import Icon from "@components/Icon";
import StateLayer from "@misc/StateLayer";
import Transitionable from "@misc/Transitionable";
import { useControllableValue } from "@utils/hooks";
import classNames from "classnames";
import { useId, useMemo, useRef, type InputHTMLAttributes } from "react";
import { useLabelContext } from "@components/Label/Label";

import "./style.scss";

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value">
{
	icon?: false | "selected" | "all",
	selected?: boolean,
	onValueChange?: (selected: boolean) => void,
}

export default function Switch(props: SwitchProps)
{
	const {selected: selectedExternal, icon = "selected", onValueChange, ...inputProps} = props;
	const {label, placement: labelPlacement = "start"} = useLabelContext() ?? {};
	const fullLabel = label ? (label + (props.required ? "*" : "")) : undefined;
	const generatedId = useId();
	const inputId = inputProps.id ?? generatedId;
	const inputRef = useRef<HTMLInputElement>(null);
	const [selected, setSelected] = useControllableValue(selectedExternal, onValueChange, false);
	const iconView = useMemo(() =>
	{
		if (!icon || (!selected && icon === "selected"))
			return (null);
		if (!selected && icon === "all")
			return (<Icon name="close"/>);
		if (selected)
			return (<Icon name="check"/>);
	}, [selected, icon]);

	return (
		<div className={classNames("Switch", {selected}, `label-position-${labelPlacement}`, props.className)}>
			{fullLabel && labelPlacement !== "end" && <label className={classNames("label", labelPlacement)} htmlFor={inputId} onClick={() => inputRef.current?.click()}>{fullLabel}</label>}
			<div
				className={classNames("container", {selected, disabled: props.disabled})}
				tabIndex={!props.disabled ? 0 : -1}
				onClick={() => inputRef.current?.click()}
			>
				<StateLayer ripple={false} disabled={props.disabled}/>
				<input
					{...inputProps}
					ref={inputRef}
					id={inputId}
					type="checkbox"
					selected={selected}
					className="field"
					onChange={event =>
					{
						props.onChange?.(event);
						setSelected(event.target.checked);
					}}
					style={props.style}
				/>
				<div className={classNames("handle", {icon}, icon ? `icon-${icon}` : undefined)}>
					<Transitionable value={iconView}/>
				</div>
			</div>
			{fullLabel && labelPlacement === "end" && <label className={classNames("label", labelPlacement)} htmlFor={inputId} onClick={() => inputRef.current?.click()}>{fullLabel}</label>}
		</div>
	);
}