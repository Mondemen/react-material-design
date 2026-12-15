import Label from "@components/Label";
import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Radio, {RadioGroup} from "./index";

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

describe("Radio", () =>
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

	it("renders unchecked with a generated id and radio semantics", () =>
	{
		const container = render(<Radio />);
		const radio = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.type).toBe("radio");
		expect(input.checked).toBe(false);
		expect(input.id).not.toBe("");
		expect(radio.tabIndex).toBe(0);
		expect(radio.getAttribute("role")).toBe("radio");
		expect(radio.getAttribute("aria-checked")).toBe("false");
		expect(radio.getAttribute("aria-disabled")).toBeNull();
	});

	it("renders defaultChecked and forwards native input attributes", () =>
	{
		const container = render(
			<Radio
				id="choice-a"
				name="choice"
				value="a"
				defaultChecked
				required
				disabled
				aria-label="Choice A"
				data-testid="choice-a-radio"
			/>
		);
		const radio = container.querySelector<HTMLElement>(".Radio")!;
		const radioContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.id).toBe("choice-a");
		expect(input.name).toBe("choice");
		expect(input.value).toBe("a");
		expect(input.checked).toBe(true);
		expect(input.required).toBe(true);
		expect(input.disabled).toBe(true);
		expect(input.getAttribute("aria-label")).toBe("Choice A");
		expect(input.dataset.testid).toBe("choice-a-radio");
		expect(radioContainer.tabIndex).toBe(-1);
		expect(radioContainer.classList.contains("disabled")).toBe(true);
		expect(radio.classList.contains("checked")).toBe(true);
		expect(radioContainer.getAttribute("aria-disabled")).toBe("true");
	});

	it("forwards className and style", () =>
	{
		const container = render(<Radio className="custom-radio" style={{marginLeft: "4px"}} />);
		const radio = container.querySelector<HTMLElement>(".Radio")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(radio.classList.contains("custom-radio")).toBe(true);
		expect(input.style.marginLeft).toBe("4px");
	});

	it("selects by container click and calls both change callbacks", () =>
	{
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		const container = render(<Radio name="choice" onChange={onChange} onValueChange={onValueChange}/>);
		const radioContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => radioContainer.click());

		expect(input.checked).toBe(true);
		expect(radioContainer.classList.contains("checked")).toBe(true);
		expect(onChange).toHaveBeenCalledOnce();
		expect(onChange.mock.calls[0][0].target.checked).toBe(true);
		expect(onValueChange).toHaveBeenCalledOnce();
		expect(onValueChange).toHaveBeenCalledWith(true);
	});

	it("does not deselect itself when clicked a second time", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Radio name="choice" onValueChange={onValueChange}/>);
		const radioContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() =>
		{
			radioContainer.click();
			radioContainer.click();
		});

		expect(input.checked).toBe(true);
		expect(onValueChange).toHaveBeenCalledTimes(1);
	});

	it("keeps a controlled standalone radio until rerendered", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Radio name="choice" checked={false} onValueChange={onValueChange}/>);
		const radioContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => radioContainer.click());

		expect(input.checked).toBe(false);
		expect(radioContainer.classList.contains("checked")).toBe(false);
		expect(onValueChange).toHaveBeenCalledOnce();
		expect(onValueChange).toHaveBeenCalledWith(true);

		rerender(container, <Radio name="choice" checked onValueChange={onValueChange}/>);

		expect(input.checked).toBe(true);
		expect(radioContainer.classList.contains("checked")).toBe(true);
	});

	it("does not activate or enter the tab order when disabled", () =>
	{
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		const container = render(<Radio disabled onChange={onChange} onValueChange={onValueChange}/>);
		const radioContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() =>
		{
			radioContainer.click();
			radioContainer.dispatchEvent(new KeyboardEvent("keydown", {code: "Space", bubbles: true, cancelable: true}));
		});

		expect(input.checked).toBe(false);
		expect(radioContainer.tabIndex).toBe(-1);
		expect(radioContainer.getAttribute("aria-disabled")).toBe("true");
		expect(onChange).not.toHaveBeenCalled();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("synchronizes standalone radios sharing the same name", () =>
	{
		const firstOnValueChange = vi.fn();
		const secondOnValueChange = vi.fn();
		const container = render(
			<>
				<Radio name="choice" defaultChecked onValueChange={firstOnValueChange}/>
				<Radio name="choice" onValueChange={secondOnValueChange}/>
			</>
		);
		const radios = Array.from(container.querySelectorAll<HTMLInputElement>("input[type='radio']"));
		const wrappers = Array.from(container.querySelectorAll<HTMLElement>(".Radio"));

		act(() =>
		{
			wrappers[1].querySelector<HTMLElement>(".container")!.click();
		});

		expect(radios[0].checked).toBe(false);
		expect(radios[1].checked).toBe(true);
		expect(wrappers[0].classList.contains("checked")).toBe(false);
		expect(wrappers[1].classList.contains("checked")).toBe(true);
		expect(firstOnValueChange).toHaveBeenCalledOnce();
		expect(firstOnValueChange).toHaveBeenCalledWith(false);
		expect(secondOnValueChange).toHaveBeenCalledOnce();
		expect(secondOnValueChange).toHaveBeenCalledWith(true);
	});

	it("isolates standalone radio groups in different forms", () =>
	{
		const container = render(
			<>
				<form id="form-a">
					<Radio name="choice" defaultChecked/>
					<Radio name="choice"/>
				</form>
				<form id="form-b">
					<Radio name="choice"/>
				</form>
			</>
		);
		const radios = Array.from(container.querySelectorAll<HTMLInputElement>("input[type='radio']"));

		act(() => container.querySelectorAll<HTMLElement>("form#form-a .container")[1].click());
		expect(radios[0].checked).toBe(false);
		expect(radios[1].checked).toBe(true);

		act(() => container.querySelector<HTMLElement>("form#form-b .container")!.click());
		expect(radios[1].checked).toBe(true);
		expect(radios[2].checked).toBe(true);
	});

	it.each(["top", "bottom", "start", "end"] as const)("renders and associates a %s label", labelPlacement =>
	{
		const container = render(<Label label="Enable alerts" placement={labelPlacement}><Radio required/></Label>);
		const label = container.querySelector<HTMLLabelElement>("label")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(label.htmlFor).toBe(input.id);
		expect(label.textContent).toBe("Enable alerts*");
		expect(label.classList.contains(labelPlacement)).toBe(true);
		expect(container.querySelector(".Radio")?.classList.contains(`label-position-${labelPlacement}`)).toBe(true);

		act(() => label.click());
		expect(input.checked).toBe(true);
	});

	it("shows native validation errors and clears them after selection", () =>
	{
		const onInvalid = vi.fn();
		const container = render(<Radio required onInvalid={onInvalid}/>);
		const radioContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => input.dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));

		expect(onInvalid).toHaveBeenCalledOnce();
		expect(container.querySelector(".Radio")?.textContent).toContain(input.validationMessage);

		act(() => radioContainer.click());

		expect(container.querySelector(".Radio > span")).toBeNull();
	});
});

describe("RadioGroup", () =>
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

	it("renders an uncontrolled group with no initial selection", () =>
	{
		const container = render(
			<RadioGroup name="choice">
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		expect(inputs.every(input => input.checked === false)).toBe(true);
		expect(inputs.every(input => input.name === "choice")).toBe(true);
	});

	it("selects only the matching defaultValue in an uncontrolled group", () =>
	{
		const container = render(
			<RadioGroup name="choice" defaultValue="b">
				<Radio value="a"/>
				<Radio value="b"/>
				<Radio value="c"/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		expect(inputs.map(input => input.checked)).toEqual([false, true, false]);
	});

	it("changes the uncontrolled group value and calls group callbacks", () =>
	{
		const onValueChange = vi.fn();
		const onChange = vi.fn();
		const onRadioValueChange = vi.fn();
		const onFirstRadioValueChange = vi.fn();
		const container = render(
			<RadioGroup name="choice" defaultValue="a" onValueChange={onValueChange} onChange={onChange}>
				<Radio value="a" onValueChange={onFirstRadioValueChange}/>
				<Radio value="b" onValueChange={onRadioValueChange}/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		act(() => inputs[1].click());

		expect(inputs.map(input => input.checked)).toEqual([false, true]);
		expect(onValueChange).toHaveBeenCalledOnce();
		expect(onValueChange).toHaveBeenCalledWith("b");
		expect(onRadioValueChange).toHaveBeenCalledOnce();
		expect(onRadioValueChange).toHaveBeenCalledWith(true);
		expect(onFirstRadioValueChange).toHaveBeenCalledOnce();
		expect(onFirstRadioValueChange).toHaveBeenCalledWith(false);
		expect(onChange).toHaveBeenCalledOnce();
		expect(onChange.mock.calls[0][0].target.value).toBe("b");
	});

	it("supports numeric group values", () =>
	{
		const onValueChange = vi.fn();
		const container = render(
			<RadioGroup name="priority" defaultValue={2} onValueChange={onValueChange}>
				<Radio value={1}/>
				<Radio value={2}/>
				<Radio value={3}/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		expect(inputs.map(input => input.checked)).toEqual([false, true, false]);
		act(() => inputs[2].click());

		expect(inputs.map(input => input.checked)).toEqual([false, false, true]);
		expect(onValueChange).toHaveBeenCalledWith(3);
	});

	it("keeps a controlled group value until the owner rerenders it", () =>
	{
		const onValueChange = vi.fn();
		const container = render(
			<RadioGroup name="choice" value="a" onValueChange={onValueChange}>
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		act(() => inputs[1].click());

		expect(inputs.map(input => input.checked)).toEqual([true, false]);
		expect(onValueChange).toHaveBeenCalledWith("b");

		rerender(container,
			<RadioGroup name="choice" value="b" onValueChange={onValueChange}>
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);

		expect(inputs.map(input => input.checked)).toEqual([false, true]);
	});

	it("isolates two radio groups with different names", () =>
	{
		const container = render(
			<>
				<RadioGroup name="choice-a" defaultValue="a">
					<Radio value="a"/>
					<Radio value="b"/>
				</RadioGroup>
				<RadioGroup name="choice-b" defaultValue="b">
					<Radio value="a"/>
					<Radio value="b"/>
				</RadioGroup>
			</>
		);
		const groupA = Array.from(container.querySelectorAll<HTMLInputElement>("input[name='choice-a']"));
		const groupB = Array.from(container.querySelectorAll<HTMLInputElement>("input[name='choice-b']"));

		expect(groupA.map(input => input.checked)).toEqual([true, false]);
		expect(groupB.map(input => input.checked)).toEqual([false, true]);

		act(() => groupA[1].click());

		expect(groupA.map(input => input.checked)).toEqual([false, true]);
		expect(groupB.map(input => input.checked)).toEqual([false, true]);
	});

	it("keeps independent radios separate from a radio group", () =>
	{
		const onGroupChange = vi.fn();
		const container = render(
			<>
				<Radio name="independent" defaultChecked/>
				<Radio name="independent"/>
				<RadioGroup name="group" defaultValue="one" onValueChange={onGroupChange}>
					<Radio value="one"/>
					<Radio value="two"/>
				</RadioGroup>
			</>
		);
		const independent = Array.from(container.querySelectorAll<HTMLInputElement>("input[name='independent']"));
		const grouped = Array.from(container.querySelectorAll<HTMLInputElement>("input[name='group']"));

		expect(independent.map(input => input.checked)).toEqual([true, false]);
		expect(grouped.map(input => input.checked)).toEqual([true, false]);

		act(() => container.querySelectorAll<HTMLElement>("input[name='group']")[1].closest<HTMLElement>(".container")!.click());

		expect(grouped.map(input => input.checked)).toEqual([false, true]);
		expect(independent.map(input => input.checked)).toEqual([true, false]);
		expect(onGroupChange).toHaveBeenCalledWith("two");

		act(() => container.querySelectorAll<HTMLElement>("input[name='independent']")[1].closest<HTMLElement>(".container")!.click());

		expect(independent.map(input => input.checked)).toEqual([false, true]);
		expect(grouped.map(input => input.checked)).toEqual([false, true]);
	});

	it("allows a radio without a value to remain outside group selection", () =>
	{
		const onValueChange = vi.fn();
		const container = render(
			<RadioGroup name="choice" defaultValue="a" onValueChange={onValueChange}>
				<Radio value="a"/>
				<Radio/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		expect(inputs.map(input => input.checked)).toEqual([true, false]);
		act(() => inputs[1].click());

		expect(inputs.map(input => input.checked)).toEqual([true, false]);
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("exposes radio roles and checked states for every group child", () =>
	{
		const container = render(
			<RadioGroup name="choice" value="b">
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);
		const radios = Array.from(container.querySelectorAll<HTMLElement>(".container"));

		expect(radios.map(radio => radio.getAttribute("role"))).toEqual(["radio", "radio"]);
		expect(radios.map(radio => radio.getAttribute("aria-checked"))).toEqual(["false", "true"]);
	});

	it("marks a required radio group invalid and reports the native error", () =>
	{
		const onInvalid = vi.fn();
		const onErrorChange = vi.fn();
		const container = render(
			<RadioGroup name="choice" required requiredMessage="Choose an option" onInvalid={onInvalid} onErrorChange={onErrorChange}>
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		expect(inputs.every(input => input.required)).toBe(true);
		act(() => inputs[0].dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));

		expect(onInvalid).toHaveBeenCalledOnce();
		expect(onErrorChange).toHaveBeenCalledWith("Choose an option");
		expect(container.querySelector(".RadioGroup")?.classList.contains("error")).toBe(true);
		expect(container.querySelector(".error-message")?.textContent).toBe("Choose an option");
		expect(container.querySelectorAll(".Radio.error")).toHaveLength(2);
	});

	it("clears the radio group error after selecting a value", () =>
	{
		const onErrorChange = vi.fn();
		const container = render(
			<RadioGroup name="choice" required errorMessage="Choose an option" onErrorChange={onErrorChange}>
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));

		act(() => inputs[0].dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));
		expect(container.querySelector(".RadioGroup")?.classList.contains("error")).toBe(true);

		act(() => inputs[1].closest<HTMLElement>(".container")?.click());

		expect(container.querySelector(".RadioGroup")?.classList.contains("error")).toBe(false);
		expect(container.querySelector(".error-message")).toBeNull();
		expect(onErrorChange).toHaveBeenLastCalledWith(undefined);
	});

	it("supports an externally controlled error state and message", () =>
	{
		const container = render(
			<RadioGroup name="choice" error errorMessage="Invalid selection">
				<Radio value="a"/>
				<Radio value="b"/>
			</RadioGroup>
		);

		expect(container.querySelector(".RadioGroup")?.classList.contains("error")).toBe(true);
		expect(container.querySelector(".error-message")?.textContent).toBe("Invalid selection");
		expect(container.querySelectorAll(".Radio.error")).toHaveLength(2);
	});
});
