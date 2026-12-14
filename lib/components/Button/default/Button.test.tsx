import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import OrderedCollection, {type OrderedCollectionChildData} from "@misc/OrderedCollection";
import Theme from "@components/Theme";
import Button, {type ButtonProps} from "./index";

const roots: Root[] = [];

function render(element: ReactNode)
{
	const container = document.createElement("div");
	const root = createRoot(container);

	document.body.append(container);
	roots.push(root);
	act(() => root.render(
		<Theme primaryColor="#6750A4" colorScheme="light" noDefaultStyle>
			{element}
		</Theme>
	));
	return (container);
}

describe("Button", () =>
{
	beforeEach(() =>
	{
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		vi.stubGlobal("matchMedia", vi.fn((media: string) => ({
			matches: false,
			media,
			onchange: null,
			addListener: vi.fn(),
			removeListener: vi.fn(),
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			dispatchEvent: vi.fn()
		})));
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
		document.head.querySelectorAll('style[href^="theme_"]').forEach(style => style.remove());
		vi.unstubAllGlobals();
	});

	it("renders its label, native attributes, styles and custom class", () =>
	{
		const container = render(
			<Button
				id="save"
				label="Save changes"
				color="tonal"
				size="large"
				width="stretch"
				shape="square"
				disabled
				className="custom-button"
				data-testid="save-button"
			/>
		);
		const button = container.querySelector<HTMLButtonElement>("#save")!;

		expect(button.tagName).toBe("BUTTON");
		expect(button.getAttribute("role")).toBe("button");
		expect(button.getAttribute("aria-label")).toBe("Save changes");
		expect(button.disabled).toBe(true);
		expect(button.classList.contains("Button")).toBe(true);
		expect(button.classList.contains("tonal")).toBe(true);
		expect(button.classList.contains("large")).toBe(true);
		expect(button.classList.contains("width-stretch")).toBe(true);
		expect(button.classList.contains("square")).toBe(true);
		expect(button.classList.contains("custom-button")).toBe(true);
		expect(button.getAttribute("data-testid")).toBe("save-button");
	});

	it("calls onClick and toggles an uncontrolled selectable button", () =>
	{
		const onClick = vi.fn();
		const onSelected = vi.fn();
		const container = render(<Button label="Favorite" selectable defaultSelected={false} onClick={onClick} onSelected={onSelected}/>);
		const button = container.querySelector<HTMLButtonElement>("button")!;

		expect(button.classList.contains("selected")).toBe(false);
		expect(button.hasAttribute("defaultselected")).toBe(false);
		act(() => button.click());
		expect(onClick).toHaveBeenCalledOnce();
		expect(onSelected).toHaveBeenCalledWith(true);
		expect(button.classList.contains("selected")).toBe(true);

		act(() => button.click());
		expect(onSelected).toHaveBeenLastCalledWith(false);
		expect(button.classList.contains("selected")).toBe(false);
	});

	it("reports selection requests without changing a controlled value", () =>
	{
		const onSelected = vi.fn();
		const container = render(<Button label="Favorite" selectable selected={false} onSelected={onSelected}/>);
		const button = container.querySelector<HTMLButtonElement>("button")!;

		act(() => button.click());

		expect(onSelected).toHaveBeenCalledWith(true);
		expect(button.classList.contains("selected")).toBe(false);
	});

	it("evaluates label and icon functions for selectable states", () =>
	{
		const label = vi.fn((selected: boolean) => selected ? "Saved" : "Save");
		const icon = vi.fn((selected: boolean) => selected ? "check" : "add");
		const container = render(<Button selectable defaultSelected label={label} icon={icon}/>);

		expect(label).toHaveBeenCalledWith(true);
		expect(icon).toHaveBeenCalledWith(true);
		expect(container.querySelector("button")?.getAttribute("aria-label")).toBe("Saved");
		expect(container.querySelector(".Icon")?.textContent).toBe("check");
	});

	it("registers its props in an OrderedCollection without rendering a button", () =>
	{
		const updates: OrderedCollectionChildData<ButtonProps>[][] = [];
		const onChildrenChange = (children: OrderedCollectionChildData<ButtonProps>[]) => updates.push(children);
		const container = render(
			<OrderedCollection<ButtonProps> name="Actions" childName="Button" onChildrenChange={onChildrenChange}>
				<Button id="archive" label="Archive" color="outlined"/>
			</OrderedCollection>
		);

		expect(container.querySelector("button")).toBeNull();
		expect(container.querySelector(".OrderedCollectionChild")?.getAttribute("data-name")).toBe("Button");
		expect(updates.at(-1)).toEqual([
			expect.objectContaining({id: "archive", orderedCollectionName: "Button", label: "Archive", color: "outlined"})
		]);
	});
});
