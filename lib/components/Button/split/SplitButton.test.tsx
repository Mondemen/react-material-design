import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Theme from "@components/Theme";
import SplitButton from "./index";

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

function pointerDown(element: HTMLElement)
{
	act(() => element.dispatchEvent(new Event("pointerdown", {bubbles: true, cancelable: true})));
}

describe("SplitButton", () =>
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

	it("renders a leading text button and a trailing dropdown button", () =>
	{
		const container = render(
			<SplitButton label="Export" color="tonal" size="large">
				<span className="export-option">PDF</span>
			</SplitButton>
		);
		const split = container.querySelector(".SplitButton")!;
		const [leading, trailing] = Array.from(split.querySelectorAll<HTMLButtonElement>("button"));

		expect(split.classList.contains("large")).toBe(true);
		expect(leading.getAttribute("aria-label")).toBe("Export");
		expect(leading.classList.contains("leading")).toBe(true);
		expect(leading.classList.contains("tonal")).toBe(true);
		expect(trailing.classList.contains("trailing")).toBe(true);
		expect(trailing.getAttribute("aria-label")).toBeNull();
		expect(trailing.querySelector(".Icon")?.textContent).toBe("keyboard_arrow_down");
		expect(container.querySelector(".export-option")?.textContent).toBe("PDF");
		expect(container.querySelector(".Menu.visible")).toBeNull();
	});

	it("opens and closes the dropdown on the trailing button, reflecting its selected state", () =>
	{
		const container = render(
			<SplitButton label="Export">
				<span>PDF</span>
			</SplitButton>
		);
		const trailing = container.querySelector<HTMLButtonElement>("button.trailing")!;

		expect(trailing.classList.contains("selected")).toBe(false);
		pointerDown(trailing);
		expect(trailing.classList.contains("selected")).toBe(true);
		expect(container.querySelector(".Menu.visible")).not.toBeNull();

		pointerDown(trailing);
		expect(trailing.classList.contains("selected")).toBe(false);
		expect(container.querySelector(".Menu.visible")).toBeNull();
	});

	it("renders both parts as native buttons", () =>
	{
		const container = render(<SplitButton label="Export">PDF</SplitButton>);
		const buttons = container.querySelectorAll<HTMLButtonElement>(".SplitButton button");

		expect(buttons).toHaveLength(2);
		expect(Array.from(buttons).every(button => button.tagName === "BUTTON")).toBe(true);
	});

	it("forwards disabled, emphasized and density props to its buttons and dropdown", () =>
	{
		const container = render(
			<SplitButton label="Export" disabled emphasized density={-2}>
				<span>PDF</span>
			</SplitButton>
		);
		const [leading, trailing] = Array.from(container.querySelectorAll<HTMLButtonElement>(".SplitButton button"));

		expect(leading.disabled).toBe(true);
		expect(trailing.disabled).toBe(true);
		expect(leading.classList.contains("emphasized")).toBe(true);
		expect(trailing.classList.contains("emphasized")).toBe(true);

		pointerDown(trailing);
		expect(container.querySelector(".Menu")?.classList.contains("density-2")).toBe(true);
	});
});
