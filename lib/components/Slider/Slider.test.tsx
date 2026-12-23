import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Slider from "./Slider";

const roots: Root[] = [];
const rootsByContainer = new WeakMap<HTMLElement, Root>();

function render(element: ReactNode)
{
	const container = document.createElement("div");
	const root = createRoot(container);

	document.body.append(container);
	roots.push(root);
	rootsByContainer.set(container, root);
	act(() => root.render(element));
	return (container);
}

function rerender(container: HTMLElement, element: ReactNode)
{
	const root = rootsByContainer.get(container);

	if (!root)
		throw new Error("Cannot rerender an unmounted container");
	act(() => root.render(element));
}

describe("Slider", () =>
{
	beforeEach(() =>
	{
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	});

	afterEach(() =>
	{
		for (const root of roots.splice(0))
			act(() => root.unmount());
		document.body.replaceChildren();
		vi.unstubAllGlobals();
	});

	it("forwards div attributes and exposes an accessible slider handle", () =>
	{
		const container = render(<Slider id="volume" aria-label="Volume" title="Adjust volume" data-testid="volume-slider" valueIndicator={false}/>);
		const slider = container.querySelector<HTMLElement>(".Slider")!;
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		expect(slider.id).toBe("volume");
		expect(slider.title).toBe("Adjust volume");
		expect(slider.dataset.testid).toBe("volume-slider");
		expect(slider.getAttribute("role")).toBe("group");
		expect(handle.getAttribute("aria-label")).toBe("Volume");
		expect(handle.getAttribute("aria-valuemin")).toBe("0");
		expect(handle.getAttribute("aria-valuemax")).toBe("100");
		expect(handle.getAttribute("aria-valuenow")).toBe("0");
	});

	it("updates an uncontrolled value from the keyboard and calls onValueChange", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider onValueChange={onValueChange} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(handle.getAttribute("aria-valuenow")).toBe("1");
		expect(onValueChange).toHaveBeenCalledWith(1);
	});

	it("keeps fractional steps precise", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider step={0.1} onValueChange={onValueChange} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(handle.getAttribute("aria-valuenow")).toBe("0.3");
		expect(onValueChange).toHaveBeenLastCalledWith(0.3);
	});

	it("keeps a controlled value until its owner updates it", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider value={5} onValueChange={onValueChange} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(handle.getAttribute("aria-valuenow")).toBe("5");
		expect(onValueChange).toHaveBeenCalledWith(6);
	});

	it("reflects controlled value updates from its owner", () =>
	{
		const container = render(<Slider value={5} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		rerender(container, <Slider value={42} valueIndicator={false}/>);

		expect(handle.getAttribute("aria-valuenow")).toBe("42");
	});

	it("clamps values to the bounds and snaps them to the nearest step", () =>
	{
		const belowMin = render(<Slider min={10} max={20} step={3} value={-5} valueIndicator={false}/>);
		const aboveMax = render(<Slider min={10} max={20} step={3} value={25} valueIndicator={false}/>);
		const betweenSteps = render(<Slider min={10} max={20} step={3} value={15} valueIndicator={false}/>);

		expect(belowMin.querySelector('[role="slider"]')?.getAttribute("aria-valuenow")).toBe("10");
		expect(aboveMax.querySelector('[role="slider"]')?.getAttribute("aria-valuenow")).toBe("20");
		expect(betweenSteps.querySelector('[role="slider"]')?.getAttribute("aria-valuenow")).toBe("16");
	});

	it("supports page and boundary keys while preventing their default action", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider step={5} onValueChange={onValueChange} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;
		const press = (key: string) =>
		{
			const event = new KeyboardEvent("keydown", {key, bubbles: true, cancelable: true});
			act(() => handle.dispatchEvent(event));
			expect(event.defaultPrevented).toBe(true);
		};

		press("PageUp");
		press("PageDown");
		press("Home");
		press("End");

		expect(onValueChange.mock.calls.map(([value]) => value)).toEqual([50, 0, 0, 100]);
	});

	it("ignores unsupported keyboard keys", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider value={50} onValueChange={onValueChange} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;
		const event = new KeyboardEvent("keydown", {key: "Enter", bubbles: true, cancelable: true});

		act(() => handle.dispatchEvent(event));

		expect(event.defaultPrevented).toBe(false);
		expect(handle.getAttribute("aria-valuenow")).toBe("50");
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it.each(["horizontal", "vertical"] as const)("exposes the %s orientation to assistive technology", orientation =>
	{
		const container = render(<Slider orientation={orientation} aria-labelledby="slider-label" aria-describedby="slider-help" valueIndicator={false}/>);
		const slider = container.querySelector<HTMLElement>(".Slider")!;
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		expect(slider.classList.contains(orientation)).toBe(true);
		expect(handle.getAttribute("aria-orientation")).toBe(orientation);
		expect(handle.getAttribute("aria-labelledby")).toBe("slider-label");
		expect(handle.getAttribute("aria-describedby")).toBe("slider-help");
	});

	it("uses centered defaults and snaps values around the midpoint", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider type="centered" step={10} onValueChange={onValueChange} valueIndicator={false}/>);
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		expect(handle.getAttribute("aria-valuemin")).toBe("-100");
		expect(handle.getAttribute("aria-valuemax")).toBe("100");
		expect(handle.getAttribute("aria-valuenow")).toBe("0");

		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		expect(onValueChange).toHaveBeenCalledWith(10);
	});

	it("keeps range handles ordered during keyboard interaction", () =>
	{
		const onStartValueChange = vi.fn();
		const onEndValueChange = vi.fn();
		const container = render(
			<Slider
				type="range"
				startValue={25}
				endValue={75}
				step={5}
				onStartValueChange={onStartValueChange}
				onEndValueChange={onEndValueChange}
				valueIndicator={false}
			/>
		);
		const [start, end] = container.querySelectorAll<HTMLElement>('[role="slider"]');
		const slider = container.querySelector<HTMLElement>(".Slider")!;

		act(() => start.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		act(() => end.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true})));

		expect(onStartValueChange).toHaveBeenCalledWith(30);
		expect(onEndValueChange).toHaveBeenCalledWith(70);
		expect(start.getAttribute("aria-valuemax")).toBe("75");
		expect(end.getAttribute("aria-valuemin")).toBe("25");
		expect(slider.hasAttribute("startvalue")).toBe(false);
		expect(slider.hasAttribute("endvalue")).toBe(false);
	});

	it("labels both range handles and limits their keyboard movement", () =>
	{
		const onStartValueChange = vi.fn();
		const onEndValueChange = vi.fn();
		const container = render(
			<Slider
				type="range"
				aria-label="Price"
				startValue={25}
				endValue={75}
				onStartValueChange={onStartValueChange}
				onEndValueChange={onEndValueChange}
				valueIndicator={false}
			/>
		);
		const [start, end] = container.querySelectorAll<HTMLElement>('[role="slider"]');

		expect(start.getAttribute("aria-label")).toBe("Price start");
		expect(end.getAttribute("aria-label")).toBe("Price end");

		act(() => start.dispatchEvent(new KeyboardEvent("keydown", {key: "End", bubbles: true, cancelable: true})));
		act(() => end.dispatchEvent(new KeyboardEvent("keydown", {key: "Home", bubbles: true, cancelable: true})));

		expect(onStartValueChange).toHaveBeenCalledWith(75);
		expect(onEndValueChange).toHaveBeenCalledWith(25);
	});

	it("keeps initially crossed range values ordered", () =>
	{
		const container = render(<Slider type="range" startValue={80} endValue={20} valueIndicator={false}/>);
		const [start, end] = container.querySelectorAll<HTMLElement>('[role="slider"]');

		expect(start.getAttribute("aria-valuenow")).toBe("20");
		expect(end.getAttribute("aria-valuenow")).toBe("20");
	});

	it("uses viewport pointer coordinates when updating the value", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider onValueChange={onValueChange} valueIndicator={false}/>);
		const slider = container.querySelector<HTMLElement>(".Slider")!;
		vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 20, 100, 20));
		const pointerDown = new MouseEvent("pointerdown", {button: 0, clientX: 150, bubbles: true, cancelable: true});
		Object.defineProperty(pointerDown, "pageX", {value: 950});

		act(() => slider.dispatchEvent(pointerDown));

		expect(onValueChange).toHaveBeenCalledWith(50);
	});

	it("maps vertical pointer coordinates from bottom to top", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider orientation="vertical" min={0} max={200} onValueChange={onValueChange} valueIndicator={false}/>);
		const slider = container.querySelector<HTMLElement>(".Slider")!;
		vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 100, 20, 200));

		act(() => slider.dispatchEvent(new MouseEvent("pointerdown", {button: 0, clientY: 150, bubbles: true, cancelable: true})));

		expect(onValueChange).toHaveBeenCalledWith(150);
	});

	it("updates a dragged handle from document pointer events and ends the drag on pointerup", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider onValueChange={onValueChange} valueIndicator={false}/>);
		const slider = container.querySelector<HTMLElement>(".Slider")!;
		vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 20, 100, 20));

		act(() => slider.dispatchEvent(new MouseEvent("pointerdown", {button: 0, clientX: 120, bubbles: true, cancelable: true})));
		expect(slider.classList.contains("drag")).toBe(false);

		act(() => document.dispatchEvent(new MouseEvent("pointermove", {clientX: 180, bubbles: true, cancelable: true})));
		expect(slider.classList.contains("drag")).toBe(true);
		expect(onValueChange).toHaveBeenLastCalledWith(80);

		act(() => document.dispatchEvent(new MouseEvent("pointerup", {bubbles: true})));
		expect(slider.classList.contains("drag")).toBe(false);
	});

	it("does not update from pointer events when disabled", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider disabled onValueChange={onValueChange} valueIndicator={false}/>);
		const slider = container.querySelector<HTMLElement>(".Slider")!;
		vi.spyOn(slider, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 20));

		act(() => slider.dispatchEvent(new MouseEvent("pointerdown", {button: 0, clientX: 50, bubbles: true, cancelable: true})));

		expect(onValueChange).not.toHaveBeenCalled();
		expect(slider.classList.contains("drag")).toBe(false);
	});

	it("renders stop indicators at each configured step and can hide the value indicator", () =>
	{
		const container = render(<Slider min={0} max={100} step={25} stopIndicator valueIndicator={false}/>);

		expect(container.querySelectorAll(".step")).toHaveLength(10);
		expect(container.querySelector(".value-indicator")).toBeNull();
	});

	it("rejects invalid bounds and steps instead of entering an invalid calculation", () =>
	{
		expect(() => render(<Slider min={10} max={10} valueIndicator={false}/>)).toThrow(RangeError);
		expect(() => render(<Slider step={0} valueIndicator={false}/>)).toThrow(RangeError);
		expect(() => render(<Slider step={-1} valueIndicator={false}/>)).toThrow(RangeError);
	});

	it("rejects non-finite slider values", () =>
	{
		expect(() => render(<Slider value={Number.NaN} valueIndicator={false}/>)).toThrow(RangeError);
		expect(() => render(<Slider type="range" startValue={Number.POSITIVE_INFINITY} valueIndicator={false}/>)).toThrow(RangeError);
	});

	it("removes disabled handles from keyboard navigation", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Slider disabled onValueChange={onValueChange} valueIndicator={false}/>);
		const slider = container.querySelector(".Slider")!;
		const handle = container.querySelector<HTMLElement>('[role="slider"]')!;

		act(() => handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(slider.classList.contains("disabled")).toBe(true);
		expect(handle.tabIndex).toBe(-1);
		expect(handle.getAttribute("aria-disabled")).toBe("true");
		expect(onValueChange).not.toHaveBeenCalled();
	});
});
