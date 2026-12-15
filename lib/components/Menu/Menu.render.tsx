import MenuContainer from "@components/Menu/MenuContainer";
import type { MenuGroupData } from "@components/Menu/MenuGroup";
import { MenuGroupsRender } from "@components/Menu/MenuGroup.render";
import { cleanOrderedCollectionProps, type OrderedCollectionChildData } from "@misc/OrderedCollection";
import classNames from "classnames";
import { useCallback, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PropsWithChildren, type Ref } from "react";
import { useConcatElementRef, useDocumentEventListener, useResizeObserver } from "react-dom-event-hooks";

import "./style.scss";

export interface MenuPropsBase
{
	color?: "standard" | "vibrant",
	layout?: "standard" | "grouped";
	density?: 0 | -1 | -2 | -3,
	className?: string
}

export interface MenuProps extends Omit<HTMLAttributes<HTMLDivElement>, "color">, MenuPropsBase
{
	ref?: Ref<HTMLDivElement>,
	menuProps?: MenuProps,
	groups?: OrderedCollectionChildData<MenuGroupData>[]
}

export default function MenuRender(props: PropsWithChildren<MenuProps>)
{
	const id = useId();
	const
	{
		ref,
		color = props.menuProps?.color ?? "standard",
		layout = props.menuProps?.layout ?? "standard",
		density = props.menuProps?.density ?? 0,
		groups: groupsExternal,
		menuProps: menuPropsExternal,
		style,
		onKeyDown: onKeyDownExternal,
		...baseProps
	} = props;
	const [groupsInternal, setGroups] = useState<OrderedCollectionChildData<MenuGroupData>[]>([]);
	const groups = groupsExternal ?? groupsInternal;
	const [height, setHeight] = useState(0);
	const menuRef = useRef<HTMLDivElement>(null);
	const {saveRef: saveMenuRef} = useConcatElementRef(ref, menuRef);
	const menuProps = useMemo<MenuPropsBase>(() => menuPropsExternal ?? ({color, layout, density}), [color, density, layout, menuPropsExternal]);
	const renderGroups = useMemo(() => <MenuGroupsRender groups={groups} menuProps={menuProps}/>, [groups, menuProps]);
	const render = useMemo(() => layout === "standard" ? <div className="MenuGroup container">{renderGroups}</div> : renderGroups, [layout, renderGroups]);
	const {saveRef} = useResizeObserver(([entry]) =>
	{
		if (!entry)
			return;
		setHeight(entry.borderBoxSize?.at(0)?.blockSize ?? entry.contentRect.height);
	});
	const handleKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>) =>
	{
		const menu = event.currentTarget;
		const activeItem = document.activeElement instanceof HTMLElement ? document.activeElement.closest<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]') : null;
		const item = activeItem?.closest(".item");
		let subMenu = item?.querySelector<HTMLElement>(":scope > .SubMenu");
		let parentItem: HTMLElement | null | undefined;
		let items: HTMLElement[];
		let currentIndex: number, nextIndex: number;

		onKeyDownExternal?.(event);
		if (event.defaultPrevented)
			return;
		if (event.key === "ArrowLeft" && menu.classList.contains("SubMenu"))
		{
			parentItem = menu.parentElement?.closest<HTMLElement>(".item")?.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]');
			if (parentItem)
			{
				event.preventDefault();
				event.stopPropagation();
				menu.classList.remove("visible");
				menu.style.removeProperty("visibility");
				menu.style.removeProperty("opacity");
				parentItem.setAttribute("aria-expanded", "false");
				parentItem.focus();
				return;
			}
		}
		else if (event.key === "ArrowLeft")
		{
			if (!menu.classList.contains("SubMenu"))
			{
				subMenu = activeItem?.closest(".item")?.querySelector<HTMLElement>(":scope > .SubMenu");
				subMenu?.classList.remove("visible");
				subMenu?.style.removeProperty("visibility");
				subMenu?.style.removeProperty("opacity");
				activeItem?.setAttribute("aria-expanded", "false");
			}
			return;
		}

		if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
			return;
		event.preventDefault();
		event.stopPropagation();
		if (!menu.classList.contains("SubMenu"))
		{
			menu.querySelectorAll<HTMLElement>(".SubMenu.visible").forEach(subMenu =>
			{
				subMenu.classList.remove("visible");
				subMenu.style.removeProperty("visibility");
				subMenu.style.removeProperty("opacity");
				subMenu.parentElement?.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]')?.setAttribute("aria-expanded", "false");
			});
		}
		items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"], [role="menuitemcheckbox"]'))
			.filter(item => item.closest(".Menu") === menu && !item.closest(".size-ref") && item.getAttribute("aria-disabled") !== "true");
		if (!items.length)
			return;
		currentIndex = items.indexOf(document.activeElement as HTMLElement);
		nextIndex = currentIndex;
		if (event.key === "ArrowDown")
			nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
		else if (event.key === "ArrowUp")
			nextIndex = currentIndex < 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length;
		else if (event.key === "Home")
			nextIndex = 0;
		else if (event.key === "End")
			nextIndex = items.length - 1;
		items[nextIndex]?.focus();
	}, [onKeyDownExternal]);

	useDocumentEventListener("pointerdown", event =>
	{
		const menu = menuRef.current;

		if (!menu || !(event.target instanceof Node) || menu.contains(event.target))
			return;
		menu.querySelectorAll<HTMLElement>(".SubMenu.visible").forEach(subMenu =>
		{
			subMenu.classList.remove("visible");
			subMenu.style.removeProperty("visibility");
			subMenu.style.removeProperty("opacity");
			subMenu.parentElement?.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]')?.setAttribute("aria-expanded", "false");
		});
	});

	return (
		<div {...useMemo(() => cleanOrderedCollectionProps(baseProps), [baseProps])} ref={saveMenuRef} role="menu" onKeyDown={handleKeyDown} className={classNames("Menu", {"SubMenu": !!menuPropsExternal, [`${layout}-layout`]: true, [`${color}-color`]: true, [`density${density}`]: density}, props.className)} data-key={props.id ?? id} style={{...style, "--menu-height": `${height}px`}}>
			{!!groups.length && render}
			<div ref={saveRef} className="size-ref" aria-hidden="true">{render}</div>
			{!groupsExternal && <MenuContainer setGroups={setGroups}>{props.children}</MenuContainer>}
		</div>
	);
}
