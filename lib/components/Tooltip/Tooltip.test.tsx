import {act, type ReactNode} from "react";
import {createRoot, type Root} from "react-dom/client";
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import Theme from "@components/Theme";
import Tooltip from "./Tooltip";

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

function enter(container: HTMLElement, triggerName = "trigger")
{
	const trigger = container.querySelector<HTMLElement>(`[data-trigger="${triggerName}"]`);

	if (!trigger)
		throw new Error(`Tooltip trigger "${triggerName}" was not rendered`);
	act(() => trigger.dispatchEvent(new MouseEvent("mouseenter")));
}

function leave(container: HTMLElement, triggerName = "trigger")
{
	const trigger = container.querySelector<HTMLElement>(`[data-trigger="${triggerName}"]`);

	if (!trigger)
		throw new Error(`Tooltip trigger "${triggerName}" was not rendered`);
	act(() => trigger.dispatchEvent(new MouseEvent("mouseleave")));
}

function tooltip(container: HTMLElement, text: string)
{
	const element = Array.from(container.querySelectorAll<HTMLElement>('[role="tooltip"]')).find(item => item.textContent?.includes(text));

	if (!element)
		throw new Error(`Tooltip "${text}" was not rendered`);
	return (element);
}

describe("Tooltip", () =>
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
		vi.stubGlobal("IntersectionObserver", class
		{
			observe = vi.fn();
			unobserve = vi.fn();
			disconnect = vi.fn();
		});
		vi.useFakeTimers();
	});

	afterEach(() =>
	{
		for (const root of roots.splice(0))
			act(() => root.unmount());
		document.body.replaceChildren();
		vi.clearAllTimers();
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("renders a hidden plain tooltip in the Theme portal with tooltip semantics", () =>
	{
		const container = render(
			<button data-trigger="trigger">
				Trigger
				<Tooltip variant="plain" text="Helpful hint"/>
			</button>
		);
		const element = tooltip(container, "Helpful hint");

		expect(container.querySelector(".portals .FloatingElement")?.contains(element)).toBe(true);
		expect(element.classList.contains("plain")).toBe(true);
		expect(element.classList.contains("open")).toBe(false);
		expect(element.textContent).toBe("Helpful hint");
	});

	it("renders rich tooltip subhead and supporting text", () =>
	{
		const container = render(
			<button data-trigger="trigger">
				Trigger
				<Tooltip variant="rich" subhead="Account" text="Manage your profile"/>
			</button>
		);
		const element = tooltip(container, "Manage your profile");

		expect(element.classList.contains("rich")).toBe(true);
		expect(element.querySelector(".subhead")?.textContent).toBe("Account");
		expect(element.querySelector(".supporting-text")?.textContent).toBe("Manage your profile");
	});

	it("renders rich supporting text when the optional subhead is omitted", () =>
	{
		const container = render(
			<button data-trigger="trigger">
				Trigger
				<Tooltip variant="rich" text="More details"/>
			</button>
		);
		const element = tooltip(container, "More details");

		expect(element.querySelector(".subhead")).toBeNull();
		expect(element.querySelector(".supporting-text")?.textContent).toBe("More details");
	});

	it.each(["plain", "rich"] as const)("opens the %s variant after the hover delay, but not before it", variant =>
	{
		const container = render(<button data-trigger="trigger"><Tooltip variant={variant} text="Delayed"/></button>);
		const element = tooltip(container, "Delayed");

		enter(container);
		act(() => vi.advanceTimersByTime(299));
		expect(element.classList.contains("open")).toBe(false);

		act(() => vi.advanceTimersByTime(1));
		expect(element.classList.contains("open")).toBe(true);
	});

	it("cancels the pending opening when the pointer leaves before the delay", () =>
	{
		const container = render(<button data-trigger="trigger"><Tooltip variant="plain" text="Cancelled"/></button>);
		const element = tooltip(container, "Cancelled");

		enter(container);
		act(() => vi.advanceTimersByTime(299));
		leave(container);
		act(() => vi.advanceTimersByTime(1));

		expect(element.classList.contains("open")).toBe(false);
	});

	it("keeps the tooltip open for the close delay after pointer leave", () =>
	{
		const container = render(<button data-trigger="trigger"><Tooltip variant="plain" text="Close delay"/></button>);
		const element = tooltip(container, "Close delay");

		enter(container);
		act(() => vi.advanceTimersByTime(300));
		leave(container);
		act(() => vi.advanceTimersByTime(1499));
		expect(element.classList.contains("open")).toBe(true);

		act(() => vi.advanceTimersByTime(1));
		expect(element.classList.contains("open")).toBe(false);
	});

	it("cancels the pending close when the pointer re-enters", () =>
	{
		const container = render(<button data-trigger="trigger"><Tooltip variant="plain" text="Re-enter"/></button>);
		const element = tooltip(container, "Re-enter");

		enter(container);
		act(() => vi.advanceTimersByTime(300));
		leave(container);
		act(() => vi.advanceTimersByTime(1000));
		enter(container);
		act(() => vi.advanceTimersByTime(1500));

		expect(element.classList.contains("open")).toBe(true);
	});

	it("moves a pending opening to the newest hovered trigger", () =>
	{
		const container = render(
			<>
				<button data-trigger="first"><Tooltip variant="plain" text="First"/></button>
				<button data-trigger="second"><Tooltip variant="plain" text="Second"/></button>
			</>
		);
		const first = tooltip(container, "First");
		const second = tooltip(container, "Second");

		enter(container, "first");
		act(() => vi.advanceTimersByTime(100));
		leave(container, "first");
		enter(container, "second");
		act(() => vi.advanceTimersByTime(299));

		expect(first.classList.contains("open")).toBe(false);
		expect(second.classList.contains("open")).toBe(false);

		act(() => vi.advanceTimersByTime(1));
		expect(second.classList.contains("open")).toBe(true);
	});

	it("switches immediately to a different tooltip when one is already open", () =>
	{
		const container = render(
			<>
				<button data-trigger="first"><Tooltip variant="plain" text="First"/></button>
				<button data-trigger="second"><Tooltip variant="plain" text="Second"/></button>
			</>
		);
		const first = tooltip(container, "First");
		const second = tooltip(container, "Second");

		enter(container, "first");
		act(() => vi.advanceTimersByTime(300));
		expect(first.classList.contains("open")).toBe(true);

		enter(container, "second");
		expect(first.classList.contains("open")).toBe(false);
		expect(second.classList.contains("open")).toBe(true);
	});

	it("keeps only the current tooltip open when moving directly between triggers", () =>
	{
		const container = render(
			<>
				<button data-trigger="first"><Tooltip variant="plain" text="First"/></button>
				<button data-trigger="second"><Tooltip variant="plain" text="Second"/></button>
			</>
		);
		const first = tooltip(container, "First");
		const second = tooltip(container, "Second");

		enter(container, "first");
		act(() => vi.advanceTimersByTime(300));
		leave(container, "first");
		enter(container, "second");

		expect(first.classList.contains("open")).toBe(false);
		expect(second.classList.contains("open")).toBe(true);
	});
});
