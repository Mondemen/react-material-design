import type { MenuProps } from "@components/Menu/Menu.render";
import MenuRender from "@components/Menu/Menu.render";
import { useFloating, type UseFloatingOptions } from "@hooks/useFloating";
import { flip } from "@hooks/useFloating/middleware/flip";
import type { Side } from "@hooks/useFloating/types";
import { createCursorVirtualElement } from "@hooks/useFloating/utils";
import { getScrollParents } from "@utils";
import classNames from "classnames";
import { useCallback, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { useConcatElementRef, useDocumentEventListener, useElementRef } from "react-dom-event-hooks";

export type ContextMenuProps = PropsWithChildren<MenuProps>;

export default function ContextMenuRender(props: ContextMenuProps)
{
	const options = useMemo<UseFloatingOptions>(() => ({placement: "bottom-right", middlewares: [flip({allowedPlacements: ["top-left", "top-right", "bottom-left", "bottom-right"]})]}), []);
	const {saveReference, saveFloating, setAutoUpdateEnabled, placement} = useFloating(options);
	const side = useMemo(() => placement.split("-")[0] as Side, [placement]);
	const [visible, setVisible] = useState(false);
	const triggerRef = useRef<HTMLElement | null>(null);
	const menuRef = useRef<HTMLDivElement | null>(null);
	const onContextMenu = useCallback((event: PointerEvent) =>
	{
		event.preventDefault();
		event.stopPropagation();
		if (!(event.currentTarget instanceof HTMLElement))
			return;
		const ownerDocument = event.currentTarget.ownerDocument;
		triggerRef.current = event.currentTarget;
		saveReference(createCursorVirtualElement(event, event.currentTarget));
		setVisible(true);
		setAutoUpdateEnabled(true);
		for (const contextMenu of ownerDocument.querySelectorAll<HTMLElement>(".Menu.context-menu"))
		{
			contextMenu.style.setProperty("visibility", "visible", "important");
			contextMenu.style.setProperty("opacity", "1", "important");
		}
		if (menuRef.current)
		{
			menuRef.current.style.setProperty("visibility", "visible", "important");
			menuRef.current.style.opacity = "1";
			menuRef.current.style.setProperty("opacity", "1", "important");
		}
		requestAnimationFrame(() =>
		{
			for (const contextMenu of ownerDocument.querySelectorAll<HTMLElement>(".Menu.context-menu"))
			{
				contextMenu.style.setProperty("visibility", "visible", "important");
				contextMenu.style.setProperty("opacity", "1", "important");
			}
			if (menuRef.current)
			{
				menuRef.current.style.setProperty("visibility", "visible", "important");
				menuRef.current.style.setProperty("opacity", "1", "important");
			}
		});
	}, [saveReference, setAutoUpdateEnabled]);
	const onClose = useCallback(() =>
	{
		menuRef.current?.querySelectorAll<HTMLElement>(".SubMenu.visible").forEach(subMenu =>
		{
			subMenu.classList.remove("visible");
			subMenu.style.removeProperty("visibility");
			subMenu.style.removeProperty("opacity");
			subMenu.parentElement?.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]')?.setAttribute("aria-expanded", "false");
		});
		setVisible(false);
		setAutoUpdateEnabled(false);
		if (menuRef.current)
		{
			menuRef.current.style.setProperty("visibility", "hidden", "important");
			menuRef.current.style.setProperty("opacity", "0", "important");
		}
	}, [setAutoUpdateEnabled]);
	const closeAndRestoreFocus = useCallback(() =>
	{
		onClose();
		triggerRef.current?.focus();
	}, [onClose]);
	const {saveRef: saveEventRef} = useElementRef(useCallback(ref =>
	{
		const scrollable = getScrollParents(ref);

		ref.parentElement?.addEventListener("contextmenu", onContextMenu);
		scrollable.forEach(element => element.addEventListener("scroll", onClose, true));
		return (() =>
		{
			scrollable.forEach(element => element.removeEventListener("scroll", onClose, true));
			ref.parentElement?.removeEventListener("contextmenu", onContextMenu);
		});
	}, [onClose, onContextMenu]));
	const saveMenuRef = useCallback((node: HTMLDivElement | null) =>
	{
		menuRef.current = node;
	}, []);
	const {saveRef} = useConcatElementRef(saveEventRef, saveFloating, saveMenuRef);

	useDocumentEventListener("keydown", event =>
	{
		if (event.code.toLowerCase().includes("escape"))
			closeAndRestoreFocus();
		else if (visible && !menuRef.current?.contains(document.activeElement))
		{
			if (["ArrowDown", "ArrowUp", "Home", "End", "Tab"].includes(event.key))
			{
				event.preventDefault();
				const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]') ?? [])
					.filter(item => item.closest(".Menu") === menuRef.current && !item.closest(".size-ref") && item.getAttribute("aria-disabled") !== "true");
				if (!items.length)
					return;
				items[event.key === "ArrowUp" || event.key === "End" ? items.length - 1 : 0]?.focus();
			}
		}
	})
	useDocumentEventListener("scroll", onClose)
	useDocumentEventListener("blur", onClose);
	useDocumentEventListener("pointerdown", useCallback(event =>
	{
		if (event.target instanceof Node && !menuRef.current?.contains(event.target))
			onClose()
	}, [onClose]));

	return (
		<MenuRender {...props} ref={saveRef} className={classNames("context-menu", side, {visible}, props.className)}>
			{props.children}
		</MenuRender>
	);
}