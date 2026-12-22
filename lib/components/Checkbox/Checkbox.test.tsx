import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Checkbox, {type CheckboxProps} from "./index";
import Label from "@components/Label";
import OrderedCollection, {type OrderedCollectionChildData} from "@misc/OrderedCollection";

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

describe("Checkbox", () =>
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

	it("renders an unchecked checkbox with a generated input id", () =>
	{
		const container = render(<Checkbox />);
		const checkbox = container.querySelector<HTMLElement>(".Checkbox")!;
		const containerElement = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.type).toBe("checkbox");
		expect(input.checked).toBe(false);
		expect(input.id).not.toBe("");
		expect(containerElement.tabIndex).toBe(0);
		expect(containerElement.getAttribute("role")).toBe("checkbox");
		expect(containerElement.getAttribute("aria-checked")).toBe("false");
		expect(checkbox.classList.contains("checked")).toBe(false);
		expect(container.querySelector(".icon")).toBeNull();
	});

	it("renders an unchecked checkbox with defaultChecked=false", () =>
	{
		const container = render(<Checkbox defaultChecked={false}/>);
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.checked).toBe(false);
		expect(input.indeterminate).toBe(false);
	});

	it("renders a checked uncontrolled checkbox", () =>
	{
		const container = render(<Checkbox defaultChecked />);
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.checked).toBe(true);
		expect(container.querySelector(".container")?.classList.contains("checked")).toBe(true);
		expect(container.querySelector(".icon")?.textContent).toBe("check");
	});

	it("forwards native input attributes and supplied id", () =>
	{
		const container = render(
			<Checkbox
				id="terms"
				name="agreement"
				required
				disabled
				aria-label="Accept terms"
				data-testid="terms-checkbox"
			/>
		);
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(input.id).toBe("terms");
		expect(input.name).toBe("agreement");
		expect(input.required).toBe(true);
		expect(input.disabled).toBe(true);
		expect(input.getAttribute("aria-label")).toBe("Accept terms");
		expect(input.dataset.testid).toBe("terms-checkbox");
	});

	it("forwards className and style to the rendered checkbox", () =>
	{
		const container = render(<Checkbox className="custom-checkbox" style={{marginLeft: "4px"}} />);
		const checkbox = container.querySelector<HTMLElement>(".Checkbox")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(checkbox.classList.contains("custom-checkbox")).toBe(true);
		expect(input.style.marginLeft).toBe("4px");
	});

	it.each(["top", "bottom", "start", "end"] as const)("renders and associates a %s label", labelPlacement =>
	{
		const container = render(<Label label="Enable alerts" placement={labelPlacement}><Checkbox required /></Label>);
		const label = container.querySelector<HTMLLabelElement>("label")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		expect(label.htmlFor).toBe(input.id);
		expect(label.textContent).toBe("Enable alerts*");
		expect(label.classList.contains(labelPlacement)).toBe(true);
		expect(container.querySelector(".Checkbox")?.classList.contains(`label-position-${labelPlacement}`)).toBe(true);

		act(() => label.click());
		expect(input.checked).toBe(true);
	});

	it("updates uncontrolled state and calls native and value change callbacks", () =>
	{
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		const container = render(<Checkbox onChange={onChange} onValueChange={onValueChange}/>);
		const checkboxContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => checkboxContainer.click());

		expect(input.checked).toBe(true);
		expect(checkboxContainer.classList.contains("checked")).toBe(true);
		expect(onChange).toHaveBeenCalledOnce();
		expect(onChange.mock.calls[0][0].target.checked).toBe(true);
		expect(onValueChange).toHaveBeenCalledOnce();
		expect(onValueChange).toHaveBeenCalledWith(true);

		act(() => checkboxContainer.click());

		expect(input.checked).toBe(false);
		expect(onValueChange).toHaveBeenLastCalledWith(false);
	});

	it("keeps a controlled value until the owner rerenders it", () =>
	{
		const onValueChange = vi.fn();
		const container = render(<Checkbox checked={false} onValueChange={onValueChange}/>);
		const checkboxContainer = container.querySelector<HTMLElement>(".container")!;

		act(() => checkboxContainer.click());

		expect(checkboxContainer.classList.contains("checked")).toBe(false);
		expect(onValueChange).toHaveBeenCalledWith(true);

		rerender(container, <Checkbox checked onValueChange={onValueChange}/>);
		expect(checkboxContainer.classList.contains("checked")).toBe(true);
		expect(container.querySelector<HTMLInputElement>("input")?.checked).toBe(true);
	});

	it("does not activate or enter the tab order when disabled", () =>
	{
		const onChange = vi.fn();
		const onValueChange = vi.fn();
		const container = render(
			<Label label="Disabled option" placement="end">
				<Checkbox disabled onChange={onChange} onValueChange={onValueChange}/>
			</Label>
		);
		const checkboxContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;
		const checkbox = container.querySelector<HTMLElement>(".Checkbox")!;
		const label = container.querySelector<HTMLLabelElement>("label")!;

		expect(checkboxContainer.tabIndex).toBe(-1);
		expect(checkboxContainer.classList.contains("disabled")).toBe(true);
		expect(checkboxContainer.getAttribute("aria-disabled")).toBe("true");
		expect(checkbox.classList.contains("disabled")).toBe(true);
		expect(label.classList.contains("end")).toBe(true);

		act(() =>
		{
			checkboxContainer.click();
			checkboxContainer.dispatchEvent(new KeyboardEvent("keydown", {code: "Space", bubbles: true, cancelable: true}));
		});

		expect(input.checked).toBe(false);
		expect(onChange).not.toHaveBeenCalled();
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it("shows native validation errors and calls onInvalid", () =>
	{
		const onInvalid = vi.fn();
		const container = render(<Checkbox required onInvalid={onInvalid}/>);
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => input.dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));

		expect(onInvalid).toHaveBeenCalledOnce();
		expect(container.querySelector(".Checkbox")?.textContent).toContain(input.validationMessage);

		act(() => input.dispatchEvent(new Event("change", {bubbles: true})));
	});

	it("clears the validation message after a change", () =>
	{
		const container = render(<Checkbox required />);
		const checkboxContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => input.dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));
		expect(container.querySelector(".Checkbox")?.textContent).not.toBe("");

		act(() => checkboxContainer.click());

		expect(container.querySelector(".Checkbox")?.querySelector(":scope > .content > span")).toBeNull();
	});

	it("uses onInvalidMessage for the validation message and applies the error style", () =>
	{
		const onInvalid = vi.fn();
		const onInvalidMessage = vi.fn((validity: ValidityState, defaultMessage: string) =>
		{
			expect(validity.valueMissing).toBe(true);
			expect(defaultMessage).not.toBe("");
			return "Please accept this option";
		});
		const container = render(
			<Label label="Accept terms" placement="end">
				<Checkbox required onInvalid={onInvalid} onInvalidMessage={onInvalidMessage}/>
			</Label>
		);
		const checkbox = container.querySelector<HTMLElement>(".Checkbox")!;
		const checkboxContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => input.dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));

		expect(onInvalidMessage).toHaveBeenCalledOnce();
		expect(onInvalid).toHaveBeenCalledOnce();
		expect(checkbox.classList.contains("error")).toBe(true);
		expect(checkboxContainer.classList.contains("error")).toBe(true);
		expect(container.querySelector(".error-message")?.textContent).toBe("Please accept this option");
		expect(container.querySelector("label")?.classList.contains("error")).toBe(true);
	});

	it("clears the custom validation state after selection", () =>
	{
		const container = render(
			<Checkbox required onInvalidMessage={() => "Please accept this option"} />
		);
		const checkboxContainer = container.querySelector<HTMLElement>(".container")!;
		const input = container.querySelector<HTMLInputElement>("input")!;

		act(() => input.dispatchEvent(new Event("invalid", {bubbles: false, cancelable: true})));
		expect(container.querySelector(".error-message")?.textContent).toBe("Please accept this option");

		act(() => checkboxContainer.click());

		expect(container.querySelector(".Checkbox")?.classList.contains("error")).toBe(false);
		expect(container.querySelector(".error-message")).toBeNull();
	});

	it("supports indeterminate state through child checkboxes", () =>
	{
		const container = render(
			<Checkbox>
				<Label label="Child 1" placement="end"><Checkbox /></Label>
				<Label label="Child 2" placement="end"><Checkbox defaultChecked /></Label>
			</Checkbox>
		);
		const parent = container.querySelector<HTMLElement>(".Checkbox")!;
		const parentContainer = parent.querySelector<HTMLElement>(":scope > .content > .container")!;
		const parentInput = parent.querySelector<HTMLInputElement>(":scope > .content input")!;
		const childInputs = Array.from(parent.querySelectorAll<HTMLInputElement>(".children input"));

		expect(childInputs).toHaveLength(2);
		expect(parentContainer.getAttribute("aria-checked")).toBe("mixed");
		expect(parentInput.indeterminate).toBe(true);

		act(() => parentContainer.click());
		expect(Array.from(parent.querySelectorAll<HTMLInputElement>(".children input")).every(input => input.checked)).toBe(true);
		expect(parentContainer.getAttribute("aria-checked")).toBe("true");

		act(() => parentContainer.click());
		expect(Array.from(parent.querySelectorAll<HTMLInputElement>(".children input")).every(input => !input.checked)).toBe(true);
		expect(parentContainer.getAttribute("aria-checked")).toBe("false");
	});

	it("cascades checked state and propagates indeterminate state through deeply nested children", () =>
	{
		const container = render(
			<Checkbox>
				<Label label="Level 1" placement="end">
					<Checkbox>
						<Label label="Level 2" placement="end">
							<Checkbox>
								<Label label="Leaf 1" placement="end"><Checkbox /></Label>
								<Label label="Leaf 2" placement="end"><Checkbox defaultChecked /></Label>
							</Checkbox>
						</Label>
					</Checkbox>
				</Label>
			</Checkbox>
		);
		const checkboxes = Array.from(container.querySelectorAll<HTMLElement>(".Checkbox"));
		const inputs = Array.from(container.querySelectorAll<HTMLInputElement>("input"));
		const containers = Array.from(container.querySelectorAll<HTMLElement>(".container"));

		act(() => containers[0].click());
		expect(inputs.every(input => input.checked)).toBe(true);
		expect(containers.map(element => element.getAttribute("aria-checked"))).toEqual(["true", "true", "true", "true", "true"]);

		act(() => containers[3].click());
		expect(inputs.slice(0, 3).every(input => input.indeterminate)).toBe(true);
		expect(containers.slice(0, 3).map(element => element.getAttribute("aria-checked"))).toEqual(["mixed", "mixed", "mixed"]);
		expect(inputs[3].checked).toBe(false);
		expect(inputs[4].checked).toBe(true);
		expect(checkboxes).toHaveLength(5);

		act(() => containers[0].click());
		expect(inputs.every(input => input.checked)).toBe(true);
		expect(containers.map(element => element.getAttribute("aria-checked"))).toEqual(["true", "true", "true", "true", "true"]);
	});

	it("ignores disabled child checkboxes in the parent state", () =>
	{
		const container = render(
			<Checkbox>
				<Label label="Enabled" placement="end"><Checkbox /></Label>
				<Label label="Disabled checked" placement="end"><Checkbox disabled defaultChecked /></Label>
			</Checkbox>
		);
		const parent = container.querySelector<HTMLElement>(":scope > .Checkbox")!;
		const parentContainer = parent.querySelector<HTMLElement>(":scope > .content > .container")!;
		const childInputs = Array.from(parent.querySelectorAll<HTMLInputElement>(".children input"));

		expect(childInputs).toHaveLength(2);
		expect(childInputs[0].disabled).toBe(false);
		expect(childInputs[1].disabled).toBe(true);
		expect(childInputs[1].checked).toBe(true);
		expect(parentContainer.getAttribute("aria-checked")).toBe("false");

		act(() => parentContainer.click());

		expect(childInputs[0].checked).toBe(true);
		expect(childInputs[1].checked).toBe(true);
		expect(parentContainer.getAttribute("aria-checked")).toBe("true");

		act(() => parentContainer.click());

		expect(childInputs[0].checked).toBe(false);
		expect(childInputs[1].checked).toBe(true);
		expect(parentContainer.getAttribute("aria-checked")).toBe("false");
	});

	it("does not change disabled children when toggling the parent", () =>
	{
		const container = render(
			<Checkbox>
				<Label label="Disabled unchecked" placement="end"><Checkbox disabled /></Label>
				<Label label="Enabled" placement="end"><Checkbox /></Label>
			</Checkbox>
		);
		const parentContainer = container.querySelector<HTMLElement>(".Checkbox > .content > .container")!;
		const childInputs = Array.from(container.querySelectorAll<HTMLInputElement>(".children input"));

		act(() => parentContainer.click());

		expect(childInputs[0].checked).toBe(false);
		expect(childInputs[1].checked).toBe(true);
		expect(parentContainer.getAttribute("aria-checked")).toBe("true");
	});
});

describe("Checkbox in OrderedCollection", () =>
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

	it("registers checkbox props instead of rendering an input", () =>
	{
		const childrenUpdates: OrderedCollectionChildData<CheckboxProps>[][] = [];
		const onChildrenChange = (children: OrderedCollectionChildData<CheckboxProps>[]) => childrenUpdates.push(children);
		const container = render(
			<OrderedCollection<CheckboxProps> name="Choices" childName="Checkbox" onChildrenChange={onChildrenChange}>
				<Checkbox id="choice" name="choice" defaultChecked />
			</OrderedCollection>
		);

		expect(container.querySelector("input")).toBeNull();
		expect(container.querySelector(".OrderedCollectionChild")?.getAttribute("data-name")).toBe("Checkbox");
		expect(childrenUpdates.at(-1)).toEqual([
			expect.objectContaining({
				id: "choice",
				orderedCollectionName: "Checkbox",
				name: "choice",
				defaultChecked: true
			})
		]);
	});
});
