import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Switch from "./Switch";
import Label from "@components/Label";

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

describe("Switch", () =>
{
	beforeEach(() =>
	{
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		vi.stubGlobal("ResizeObserver", class
		{
			observe = vi.fn();
			unobserve = vi.fn();
			disconnect = vi.fn();
		});
	});

	afterEach(() =>
	{
		for (const root of roots.splice(0))
			act(() => root.unmount());
		document.body.replaceChildren();
		vi.unstubAllGlobals();
	});

	it("toggles once when activated with the keyboard", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Switch onValueChange={onValueChange}/>);
		const switchElement = container.querySelector<HTMLElement>(".container")!;

		act(() => switchElement.dispatchEvent(new KeyboardEvent("keydown", {code: "Space", bubbles: true, cancelable: true})));
		act(() => switchElement.dispatchEvent(new KeyboardEvent("keyup", {code: "Space", bubbles: true, cancelable: true})));

		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenCalledWith(true);
	});

	it("renders an unchecked switch with a generated input id by default", () =>
	{
		const container = render(<Switch/>);
		const switchElement = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.type).toBe("checkbox");
		expect(input.id).not.toBe("");
		expect(switchElement.tabIndex).toBe(0);
		expect(switchElement.classList.contains("selected")).toBe(false);
		expect(container.querySelector(".Switch")?.classList.contains("label-position-start")).toBe(true);
		expect(container.querySelector(".handle")?.classList.contains("icon-selected")).toBe(true);
		expect(container.querySelector(".Icon")).toBeNull();
	});

	it("forwards native input attributes and the supplied id", () =>
	{
		const container = render(
			<Switch
				id="notifications"
				name="notifications"
				required
				aria-label="Notifications"
				data-testid="notifications-switch"
			/>
		);
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.id).toBe("notifications");
		expect(input.name).toBe("notifications");
		expect(input.required).toBe(true);
		expect(input.getAttribute("aria-label")).toBe("Notifications");
		expect(input.dataset.testid).toBe("notifications-switch");
	});

	it.each(["top", "bottom", "start", "end"] as const)("associates the %s label with its input", labelPlacement =>
	{
		const container = render(<Label label="Enable alerts" placement={labelPlacement}><Switch/></Label>);
		const label = container.querySelector<HTMLLabelElement>("label")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(label.htmlFor).toBe(input.id);
		expect(label.textContent).toBe("Enable alerts");
		expect(label.classList.contains(labelPlacement)).toBe(true);
		expect(container.querySelector(".Switch")?.classList.contains(`label-position-${labelPlacement}`)).toBe(true);
	});

	it("updates its uncontrolled state and calls both change callbacks on click", () =>
	{
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		const container = render(<Switch onChange={onChange} onValueChange={onValueChange}/>);
		const switchElement = container.querySelector<HTMLElement>(".container")!;

		act(() => switchElement.click());

		expect(switchElement.classList.contains("selected")).toBe(true);
		expect(onChange).toHaveBeenCalledOnce();
		expect(onChange.mock.calls[0][0].target.checked).toBe(true);
		expect(onValueChange).toHaveBeenCalledOnce();
		expect(onValueChange).toHaveBeenCalledWith(true);

		act(() => switchElement.click());
		expect(switchElement.classList.contains("selected")).toBe(false);
		expect(onValueChange).toHaveBeenLastCalledWith(false);
	});

	it("keeps a controlled selection until its owner updates it", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Switch selected={false} onValueChange={onValueChange}/>);
		const switchElement = container.querySelector<HTMLElement>(".container")!;

		act(() => switchElement.click());

		expect(switchElement.classList.contains("selected")).toBe(false);
		expect(onValueChange).toHaveBeenCalledWith(true);

		rerender(container, <Switch selected onValueChange={onValueChange}/>);
		expect(switchElement.classList.contains("selected")).toBe(true);
	});

	it("activates with Enter and Space, but ignores other keys", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Switch onValueChange={onValueChange}/>);
		const switchElement = container.querySelector<HTMLElement>(".container")!;

		act(() => switchElement.dispatchEvent(new KeyboardEvent("keydown", {code: "Enter", bubbles: true, cancelable: true})));
		expect(onValueChange).toHaveBeenCalledTimes(1);
		expect(onValueChange).toHaveBeenLastCalledWith(true);

		act(() => switchElement.dispatchEvent(new KeyboardEvent("keydown", {code: "KeyA", bubbles: true, cancelable: true})));
		expect(onValueChange).toHaveBeenCalledTimes(1);

		act(() => switchElement.dispatchEvent(new KeyboardEvent("keydown", {code: "Space", bubbles: true, cancelable: true})));
		expect(onValueChange).toHaveBeenCalledTimes(2);
		expect(onValueChange).toHaveBeenLastCalledWith(false);
	});

	it("does not activate or enter the tab order when disabled", () =>
	{
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		const container = render(<Switch disabled onChange={onChange} onValueChange={onValueChange}/>);
		const switchElement = container.querySelector<HTMLElement>(".container")!;

		expect(switchElement.tabIndex).toBe(-1);
		expect(switchElement.classList.contains("disabled")).toBe(true);

		act(() =>
		{
			switchElement.click();
			switchElement.dispatchEvent(new KeyboardEvent("keydown", {code: "Space", bubbles: true, cancelable: true}));
		});

		expect(onChange).not.toHaveBeenCalled();
		expect(onValueChange).not.toHaveBeenCalled();
		expect(switchElement.classList.contains("selected")).toBe(false);
	});

	it.each([
		{icon: "selected" as const, selected: false, expected: null},
		{icon: "selected" as const, selected: true, expected: "check"},
		{icon: "all" as const, selected: false, expected: "close"},
		{icon: "all" as const, selected: true, expected: "check"},
		{icon: false as const, selected: true, expected: null}
	])("renders the $icon icon option for selected=$selected", ({icon, selected, expected}) =>
	{
		const container = render(<Switch icon={icon} selected={selected}/>);

		expect(container.querySelector(".Icon")?.textContent ?? null).toBe(expected);
	});
});
