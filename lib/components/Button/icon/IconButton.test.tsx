import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import OrderedCollection, {type OrderedCollectionChildData} from "@misc/OrderedCollection";
import Theme from "@components/Theme";
import IconButton, {type IconButtonProps} from "./index";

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

describe("IconButton", () =>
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

	it("renders an accessible icon button with forwarded attributes", () =>
	{
		const container = render(
			<IconButton
				id="refresh"
				icon="refresh"
				aria-label="Refresh"
				color="outlined"
				size="small"
				width="wide"
				shape="square"
				disabled
				className="custom-icon-button"
				data-testid="refresh-button"
			/>
		);
		const button = container.querySelector<HTMLButtonElement>("#refresh")!;

		expect(button.tagName).toBe("BUTTON");
		expect(button.getAttribute("role")).toBe("button");
		expect(button.getAttribute("aria-label")).toBe("Refresh");
		expect(button.disabled).toBe(true);
		expect(button.classList.contains("IconButton")).toBe(true);
		expect(button.classList.contains("outlined")).toBe(true);
		expect(button.classList.contains("small")).toBe(true);
		expect(button.classList.contains("wide")).toBe(true);
		expect(button.classList.contains("square")).toBe(true);
		expect(button.classList.contains("custom-icon-button")).toBe(true);
		expect(button.getAttribute("data-testid")).toBe("refresh-button");
		expect(container.querySelector(".Icon")?.textContent).toBe("refresh");
	});

	it("accepts a custom icon element", () =>
	{
		const container = render(
			<IconButton
				icon={<span className="custom-glyph" aria-hidden="true">R</span>}
				aria-label="Reset"
			/>
		);

		expect(container.querySelector("button")?.getAttribute("aria-label")).toBe("Reset");
		expect(container.querySelector(".custom-glyph")?.textContent).toBe("R");
		expect(container.querySelector(".Icon")).toBeNull();
	});

	it("toggles an uncontrolled selectable icon button and calls onSelected", () =>
	{
		const onSelected = vi.fn();
		const container = render(<IconButton icon="favorite" aria-label="Favorite" selectable onSelected={onSelected}/>);
		const button = container.querySelector<HTMLButtonElement>("button")!;

		act(() => button.click());
		expect(onSelected).toHaveBeenCalledWith(true);
		expect(button.classList.contains("selected")).toBe(true);

		act(() => button.click());
		expect(onSelected).toHaveBeenLastCalledWith(false);
		expect(button.classList.contains("selected")).toBe(false);
	});

	it("preserves a controlled selection and passes it to a dynamic icon", () =>
	{
		const onSelected = vi.fn();
		const icon = vi.fn((selected: boolean) => selected ? "favorite" : "favorite_border");
		// @ts-expect-error
		const container = render(<IconButton icon={icon} aria-label="Favorite" selectable selected onSelected={onSelected}/>);
		const button = container.querySelector<HTMLButtonElement>("button")!;

		expect(icon).toHaveBeenCalledWith(true);
		expect(container.querySelector(".Icon")?.textContent).toBe("favorite");
		act(() => button.click());

		expect(onSelected).toHaveBeenCalledWith(false);
		expect(button.classList.contains("selected")).toBe(true);
	});

	it("registers its props in an OrderedCollection instead of rendering a button", () =>
	{
		const updates: OrderedCollectionChildData<IconButtonProps>[][] = [];
		const onChildrenChange = (children: OrderedCollectionChildData<IconButtonProps>[]) => updates.push(children);
		const container = render(
			<OrderedCollection<IconButtonProps> name="Actions" childName="IconButton" onChildrenChange={onChildrenChange}>
				<IconButton id="close" icon="close" aria-label="Close"/>
			</OrderedCollection>
		);

		expect(container.querySelector("button")).toBeNull();
		expect(container.querySelector(".OrderedCollectionChild")?.getAttribute("data-name")).toBe("IconButton");
		expect(updates.at(-1)).toEqual([
			expect.objectContaining({id: "close", orderedCollectionName: "IconButton", icon: "close"})
		]);
	});
});
