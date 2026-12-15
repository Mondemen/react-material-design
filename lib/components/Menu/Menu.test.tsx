import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Theme from "@components/Theme";
import MenuRender from "./Menu.render";
import Menu, {MenuGroup, MenuItem} from "./index";

const roots: Root[] = [];
const rootsByContainer = new WeakMap<HTMLElement, Root>();
let resizeObserverCallbacks: ResizeObserverCallback[] = [];

function render(element: ReactNode)
{
	const container = document.createElement("div");
	const root = createRoot(container);

	document.body.append(container);
	roots.push(root);
	rootsByContainer.set(container, root);
	act(() => root.render(
		<Theme primaryColor="#6750A4" colorScheme="light" noDefaultStyle>
			{element}
		</Theme>
	));
	return (container);
}

function rerender(container: HTMLElement, element: ReactNode)
{
	const root = rootsByContainer.get(container);

	if (!root)
		throw new Error("Cannot rerender an unmounted container");
	act(() => root.render(
		<Theme primaryColor="#6750A4" colorScheme="light" noDefaultStyle>
			{element}
		</Theme>
	));
}

function menuItem(container: HTMLElement, label: string)
{
	return (Array.from(container.querySelectorAll<HTMLElement>(".MenuItem")).find(item => item.getAttribute("aria-label") === label));
}

describe("Menu", () =>
{
	beforeEach(() =>
	{
		resizeObserverCallbacks = [];
		vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
		vi.stubGlobal("ResizeObserver", class
		{
			constructor(callback: ResizeObserverCallback)
			{
				resizeObserverCallbacks.push(callback);
			}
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

	it("renders default and grouped children in menu order", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Open"/>
				<MenuItem text="Save"/>
				<MenuGroup label="Edit">
					<MenuItem text="Copy"/>
					<MenuItem text="Paste"/>
				</MenuGroup>
			</Menu>
		);

		expect(container.querySelector(".Menu")).not.toBeNull();
		expect(container.querySelector(".Menu")?.getAttribute("role")).toBe("menu");
		expect(container.querySelectorAll(".MenuItem").length).toBeGreaterThanOrEqual(4);
		expect(container.querySelector(".MenuGroup > .label")?.textContent).toBe("Edit");
		expect(menuItem(container, "Open")).not.toBeUndefined();
		expect(menuItem(container, "Save")).not.toBeUndefined();
		expect(menuItem(container, "Copy")).not.toBeUndefined();
		expect(menuItem(container, "Paste")).not.toBeUndefined();
		expect(container.querySelectorAll(".Divider").length).toBeGreaterThanOrEqual(1);
	});

	it("applies color, layout and density classes", () =>
	{
		const container = render(
			<Menu color="vibrant" layout="grouped" density={-2}>
				<MenuItem text="Item"/>
			</Menu>
		);
		const menu = container.querySelector<HTMLElement>(".Menu")!;

		expect(menu.classList.contains("vibrant-color")).toBe(true);
		expect(menu.classList.contains("grouped-layout")).toBe(true);
		expect(menu.classList.contains("density-2")).toBe(true);
	});

	it("forwards native attributes, id, className and style", () =>
	{
		const container = render(
			<Menu id="main-menu" className="custom-menu" style={{marginLeft: "4px"}} aria-label="Main menu">
				<MenuItem id="open-item" as="a" href="/open" text="Open" data-testid="open"/>
			</Menu>
		);
		const menu = container.querySelector<HTMLElement>(".Menu")!;
		const item = menuItem(container, "Open") as HTMLAnchorElement;

		expect(menu.id).toBe("");
		expect(menu.dataset.key).toBe("main-menu");
		expect(menu.classList.contains("custom-menu")).toBe(true);
		expect(menu.style.marginLeft).toBe("4px");
		expect(menu.getAttribute("aria-label")).toBe("Main menu");
		expect(item.tagName).toBe("A");
		expect(item.id).toBe("open-item");
		expect(item.getAttribute("href")).toBe("/open");
		expect(item.dataset.testid).toBe("open");
		expect(item.getAttribute("role")).toBe("menuitem");
	});

	it("supports uncontrolled selection and calls onSelected", async () =>
	{
		const onSelected = vi.fn();
		const onClick = vi.fn();
		const container = render(
			<Menu>
				<MenuItem text={selected => selected ? "Selected" : "Unselected"} selectable onSelected={onSelected} onClick={onClick}/>
			</Menu>
		);
		const item = menuItem(container, "Unselected")!;

		expect(item.classList.contains("selected")).toBe(false);
		act(() => item.click());
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});

		expect(onClick).toHaveBeenCalledOnce();
		expect(onSelected).toHaveBeenCalledOnce();
		expect(onSelected).toHaveBeenCalledWith(true);
		expect(menuItem(container, "Selected")?.classList.contains("selected")).toBe(true);
	});

	it("supports controlled selection and rerendering", () =>
	{
		const onSelected = vi.fn();
		const container = render(
			<Menu>
				<MenuItem text="Choice" selectable selected={false} onSelected={onSelected}/>
			</Menu>
		);
		const item = menuItem(container, "Choice")!;

		act(() => item.click());
		expect(onSelected).toHaveBeenCalledWith(true);
		expect(item.classList.contains("selected")).toBe(false);

		rerender(container,
			<Menu>
				<MenuItem text="Choice" selectable selected onSelected={onSelected}/>
			</Menu>
		);
		expect(menuItem(container, "Choice")?.classList.contains("selected")).toBe(true);
	});

	it("does not activate or call callbacks for disabled items", () =>
	{
		const onSelected = vi.fn();
		const onClick = vi.fn();
		const container = render(
			<Menu>
				<MenuItem text="Disabled" selectable disabled onSelected={onSelected} onClick={onClick}/>
			</Menu>
		);
		const item = menuItem(container, "Disabled")!;
		const wrapper = item.parentElement!;

		expect(item.classList.contains("disabled")).toBe(true);
		expect(item.getAttribute("aria-disabled")).toBe("true");
		expect(item.hasAttribute("disabled")).toBe(true);

		act(() =>
		{
			item.click();
			wrapper.click();
		});

		expect(item.classList.contains("selected")).toBe(false);
		expect(onSelected).not.toHaveBeenCalled();
		expect(onClick).not.toHaveBeenCalled();
	});

	it("resolves dynamic text, supporting text and icons from selection", async () =>
	{
		const container = render(
			<Menu>
				<MenuItem
					text={selected => selected ? "On" : "Off"}
					supportingText={selected => selected ? "Enabled" : "Disabled"}
					icon={selected => selected ? "check" : "close"}
					selectable
				/>
			</Menu>
		);

		expect(menuItem(container, "Off")?.textContent).toContain("Disabled");
		act(() => menuItem(container, "Off")?.click());
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});
		expect(menuItem(container, "On")?.textContent).toContain("Enabled");
		expect(menuItem(container, "On")?.querySelector(".leading.icon")).not.toBeNull();
	});

	it("renders nested submenus from bare items and menu groups", async () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="More">
					<MenuItem text="First"/>
					<MenuGroup label="Advanced">
						<MenuItem text="Second"/>
					</MenuGroup>
				</MenuItem>
			</Menu>
		);
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		expect(submenu).not.toBeNull();
		expect(submenu.getAttribute("role")).toBe("menu");
		expect(submenu.querySelector(".label")?.textContent).toBe("Advanced");
		expect(Array.from(submenu.querySelectorAll(".text > .value:not(.previous)")).some(text => text.textContent === "First")).toBe(true);
		expect(Array.from(submenu.querySelectorAll(".text > .value:not(.previous)")).some(text => text.textContent === "Second")).toBe(true);
		expect(container.querySelector(".icon.trailing")).not.toBeNull();
	});

	it("renders MenuGroup labels and items in grouped layout", () =>
	{
		const container = render(
			<Menu layout="grouped">
				<MenuGroup label="Actions">
					<MenuItem text="Run"/>
					<MenuItem text="Stop"/>
				</MenuGroup>
			</Menu>
		);

		expect(container.querySelector(".MenuGroup.grouped-layout")).toBeNull();
		expect(container.querySelector(".Menu > .MenuGroup")?.getAttribute("data-menu-group-id")).not.toBeNull();
		expect(container.querySelector(".Menu > .MenuGroup > .label")?.textContent).toBe("Actions");
		expect(menuItem(container, "Run")).not.toBeUndefined();
		expect(menuItem(container, "Stop")).not.toBeUndefined();
	});

	it("ignores MenuItem DOM props and forwards supplied id", () =>
	{
		const container = render(
			<Menu>
				<MenuItem id="menu-copy" text="Copy" name="copy" aria-describedby="copy-help"/>
			</Menu>
		);
		const item = menuItem(container, "Copy")!;

		expect(item.id).toBe("menu-copy");
		expect(item.getAttribute("name")).toBe("copy");
		expect(item.getAttribute("aria-describedby")).toBe("copy-help");
		expect(item.hasAttribute("text")).toBe(false);
		expect(item.hasAttribute("selected")).toBe(false);
	});

	it("updates items when children are rerendered", async () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Before"/>
			</Menu>
		);

		expect(menuItem(container, "Before")).not.toBeUndefined();

		rerender(container,
			<Menu>
				<MenuItem text="After"/>
				<MenuItem text="Extra"/>
			</Menu>
		);
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});

		expect(menuItem(container, "Before")).toBeUndefined();
		expect(menuItem(container, "After")).not.toBeUndefined();
		expect(menuItem(container, "Extra")).not.toBeUndefined();
	});

	it("renders an empty menu without groups or dividers", () =>
	{
		const container = render(<Menu />);

		expect(container.querySelector(".Menu")).not.toBeNull();
		expect(container.querySelectorAll(".MenuItem")).toHaveLength(0);
		expect(container.querySelectorAll(".Menu > .size-ref > .MenuGroup.container")).toHaveLength(1);
		expect(container.querySelectorAll(".MenuGroup[data-menu-group-id]")).toHaveLength(0);
		expect(container.querySelectorAll(".Divider")).toHaveLength(0);
	});

	it("renders only explicit groups and does not create a default group", () =>
	{
		const container = render(
			<Menu>
				<MenuGroup label="One"><MenuItem text="A"/></MenuGroup>
				<MenuGroup label="Two"><MenuItem text="B"/></MenuGroup>
			</Menu>
		);

		expect(container.querySelectorAll(".Menu > .MenuGroup.container > .label").length).toBeGreaterThanOrEqual(2);
		expect(container.querySelectorAll(".Divider").length).toBeGreaterThanOrEqual(1);
		expect(container.textContent).not.toContain("__default");
	});

	it("uses the item aria role and checked state for selectable items", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Selected" selectable selected/>
				<MenuItem text="Regular"/>
			</Menu>
		);

		const selected = menuItem(container, "Selected")!;
		const regular = menuItem(container, "Regular")!;

		expect(selected.getAttribute("role")).toBe("menuitemcheckbox");
		expect(selected.getAttribute("aria-checked")).toBe("true");
		expect(selected.tabIndex).toBe(0);
		expect(regular.getAttribute("role")).toBe("menuitem");
		expect(regular.hasAttribute("aria-checked")).toBe(false);
	});

	it("supports uncontrolled selection and toggles it twice", async () =>
	{
		const onSelected = vi.fn();
		const container = render(
			<Menu>
				<MenuItem text="Toggle" selectable onSelected={onSelected}/>
			</Menu>
		);
		const item = menuItem(container, "Toggle")!;

		act(() => item.click());
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});
		expect(menuItem(container, "Toggle")?.getAttribute("aria-checked")).toBe("true");

		act(() => menuItem(container, "Toggle")?.click());
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});
		expect(menuItem(container, "Toggle")?.getAttribute("aria-checked")).toBe("false");
		expect(onSelected.mock.calls.map(call => call[0])).toEqual([true, false]);
	});

	it("does not call onSelected for non-selectable items but forwards onClick", () =>
	{
		const onSelected = vi.fn();
		const onClick = vi.fn();
		const container = render(
			<Menu>
				<MenuItem text="Action" onSelected={onSelected} onClick={onClick}/>
			</Menu>
		);
		const item = menuItem(container, "Action")!;

		act(() => item.click());

		expect(onClick).toHaveBeenCalledOnce();
		expect(onSelected).not.toHaveBeenCalled();
		expect(item.classList.contains("selectable")).toBe(false);
	});

	it("toggles controlled false and true states on rerender", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Choice" selectable selected={false}/>
			</Menu>
		);
		let item = menuItem(container, "Choice")!;
		expect(item.getAttribute("aria-checked")).toBe("false");

		rerender(container,
			<Menu>
				<MenuItem text="Choice" selectable selected/>
			</Menu>
		);
		item = menuItem(container, "Choice")!;
		expect(item.getAttribute("aria-checked")).toBe("true");
		expect(item.classList.contains("selected")).toBe(true);

		rerender(container,
			<Menu>
				<MenuItem text="Choice" selectable selected={false}/>
			</Menu>
		);
		item = menuItem(container, "Choice")!;
		expect(item.getAttribute("aria-checked")).toBe("false");
		expect(item.classList.contains("selected")).toBe(false);
	});

	it("uses a supplied leading icon and supporting text", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Copy" supportingText="Copies selected text" icon="content_copy"/>
			</Menu>
		);
		const item = menuItem(container, "Copy")!;

		expect(item.textContent).toContain("Copies selected text");
		expect(item.querySelector(".leading.icon")).not.toBeNull();
	});

	it("forwards item style, className and data attributes", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Styled" className="custom-item" style={{marginTop: "3px"}} data-purpose="test"/>
			</Menu>
		);
		const item = menuItem(container, "Styled")!;

		expect(item.classList.contains("custom-item")).toBe(true);
		expect(item.style.marginTop).toBe("3px");
		expect(item.dataset.purpose).toBe("test");
	});

	it("sets submenu ARIA and trailing icon metadata", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;

		expect(parent.getAttribute("aria-haspopup")).toBe("menu");
		expect(parent.getAttribute("aria-expanded")).toBe("false");
		expect(parent.querySelector(".icon.trailing")).not.toBeNull();
	});

	it("does not propagate submenu selection to a selectable parent", () =>
	{
		const parentSelected = vi.fn();
		const container = render(
			<Menu>
				<MenuItem text="Parent" selectable onSelected={parentSelected}>
					<MenuItem text="Child" selectable/>
				</MenuItem>
			</Menu>
		);
		const child = menuItem(container, "Child")!;

		act(() => child.click());

		expect(parentSelected).not.toHaveBeenCalled();
		expect(menuItem(container, "Parent")?.classList.contains("selected")).toBe(false);
		expect(menuItem(container, "Child")?.classList.contains("selected")).toBe(true);
	});

	it("removes deleted menu items on rerender", async () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Keep"/>
				<MenuItem text="Remove"/>
			</Menu>
		);

		rerender(container,
			<Menu>
				<MenuItem text="Keep"/>
			</Menu>
		);
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});

		expect(menuItem(container, "Keep")).not.toBeUndefined();
		expect(menuItem(container, "Remove")).toBeUndefined();
	});

	it("removes deleted menu groups and their items", async () =>
	{
		const container = render(
			<Menu>
				<MenuGroup label="Old"><MenuItem text="Old item"/></MenuGroup>
			</Menu>
		);

		rerender(container, <Menu />);
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});

		expect(container.querySelector(".label")).toBeNull();
		expect(menuItem(container, "Old item")).toBeUndefined();
	});

	it("updates a MenuGroup label when rerendered", async () =>
	{
		const container = render(
			<Menu>
				<MenuGroup label="Before"><MenuItem text="Item"/></MenuGroup>
			</Menu>
		);

		rerender(container,
			<Menu>
				<MenuGroup label="After"><MenuItem text="Item"/></MenuGroup>
			</Menu>
		);
		await act(async () => {await new Promise(resolve => setTimeout(resolve, 20))});

		expect(container.querySelector(".label")?.textContent).toBe("After");
	});

	it("supports density values from 0 through -3", () =>
	{
		for (const density of [0, -1, -2, -3] as const)
		{
			const container = render(
				<Menu density={density}>
					<MenuItem text={`Density ${density}`}/>
				</Menu>
			);
			const menu = container.querySelector<HTMLElement>(".Menu")!;
			expect(menu.classList.contains(`density${density}`)).toBe(density === 0 ? false : true);
		}
	});

	it("uses ResizeObserver height with borderBoxSize and contentRect fallbacks", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Sized"/>
			</Menu>
		);
		const menu = container.querySelector<HTMLElement>(".Menu")!;
		act(() => resizeObserverCallbacks.forEach(callback => callback([
			{
				borderBoxSize: [{blockSize: 96}],
				contentRect: {height: 72}
			} as unknown as ResizeObserverEntry
		], {} as ResizeObserver)));

		expect(menu.style.getPropertyValue("--menu-height")).toBe("96px");

		act(() => resizeObserverCallbacks.forEach(callback => callback([
			{
				borderBoxSize: [],
				contentRect: {height: 64}
			} as unknown as ResizeObserverEntry
		], {} as ResizeObserver)));

		expect(menu.style.getPropertyValue("--menu-height")).toBe("64px");
	});

	it("ignores an empty ResizeObserver callback entry", () =>
	{
		const container = render(<Menu />);
		const menu = container.querySelector<HTMLElement>(".Menu")!;
		const callback = resizeObserverCallbacks.at(-1);

		act(() => callback?.([], {} as ResizeObserver));

		expect(menu.style.getPropertyValue("--menu-height")).toBe("0px");
	});

	it("renders externally supplied groups without the internal collection", () =>
	{
		const container = render(
			<MenuRender
				layout="grouped"
				groups={[
					{
						id: "external",
						orderedCollectionName: "MenuGroup",
						label: "External",
						items: [
							{
								id: "external-item",
								orderedCollectionName: "MenuItem",
								text: "External item",
								subMenuGroups: []
							}
						]
					}
				]}
			/>
		);

		expect(container.querySelector(".Menu > .MenuGroup")?.getAttribute("data-menu-group-id")).toBe("external");
		expect(menuItem(container, "External item")).not.toBeUndefined();
		expect(container.querySelector(".label")?.textContent).toBe("External");
	});

	it("renders a submenu with inherited menu properties", () =>
	{
		const container = render(
			<Menu color="vibrant" density={-1}>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
			</Menu>
		);
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		expect(submenu.classList.contains("vibrant-color")).toBe(true);
		expect(submenu.classList.contains("density-1")).toBe(true);
	});

	it("supports arrow, Home and End keyboard navigation within the root menu", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="One"/>
				<MenuItem text="Two" disabled/>
				<MenuItem text="Three"/>
			</Menu>
		);
		const menu = container.querySelector<HTMLElement>(".Menu")!;

		act(() => menu.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(menuItem(container, "One"));

		act(() => menu.dispatchEvent(new KeyboardEvent("keydown", {key: "End", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(menuItem(container, "Three"));

		act(() => menu.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(menuItem(container, "One"));

		act(() => menu.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowUp", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(menuItem(container, "Three"));
	});

	it("forwards consumer onKeyDown while preserving menu navigation", () =>
	{
		const onKeyDown = vi.fn();
		const container = render(
			<Menu onKeyDown={onKeyDown}>
				<MenuItem text="One"/>
				<MenuItem text="Two"/>
			</Menu>
		);
		const menu = container.querySelector<HTMLElement>(".Menu")!;

		act(() => menu.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));

		expect(onKeyDown).toHaveBeenCalledOnce();
		expect(document.activeElement).toBe(menuItem(container, "One"));
	});

	it("enters a submenu with ArrowRight and leaves it with ArrowLeft", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;
		const child = menuItem(container, "Child")!;

		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(document.activeElement).toBe(child);
		expect(submenu.classList.contains("visible")).toBe(true);
		expect(parent.getAttribute("aria-expanded")).toBe("true");

		act(() => child.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true})));

		expect(document.activeElement).toBe(parent);
		expect(submenu.classList.contains("SubMenu")).toBe(true);
		expect(submenu.classList.contains("visible")).toBe(false);
		expect(parent.getAttribute("aria-expanded")).toBe("false");
	});

	it("opens a submenu and focuses its first item on the same ArrowRight press", async () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Parent">
					<MenuItem text="Disabled child" disabled/>
					<MenuItem text="First enabled child"/>
					<MenuItem text="Second child"/>
				</MenuItem>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(submenu.classList.contains("visible")).toBe(true);
		expect(parent.getAttribute("aria-expanded")).toBe("true");
		expect(document.activeElement).toBe(menuItem(container, "First enabled child"));

		await act(async () => {await new Promise(resolve => requestAnimationFrame(resolve))});
		expect(document.activeElement).toBe(menuItem(container, "First enabled child"));
	});

	it("does not enter a submenu from an item without children", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Leaf"/>
			</Menu>
		);
		const leaf = menuItem(container, "Leaf")!;

		act(() => leaf.focus());
		act(() => leaf.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));

		expect(document.activeElement).toBe(leaf);
	});

	it("uses ArrowRight to enter nested submenus and ArrowLeft to return to each parent", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Level one">
					<MenuItem text="Level two">
						<MenuItem text="Level three"/>
					</MenuItem>
				</MenuItem>
			</Menu>
		);
		const levelOne = menuItem(container, "Level one")!;
		const levelTwo = menuItem(container, "Level two")!;
		const levelThree = menuItem(container, "Level three")!;

		act(() => levelOne.focus());
		act(() => levelOne.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(levelTwo);

		act(() => levelTwo.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(levelThree);

		act(() => levelThree.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(levelTwo);

		act(() => levelTwo.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(levelOne);
	});

	it("navigates vertically only within the active submenu", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Root one"/>
				<MenuItem text="Parent">
					<MenuItem text="Child one"/>
					<MenuItem text="Child two"/>
					<MenuItem text="Child three" disabled/>
				</MenuItem>
				<MenuItem text="Root three"/>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;
		const childOne = menuItem(container, "Child one")!;
		const childTwo = menuItem(container, "Child two")!;

		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(childOne);

		act(() => childOne.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(childTwo);

		act(() => childTwo.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(childOne);

		act(() => childOne.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowUp", bubbles: true, cancelable: true})));
		expect(document.activeElement).toBe(childTwo);
	});

	it("closes an open submenu when focus moves to another root item", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
				<MenuItem text="Other"/>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;
		const other = menuItem(container, "Other")!;
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		expect(submenu.classList.contains("visible")).toBe(true);

		act(() => other.focus());

		expect(submenu.classList.contains("visible")).toBe(false);
		expect(parent.getAttribute("aria-expanded")).toBe("false");
	});

	it("closes an open submenu after a pointer click outside the menu", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		expect(submenu.classList.contains("visible")).toBe(true);

		act(() => document.body.dispatchEvent(new PointerEvent("pointerdown", {bubbles: true, cancelable: true})));

		expect(submenu.classList.contains("visible")).toBe(false);
		expect(submenu.style.visibility).toBe("");
		expect(parent.getAttribute("aria-expanded")).toBe("false");
	});

	it("closes an open submenu when ArrowDown leaves the parent item", () =>
	{
		const container = render(
			<Menu>
				<MenuItem text="Parent">
					<MenuItem text="Child"/>
				</MenuItem>
				<MenuItem text="Other"/>
			</Menu>
		);
		const parent = menuItem(container, "Parent")!;
		const other = menuItem(container, "Other")!;
		const submenu = container.querySelector<HTMLElement>(".SubMenu")!;

		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true, cancelable: true})));
		act(() => parent.focus());
		act(() => parent.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowDown", bubbles: true, cancelable: true})));

		expect(document.activeElement).toBe(other);
		expect(submenu.classList.contains("visible")).toBe(false);
		expect(parent.getAttribute("aria-expanded")).toBe("false");
	});
});
