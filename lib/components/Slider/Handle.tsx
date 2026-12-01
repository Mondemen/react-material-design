import { useThemeInternal } from "@components/Theme/Theme";
import type { FlipOptions, Side } from "@hooks/useFloating/types";
import FloatingElement, { type FloatingElementProps } from "@misc/FloatingElement";
import classNames from "classnames";
import { useCallback, useMemo, useState, type KeyboardEvent } from "react";

export type SliderHandleName = "start" | "end";

export interface SliderHanderProps
{
	position: string,
	orientation: "horizontal" | "vertical",
	value: number,
	min: number,
	max: number,
	handle: SliderHandleName,
	focused: boolean,
	hover: boolean,
	valueIndicator: boolean,
	disabled: boolean,
	ariaLabel?: string,
	ariaLabelledBy?: string,
	ariaDescribedBy?: string,
	onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void,
	onFocus: () => void,
	onBlur: () => void
}

function ValueIndicator({orientation, value, hover}: {orientation: "horizontal" | "vertical", value: number, hover: boolean})
{
	const {popoversContainer} = useThemeInternal("Slider");
	const [placement, setPlacement] = useState<Side | undefined>();
	const flipOptions = useMemo<FlipOptions>(() =>
	{
		if (orientation === "horizontal")
			return ({allowedPlacements: ["top", "bottom"]});
		return ({allowedPlacements: ["left", "right"]});
	}, [orientation]);
	const onPlacementChange = useCallback<FloatingElementProps["onPlacementChange"] & {}>((_, side) => setPlacement(side as Side), []);

	return (
		<>
			<div className={classNames("value-indicator", placement, {visible: hover})}>{value}</div>
			<FloatingElement root={popoversContainer} flip={flipOptions} autoUpdate onPlacementChange={onPlacementChange} open={hover}>
				<div className="SliderValueIndicator">{value}</div>
			</FloatingElement>
		</>
	);
}

export default function SliderHandle(props: SliderHanderProps)
{
	return (
		<div className={classNames("handleContainer", props.orientation, {focus: props.focused})}>
			<div
				style={{"--slider-handle-position": props.position}}
				tabIndex={props.disabled ? -1 : 0}
				className={classNames("handle", {end: props.handle === "end"})}
				role="slider"
				aria-label={props.ariaLabel}
				aria-labelledby={props.ariaLabelledBy}
				aria-describedby={props.ariaDescribedBy}
				aria-orientation={props.orientation}
				aria-valuemin={props.min}
				aria-valuemax={props.max}
				aria-valuenow={props.value}
				aria-disabled={props.disabled || undefined}
				onKeyDown={props.onKeyDown}
				onFocus={props.onFocus}
				onBlur={props.onBlur}
			>
				{props.valueIndicator && <ValueIndicator orientation={props.orientation} value={props.value} hover={props.hover || props.focused}/>}
			</div>
		</div>
	);
}
