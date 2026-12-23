import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import type * as UtilsTypes from "@utils";
import Button from "@components/Button/default";
import {DialogActions} from "@components/Dialog";
import Theme from "@components/Theme";
import Content from "../../layouts/Content";
import Dialog from "./Dialog";
import {waitAnimationNameEndEvent} from "@utils";

vi.mock("@utils", async importOriginal =>
{
	const actual = await importOriginal<typeof UtilsTypes>();

	return ({...actual, waitAnimationNameEndEvent: vi.fn().mockResolvedValue(undefined)});
});

const roots: Root[] = [];
const rootsByContainer = new WeakMap<HTMLElement, Root>();
const dialogPrototype = HTMLDialogElement.prototype;
const originalShowModal = Object.getOwnPropertyDescriptor(dialogPrototype, "showModal");
const originalClose = Object.getOwnPropertyDescriptor(dialogPrototype, "close");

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

function nativeDialog(container: HTMLElement)
{
	const dialog = document.querySelector<HTMLDialogElement>(".dialogs-container .Dialog");

	if (!dialog || !container.contains(dialog.parentElement))
		throw new Error("Dialog was not rendered in the Theme portal");
	return (dialog);
}

function mockDialogMethods()
{
	Object.defineProperty(dialogPrototype, "showModal",
	{
		configurable: true,
		value: vi.fn(function(this: HTMLDialogElement)
		{
			this.setAttribute("open", "");
		})
	});
	Object.defineProperty(dialogPrototype, "close",
	{
		configurable: true,
		value: vi.fn(function(this: HTMLDialogElement)
		{
			this.removeAttribute("open");
			this.dispatchEvent(new Event("close"));
		})
	});
}

function restoreDialogMethods()
{
	if (originalShowModal)
		Object.defineProperty(dialogPrototype, "showModal", originalShowModal);
	else
		delete (dialogPrototype as Partial<HTMLDialogElement>).showModal;
	if (originalClose)
		Object.defineProperty(dialogPrototype, "close", originalClose);
	else
		delete (dialogPrototype as Partial<HTMLDialogElement>).close;
}

describe("Dialog", () =>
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
		mockDialogMethods();
	});

	afterEach(() =>
	{
		for (const root of roots.splice(0))
			act(() => root.unmount());
		document.body.replaceChildren();
		document.documentElement.style.removeProperty("overflow");
		vi.mocked(waitAnimationNameEndEvent).mockClear();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
		restoreDialogMethods();
	});

	it("renders a basic dialog in the Theme portal with alert-dialog semantics", () =>
	{
		const container = render(
			<Dialog supportingText="Discard your changes?" headline="Unsaved changes"/>
		);
		const dialog = nativeDialog(container);

		expect(dialog.getAttribute("role")).toBe("alertdialog");
		expect(dialog.getAttribute("aria-label")).toBe("Unsaved changes");
		expect(dialog.querySelector(".description > .headline")?.textContent).toBe("Unsaved changes");
		expect(dialog.querySelector(".supporting-text")?.textContent).toBe("Discard your changes?");
		expect(container.querySelector(".dialogs-container")?.contains(dialog)).toBe(true);
	});

	it("renders the supporting text without an optional headline", () =>
	{
		const container = render(<Dialog supportingText="A short message"/>);
		const dialog = nativeDialog(container);

		expect(dialog.hasAttribute("aria-label")).toBe(false);
		expect(dialog.querySelector(".headline")).toBeNull();
		expect(dialog.querySelector(".supporting-text")?.textContent).toBe("A short message");
		expect(dialog.querySelector(".modal")?.classList.contains("headline")).toBe(false);
	});

	it.each([
		["xs", "extra-small"],
		["s", "small"],
		["m", "medium"],
		["l", "large"],
		["xl", "extra-large"]
	] as const)("maps size %s to the %s modal class", (size, className) =>
	{
		const container = render(<Dialog supportingText="Message" size={size}/>);

		expect(nativeDialog(container).querySelector(".modal")?.classList.contains(className)).toBe(true);
	});

	it("omits a size class when size is disabled", () =>
	{
		const container = render(<Dialog supportingText="Message" size={false}/>);
		const modal = nativeDialog(container).querySelector(".modal")!;

		expect(["extra-small", "small", "medium", "large", "extra-large"].some(name => modal.classList.contains(name))).toBe(false);
	});

	it("renders a supplied icon and applies the icon layout class", () =>
	{
		const container = render(<Dialog supportingText="Message" icon="info"/>);
		const dialog = nativeDialog(container);

		expect(dialog.querySelector(".modal")?.classList.contains("icon")).toBe(true);
		expect(dialog.querySelector(".description .Icon")?.textContent).toBe("info");
	});

	it("renders Content children, class, style, and data attributes between dividers", () =>
	{
		const container = render(
			<Dialog supportingText="Message">
				<Content className="custom-content" style={{color: "red"}} data-section="details">
					<span>Additional details</span>
				</Content>
			</Dialog>
		);
		const dialog = nativeDialog(container);
		const content = dialog.querySelector<HTMLElement>(".content")!;

		expect(content.classList.contains("custom-content")).toBe(true);
		expect(content.style.color).toBe("red");
		expect(content.dataset.section).toBe("details");
		expect(content.textContent).toBe("Additional details");
		expect(dialog.querySelectorAll(".Divider")).toHaveLength(2);
	});

	it("renders actions in their declared order using the dialog button defaults", () =>
	{
		const container = render(
			<Dialog supportingText="Message">
				<DialogActions>
					<Button label="Cancel"/>
					<Button label="Confirm"/>
				</DialogActions>
			</Dialog>
		);
		const buttons = Array.from(nativeDialog(container).querySelectorAll<HTMLButtonElement>(".actions .Button"));

		expect(buttons.map(button => button.getAttribute("aria-label"))).toEqual(["Cancel", "Confirm"]);
		expect(buttons.every(button => button.classList.contains("text"))).toBe(true);
	});

	it("opens when the controlled open prop becomes true and closes when it becomes false", async () =>
	{
		const onClose = vi.fn();
		const container = render(<Dialog supportingText="Message" open onClose={onClose}/>);
		const dialog = nativeDialog(container);

		expect(dialog.hasAttribute("open")).toBe(true);
		expect(dialog.classList.contains("open")).toBe(true);
		expect(dialog.classList.contains("close")).toBe(false);
		expect(document.documentElement.style.overflow).toBe("hidden");

		rerender(container, <Dialog supportingText="Message" open={false} onClose={onClose}/>);
		await act(async () => {});

		expect(dialog.hasAttribute("open")).toBe(false);
		expect(dialog.classList.contains("close")).toBe(false);
		expect(document.documentElement.style.overflow).toBe("");
		expect(waitAnimationNameEndEvent).toHaveBeenCalled();
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("calls onClose for Escape without allowing the native dialog to close itself", () =>
	{
		const onClose = vi.fn();
		const container = render(<Dialog supportingText="Message" open onClose={onClose}/>);
		const dialog = nativeDialog(container);
		const parentListener = vi.fn();
		container.addEventListener("keydown", parentListener);
		const event = new KeyboardEvent("keydown", {code: "Escape", bubbles: true, cancelable: true});

		act(() => dialog.dispatchEvent(event));

		expect(onClose).toHaveBeenCalledTimes(1);
		expect(event.defaultPrevented).toBe(true);
		expect(parentListener).not.toHaveBeenCalled();
		expect(dialog.hasAttribute("open")).toBe(true);
	});

	it("calls onClose when the native close event fires and stops its propagation", () =>
	{
		const onClose = vi.fn();
		const container = render(<Dialog supportingText="Message" onClose={onClose}/>);
		const dialog = nativeDialog(container);
		const parentListener = vi.fn();
		container.addEventListener("close", parentListener);

		act(() => dialog.dispatchEvent(new Event("close", {bubbles: true})));

		expect(onClose).toHaveBeenCalledTimes(1);
		expect(parentListener).not.toHaveBeenCalled();
	});

	it("renders a fullscreen dialog with dialog semantics and its header controls", () =>
	{
		const container = render(
			<Dialog fullscreen headline="Preferences" buttonLabel="Save">
				<Content>Settings</Content>
			</Dialog>
		);
		const dialog = nativeDialog(container);
		const modal = dialog.querySelector(".modal")!;
		const header = dialog.querySelector(".header")!;

		expect(dialog.getAttribute("role")).toBe("dialog");
		expect(dialog.getAttribute("aria-label")).toBe("Preferences");
		expect(modal.classList.contains("fullscreen")).toBe(true);
		expect(header.querySelector(".headline")?.textContent).toBe("Preferences");
		expect(header.querySelector(".IconButton")).not.toBeNull();
		expect(header.querySelector(".Button")?.getAttribute("aria-label")).toBe("Save");
		expect(dialog.querySelector(".content")?.textContent).toBe("Settings");
		expect(dialog.querySelector(".actions")).toBeNull();
		expect(dialog.querySelectorAll(".Divider")).toHaveLength(0);
	});

	it("calls the fullscreen close and header action callbacks", () =>
	{
		const onClose = vi.fn();
		const onButtonClick = vi.fn();
		const container = render(<Dialog fullscreen buttonLabel="Apply" onClose={onClose} onButtonClick={onButtonClick}/>);
		const dialog = nativeDialog(container);
		const header = dialog.querySelector(".header")!;
		const closeButton = header.querySelector<HTMLButtonElement>(".IconButton[role='button']")!;
		const actionButton = header.querySelector<HTMLButtonElement>(".Button")!;

		act(() => closeButton.click());
		act(() => actionButton.click());

		expect(onClose).toHaveBeenCalledTimes(1);
		expect(onButtonClick).toHaveBeenCalledTimes(1);
	});

	it("adds and removes the on-scroll class on the dialog content", () =>
	{
		const container = render(
			<Dialog fullscreen buttonLabel="Done">
				<Content>Scrollable content</Content>
			</Dialog>
		);
		const content = nativeDialog(container).querySelector<HTMLElement>(".content")!;

		Object.defineProperty(content, "scrollTop", {configurable: true, value: 12});
		expect(content instanceof HTMLDivElement).toBe(true);
		expect(content.scrollTop).toBe(12);
		act(() => content.dispatchEvent(new UIEvent("scroll", {bubbles: true})));
		expect(content.classList.contains("on-scroll")).toBe(true);

		Object.defineProperty(content, "scrollTop", {configurable: true, value: 0});
		act(() => content.dispatchEvent(new UIEvent("scroll", {bubbles: true})));
		expect(content.classList.contains("on-scroll")).toBe(false);
	});
});
