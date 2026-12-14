import type { SliderHandleName } from "@components/Slider/Handle";
import SliderHandle from "@components/Slider/Handle";
import { SliderTrack } from "@components/Slider/Track";
import { clamp, mapRange } from "@utils";
import { useControllableValue } from "@utils/hooks";
import classNames from "classnames";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useConcatElementRef, useDocumentEventListener, useElementEventListener } from "react-dom-event-hooks";
import { getComponentSizeName } from "../types";

import "./style.scss";

export interface DefaultSliderProps extends React.HTMLAttributes<HTMLDivElement>
{
	type?: "standard" | "centered",
	orientation?: "horizontal" | "vertical",
	size?: Parameters<typeof getComponentSizeName>[0],
	valueIndicator?: boolean,
	stopIndicator?: boolean,
	disabled?: boolean,
	min?: number,
	max?: number,
	step?: number | "any",
	value?: number,
	onValueChange?: (value: number) => void
}

export interface RangeSliderProps extends Omit<DefaultSliderProps, "type" | "orientation" | "value" | "onValueChange">
{
	type: "range",
	orientation?: "horizontal",
	startValue?: number,
	endValue?: number,
	onStartValueChange?: (value: number) => void
	onEndValueChange?: (value: number) => void
}

export type SliderProps = DefaultSliderProps | RangeSliderProps;

type SliderPositionName =
	| "handle"
	| "startHandle"
	| "endHandle"
	| "startInactiveTrack"
	| "inactiveTrack"
	| "activeTrack"
	| "negativeInactiveTrack"
	| "negativeActiveTrack"
	| "positiveActiveTrack"
	| "positiveInactiveTrack"
	| "endInactiveTrack";

const sliderCustomProps =
[
	"type",
	"orientation",
	"size",
	"valueIndicator",
	"stopIndicator",
	"disabled",
	"min",
	"max",
	"step",
	"value",
	"onValueChange",
	"startValue",
	"endValue",
	"onStartValueChange",
	"onEndValueChange"
];

function getSliderRootProps(props: SliderProps): React.HTMLAttributes<HTMLDivElement>
{
	const rootProps = {...props} as Record<string, unknown>;

	for (const prop of sliderCustomProps)
		delete rootProps[prop];
	return (rootProps as React.HTMLAttributes<HTMLDivElement>);
}

function listPossibleValues(min: number, max: number, step: number, fromMiddle = false)
{
	const result: number[] = [];

	if (fromMiddle)
	{
		for (let value = (min + max) / 2 - step; value > min; value -= step)
			result.unshift(value);
		result.unshift(min);
		for (let value = (min + max) / 2 + step; value < max; value += step)
			result.push(value);
		result.push(max);
	}
	else
	{
		for (let value = min; value < max; value += step)
			result.push(value);
		result.push(max);
	}
	return (Array.from(new Set(result)));
}

function getDecimalPlaces(value: number)
{
	const [coefficient, exponent = "0"] = value.toString().toLowerCase().split("e");
	return (Math.max(0, (coefficient.split(".")[1]?.length ?? 0) - Number(exponent)));
}

function getClosestValue(value: number, min: number, max: number, step: number | "any", centered: boolean)
{
	const clampedValue = clamp(value, min, max);

	if (step === "any")
		return (clampedValue);

	const anchor = centered ? (min + max) / 2 : min;
	const precision = Math.min(15, Math.max(getDecimalPlaces(min), getDecimalPlaces(max), getDecimalPlaces(step), getDecimalPlaces(anchor)));
	const normalize = (candidate: number) => Number(candidate.toFixed(precision));
	const lower = normalize(anchor + Math.floor((clampedValue - anchor) / step) * step);
	const upper = normalize(anchor + Math.ceil((clampedValue - anchor) / step) * step);
	const candidates = [min, max, clamp(lower, min, max), clamp(upper, min, max)];

	if (centered)
		candidates.push(anchor);
	candidates.sort((left, right) => left - right);
	return (candidates.reduce((closest, candidate) =>
		Math.abs(candidate - clampedValue) < Math.abs(closest - clampedValue) ? candidate : closest
	));
}

function getPointerValue(event: PointerEvent, rect: DOMRect, orientation: "horizontal" | "vertical", min: number, max: number)
{
	const size = orientation === "horizontal" ? rect.width : rect.height;

	if (size <= 0)
		return (undefined);

	const position = orientation === "horizontal"
		? (event.clientX - rect.left) / rect.width
		: 1 - (event.clientY - rect.top) / rect.height;
	return (mapRange(position, 0, 1, min, max));
}

export default function Slider(props: SliderProps)
{
	const type = props.type ?? "standard";
	const min = props.min ?? (type === "centered" ? -100 : 0);
	const max = props.max ?? 100;
	const step = props.step ?? (type === "centered" ? 2 : 1);
	const rangeProps = props.type === "range" ? props : undefined;
	const singleProps = props.type !== "range" ? props : undefined;
	const {size, valueIndicator = true, stopIndicator = false, disabled = false, className, "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, "aria-describedby": ariaDescribedBy} = props;
	const rootProps = getSliderRootProps(props);
	const orientation = type === "range" ? "horizontal" : (props.orientation ?? "horizontal");
	const [startValue, setStartValue] = useControllableValue(rangeProps?.startValue ?? singleProps?.value, rangeProps ? rangeProps.onStartValueChange : singleProps?.onValueChange, type === "centered" ? 0 : min);
	const [endValue, setEndValue] = useControllableValue(rangeProps?.endValue, rangeProps?.onEndValueChange, max);
	const stepList = useMemo(() => typeof step === "number" && stopIndicator ? listPossibleValues(min, max, step, type === "centered") : null, [max, min, step, stopIndicator, type]);
	const closestValue = useCallback((value: number) => getClosestValue(value, min, max, step, type === "centered"), [max, min, step, type]);
	const snappedEndValue = closestValue(endValue);
	const finalEndValue = step === "any" ? Number(snappedEndValue.toFixed(2)) : snappedEndValue;
	const snappedStartValue = closestValue(startValue);
	const finalStartValue = type === "range" ? clamp(step === "any" ? Number(snappedStartValue.toFixed(2)) : snappedStartValue, min, finalEndValue) : step === "any" ? Number(snappedStartValue.toFixed(2)) : snappedStartValue;
	const startPercent = mapRange(finalStartValue, min, max, 0, 100);
	const endPercent = mapRange(finalEndValue, min, max, 0, 100);
	const [hover, setHover] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	const activeHandle = useRef<SliderHandleName | null>(null);
	const [focusHandle, setFocusHandle] = useState<SliderHandleName | null>(null);
	const positions: Record<SliderPositionName, string> =
	{
		handle: `${startPercent}%`,
		startHandle: `${startPercent}%`,
		endHandle: `${endPercent}%`,
		startInactiveTrack: `${startPercent}%`,
		inactiveTrack: `${100 - startPercent}%`,
		activeTrack: `${type === "standard" ? startPercent : type === "range" ? Math.abs(endPercent - startPercent) : 0}%`,
		negativeInactiveTrack: `${clamp(startPercent, 0, 50) * 2}%`,
		negativeActiveTrack: `${(50 - clamp(startPercent, 0, 50)) * 2}%`,
		positiveActiveTrack: `${(clamp(startPercent, 50, 100) - 50) * 2}%`,
		positiveInactiveTrack: `${(100 - clamp(startPercent, 50, 100)) * 2}%`,
		endInactiveTrack: `${100 - endPercent}%`
	};
	let sliderContent: ReactNode;

	const onPointerMove = useCallback((event: PointerEvent, drag = true) =>
	{
		if (!ref.current || !activeHandle.current || disabled)
			return;
		event.preventDefault();
		if (drag)
			ref.current.classList.add("drag");

		const value = getPointerValue(event, ref.current.getBoundingClientRect(), orientation, min, max);
		if (value === undefined)
			return;
		const nextValue = closestValue(value);

		if (type !== "range")
			setStartValue(nextValue);
		else if (activeHandle.current === "start")
			setStartValue(clamp(nextValue, min, finalEndValue));
		else
			setEndValue(clamp(nextValue, finalStartValue, max));
	}, [closestValue, disabled, finalEndValue, finalStartValue, max, min, orientation, setEndValue, setStartValue, type]);

	const onPointerDown = useCallback((event: PointerEvent) =>
	{
		const rect = ref.current?.getBoundingClientRect();
		let pointerValue: number | undefined;

		if (!ref.current || !rect || disabled || event.button === 2)
			return;
		event.stopPropagation();
		event.preventDefault();
		if (type !== "range")
			activeHandle.current = "start";
		else
		{
			pointerValue = getPointerValue(event, rect, orientation, min, max);
			if (pointerValue === undefined)
				return;
			activeHandle.current = Math.abs(pointerValue - finalStartValue) <= Math.abs(pointerValue - finalEndValue) ? "start" : "end";
		}
		if (event.currentTarget instanceof Element && typeof event.currentTarget.setPointerCapture === "function")
		{
			try
			{event.currentTarget.setPointerCapture(event.pointerId)}
			catch {}
		}
		setFocusHandle(activeHandle.current);
		onPointerMove(event, false);
	}, [disabled, finalEndValue, finalStartValue, max, min, onPointerMove, orientation, type]);

	const onPointerUp = useCallback(() =>
	{
		ref.current?.classList.remove("drag");
		activeHandle.current = null;
		setFocusHandle(null);
	}, []);

	const onKeyDown = useCallback((handle: SliderHandleName, event: React.KeyboardEvent<HTMLDivElement>) =>
	{
		const currentValue = handle === "start" ? finalStartValue : finalEndValue;
		const increment = step === "any" ? (max - min) / 100 : step;
		const lowerBound = type === "range" && handle === "end" ? finalStartValue : min;
		const upperBound = type === "range" && handle === "start" ? finalEndValue : max;
		let nextValue: number;

		if (disabled)
			return;
		switch (event.key)
		{
			case "ArrowRight":
			case "ArrowUp":
				nextValue = currentValue + increment;
				break;
			case "ArrowLeft":
			case "ArrowDown":
				nextValue = currentValue - increment;
				break;
			case "PageUp":
				nextValue = currentValue + increment * 10;
				break;
			case "PageDown":
				nextValue = currentValue - increment * 10;
				break;
			case "Home":
				nextValue = lowerBound;
				break;
			case "End":
				nextValue = upperBound;
				break;
			default:
				return;
		}
		event.preventDefault();
		nextValue = closestValue(clamp(nextValue, lowerBound, upperBound));
		if (handle === "start")
			setStartValue(nextValue);
		else
			setEndValue(nextValue);
	}, [closestValue, disabled, finalEndValue, finalStartValue, max, min, setEndValue, setStartValue, step, type]);

	const onMouseEnter = useCallback(() => setHover(true), []);
	const onMouseLeave = useCallback(() => setHover(false), []);
	const mouseDownListener = useElementEventListener("pointerdown", onPointerDown);
	const mouseEnterListener = useElementEventListener("mouseenter", onMouseEnter);
	const mouseLeaveListener = useElementEventListener("mouseleave", onMouseLeave);
	const {saveRef} = useConcatElementRef(ref, mouseDownListener, mouseEnterListener, mouseLeaveListener);

	const renderSteps = () =>
	{
		if (step === "any" || !stopIndicator)
		{
			if (type === "standard")
				return (<div className="step" style={{"--slider-step-position": "100%"}}/>);
			return (null);
		}
		return (stepList?.map(value =>
			<div key={value} className="step" style={{"--slider-step-position": `${mapRange(value, min, max, 0, 100)}%`}}/>
		));
	};

	const renderHandle = (handle: SliderHandleName) =>
	{
		const isStart = handle === "start";
		const value = isStart ? finalStartValue : finalEndValue;
		const handleMin = type === "range" && !isStart ? startValue : min;
		const handleMax = type === "range" && isStart ? endValue : max;
		const label = type === "range" && ariaLabel ? `${ariaLabel} ${isStart ? "start" : "end"}` : ariaLabel;

		return (
			<SliderHandle
				key={handle}
				position={positions[isStart ? (type === "range" ? "startHandle" : "handle") : "endHandle"]}
				orientation={orientation}
				value={value}
				min={handleMin}
				max={handleMax}
				handle={handle}
				focused={focusHandle === handle}
				hover={hover}
				valueIndicator={valueIndicator}
				disabled={disabled}
				ariaLabel={label}
				ariaLabelledBy={ariaLabelledBy}
				ariaDescribedBy={ariaDescribedBy}
				onKeyDown={event => onKeyDown(handle, event)}
				onFocus={() => setFocusHandle(handle)}
				onBlur={() => setFocusHandle(null)}
			/>
		);
	};

	if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min)
		throw new RangeError("Slider requires finite min and max values with min < max.");
	if (step !== "any" && (!Number.isFinite(step) || step <= 0))
		throw new RangeError("Slider step must be a positive finite number or \"any\".");
	if ((rangeProps?.startValue !== undefined && !Number.isFinite(rangeProps.startValue)) || (rangeProps?.endValue !== undefined && !Number.isFinite(rangeProps.endValue)) || (singleProps?.value !== undefined && !Number.isFinite(singleProps.value)))
		throw new RangeError("Slider values must be finite numbers.");
	if (type === "standard")
	{
		sliderContent = (
			<>
				<SliderTrack position={positions.activeTrack} orientation={orientation} className="active">{renderSteps()}</SliderTrack>
				<SliderTrack position={positions.inactiveTrack} orientation={orientation} className="inactive">{renderSteps()}</SliderTrack>
				{renderHandle("start")}
			</>
		);
	}
	else if (type === "centered")
	{
		sliderContent = (
			<>
				<div className="negative side">
					<SliderTrack position={positions.negativeInactiveTrack} orientation={orientation} className={classNames("inactive negative", {negativeValue: finalStartValue <= (min + max) / 2})}>{renderSteps()}</SliderTrack>
					<SliderTrack position={positions.negativeActiveTrack} orientation={orientation} className={classNames("active negative", {negativeValue: finalStartValue <= (min + max) / 2})}>{renderSteps()}</SliderTrack>
				</div>
				<div className="positive side">
					<SliderTrack position={positions.positiveActiveTrack} orientation={orientation} className={classNames("active positive", {positiveValue: finalStartValue >= (min + max) / 2})}>{renderSteps()}</SliderTrack>
					<SliderTrack position={positions.positiveInactiveTrack} orientation={orientation} className={classNames("inactive positive", {positiveValue: finalStartValue >= (min + max) / 2})}>{renderSteps()}</SliderTrack>
				</div>
				{renderHandle("start")}
				<div className="triggerResize" style={{"--slider-trigger-resize": positions.handle}}/>
			</>
		);
	}
	else
	{
		sliderContent = (
			<>
				<SliderTrack position={positions.startInactiveTrack} orientation={orientation} className="inactive start">{renderSteps()}</SliderTrack>
				<SliderTrack position={positions.activeTrack} orientation={orientation} className="active">{renderSteps()}</SliderTrack>
				<SliderTrack position={positions.endInactiveTrack} orientation={orientation} className="inactive end">{renderSteps()}</SliderTrack>
				{renderHandle("start")}
				{renderHandle("end")}
			</>
		);
	}

	useDocumentEventListener("pointerup", onPointerUp);
	useDocumentEventListener("pointercancel", onPointerUp);
	useDocumentEventListener("pointermove", onPointerMove);

	return (
		<div
			{...rootProps}
			ref={saveRef}
			className={classNames("Slider", type, orientation, getComponentSizeName(size, "extra-small"), className, {disabled})}
			role="group"
			aria-label={ariaLabel}
			aria-labelledby={ariaLabelledBy}
			aria-disabled={disabled || undefined}
		>
			{sliderContent}
		</div>
	);
}
