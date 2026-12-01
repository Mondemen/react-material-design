import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Button from "../default";
import IconButton from "../icon";
import Theme from "@components/Theme";
import ButtonGroup from "./index";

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

describe("ButtonGroup", () =>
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

	it("renders Button and IconButton children with shared group styling", () =>
	{
		const container = render(
			<ButtonGroup type="connected" size="large" shape="square" className="custom-group" aria-label="Formatting">
				<Button id="bold" label="Bold"/>
				<IconButton id="italic" icon="format_italic" aria-label="Italic"/>
			</ButtonGroup>
		);
		const group = container.querySelector(".ButtonGroup")!;
		const buttons = container.querySelectorAll<HTMLButtonElement>(".ButtonGroup button");

		expect(group.classList.contains("connected")).toBe(true);
		expect(group.classList.contains("square")).toBe(true);
		expect(group.classList.contains("custom-group")).toBe(true);
		expect(group.getAttribute("aria-label")).toBe("Formatting");
		expect(buttons).toHaveLength(2);
		expect(buttons[0].id).toBe("bold");
		expect(buttons[1].id).toBe("italic");
		expect(buttons[0].classList.contains("large")).toBe(true);
		expect(buttons[1].classList.contains("large")).toBe(true);
		expect(buttons[0].type).toBe("button");
		expect(buttons[1].type).toBe("button");
	});

	it("selects one child at a time and reports the selected child id", () =>
	{
		const onSelected = vi.fn();
		const container = render(
			<ButtonGroup selectable="single" onSelected={onSelected}>
				<Button id="first" label="First"/>
				<Button id="second" label="Second"/>
			</ButtonGroup>
		);
		const [first, second] = Array.from(container.querySelectorAll<HTMLButtonElement>(".ButtonGroup button"));

		act(() => first.click());
		expect(onSelected).toHaveBeenCalledOnce();
		expect(first.classList.contains("selected")).toBe(true);

		act(() => second.click());
		expect(onSelected).toHaveBeenLastCalledWith("second");
		expect(first.classList.contains("selected")).toBe(false);
		expect(second.classList.contains("selected")).toBe(true);
	});

	it("preserves a controlled single selection while reporting another choice", () =>
	{
		const onSelected = vi.fn();
		const container = render(
			<ButtonGroup selectable="single" selected="first" onSelected={onSelected}>
				<Button id="first" label="First"/>
				<Button id="second" label="Second"/>
			</ButtonGroup>
		);
		const [first, second] = Array.from(container.querySelectorAll<HTMLButtonElement>(".ButtonGroup button"));

		act(() => second.click());

		expect(onSelected).toHaveBeenCalledWith("second");
		expect(first.classList.contains("selected")).toBe(true);
		expect(second.classList.contains("selected")).toBe(false);
	});

	it("supports independent multiple selections including icon buttons", () =>
	{
		const onSelected = vi.fn();
		const container = render(
			<ButtonGroup selectable="multiple" onSelected={onSelected}>
				<Button id="bold" label="Bold"/>
				<IconButton id="italic" icon="format_italic" aria-label="Italic"/>
				<Button id="underline" label="Underline"/>
			</ButtonGroup>
		);
		const [bold, italic, underline] = Array.from(container.querySelectorAll<HTMLButtonElement>(".ButtonGroup button"));

		act(() => bold.click());
		expect(onSelected).toHaveBeenLastCalledWith(["bold"]);
		act(() => italic.click());
		expect(onSelected).toHaveBeenLastCalledWith(["bold", "italic"]);
		act(() => bold.click());
		expect(onSelected).toHaveBeenLastCalledWith(["italic"]);
		expect(bold.classList.contains("selected")).toBe(false);
		expect(italic.classList.contains("selected")).toBe(true);
		expect(underline.classList.contains("selected")).toBe(false);
	});

	it("keeps a required single selection selected when clicked again", () =>
	{
		const onSelected = vi.fn();
		const container = render(
			<ButtonGroup selectable="single" required selected="first" onSelected={onSelected}>
				<Button id="first" label="First"/>
			</ButtonGroup>
		);
		const first = container.querySelector<HTMLButtonElement>(".ButtonGroup button")!;

		act(() => first.click());

		expect(onSelected).toHaveBeenCalledOnce();
		expect(first.classList.contains("selected")).toBe(true);
	});
});
