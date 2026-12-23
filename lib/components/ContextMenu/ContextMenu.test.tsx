import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Theme from "@components/Theme";
import ContextMenu from "./index";
import {MenuItem} from "@components/Menu";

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

function menuItem(container: HTMLElement, label: string)
{
	return (Array.from(container.querySelectorAll<HTMLElement>(".MenuItem")).find(item => item.getAttribute("aria-label") === label));
}

function renderOnSurface(children: ReactNode)
{
	const container = render(
		<div id="surface" tabIndex={-1}>
			<ContextMenu>
				{children}
			</ContextMenu>
		</div>
	);
	return ({
		container,
		surface: container.querySelector<HTMLElement>("#surface")!
	});
}

describe("ContextMenu", () =>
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

	it("opens on the parent context menu event without focusing a menu item", async () =>
	{
		const {container, surface} = renderOnSurface(
			<>
				<MenuItem text="Disabled" disabled/>
				<MenuItem text="Enabled"/>
			</>
		);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true, clientX: 40, clientY: 60})));
		await act(async () => {await new Promise(resolve => requestAnimationFrame(resolve))});

		const menu = container.querySelector<HTMLElement>(".Menu")!;
		expect(menu.classList.contains("context-menu")).toBe(true);
		expect(menu.classList.contains("visible")).toBe(true);
		expect(menuItem(container, "Enabled")?.contains(document.activeElement)).toBe(false);
		expect(document.activeElement).not.toBe(menuItem(container, "Enabled"));
	});

	it("moves focus to the first enabled item only after a keyboard navigation key", () =>
	{
		const {container, surface} = renderOnSurface(
			<>
				<MenuItem text="Disabled" disabled/>
				<MenuItem text="Enabled"/>
			</>
		);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true, clientX: 40, clientY: 60})));
		expect(document.activeElement).not.toBe(menuItem(container, "Enabled"));

		act(() => document.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(menuItem(container, "Enabled"));
	});

	it("closes on Escape and restores focus to the parent surface", async () =>
	{
		const {container, surface} = renderOnSurface(<MenuItem text="Action"/>);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true, clientX: 20, clientY: 30})));
		await act(async () => {await new Promise(resolve => requestAnimationFrame(resolve))});
		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(true);

		act(() => document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", code: "Escape", bubbles: true, cancelable: true})));

		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(false);
		expect(document.activeElement).toBe(surface);
	});

	it("closes when clicking outside and remains open for pointer events inside", () =>
	{
		const {container, surface} = renderOnSurface(<MenuItem text="Action"/>);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true, clientX: 20, clientY: 30})));
		act(() => container.querySelector<HTMLElement>(".MenuItem")?.dispatchEvent(new MouseEvent("pointerdown", {bubbles: true, cancelable: true})));
		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(true);

		act(() => document.body.dispatchEvent(new MouseEvent("pointerdown", {bubbles: true, cancelable: true})));
		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(false);
	});

	it("closes on scroll and document blur", () =>
	{
		const {container, surface} = renderOnSurface(<MenuItem text="Action"/>);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true})));
		act(() => document.dispatchEvent(new Event("scroll")));
		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(false);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true})));
		act(() => document.dispatchEvent(new Event("blur")));
		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(false);
	});

	it("supports arrow navigation and nested submenu visibility", async () =>
	{
		const {container, surface} = renderOnSurface(
			<>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
				<MenuItem text="Other"/>
			</>
		);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true})));
		await act(async () => {await new Promise(resolve => requestAnimationFrame(resolve))});
		const parent = menuItem(container, "Parent")!;

		act(() => document.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;
		const child = menuItem(container, "Child")!;

		expect(submenu.classList.contains("visible")).toBe(true);
		expect(parent.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(child);

		act(() => child.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true})));
		expect(submenu.classList.contains("visible")).toBe(false);
		expect(parent.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(parent);

		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(menuItem(container, "Other"));
	});

	it("closes open submenus when Escape closes the context menu", async () =>
	{
		const {container, surface} = renderOnSurface(
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
		);

		act(() => surface.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true})));
		await act(async () => {await new Promise(resolve => requestAnimationFrame(resolve))});
		const parent = menuItem(container, "Parent")!;
		act(() => document.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		act(() => document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", code: "Escape", bubbles: true, cancelable: true})));

		expect(submenu.classList.contains("visible")).toBe(false);
		expect(parent.getAttribute("aria-expanded")).toBe("false");
		expect(container.querySelector(".Menu")?.classList.contains("visible")).toBe(false);
	});
});
