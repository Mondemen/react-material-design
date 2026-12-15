import Icon, { convertIconDefinition } from "@components/Icon/Icon";
import MenuRender, { type MenuPropsBase } from "@components/Menu/Menu.render";
import type { MenuItemData } from "@components/Menu/MenuItem";
import Polymorphic from "@misc/Polymorphic";
import StateLayer from "@misc/StateLayer";
import Transitionable from "@misc/Transitionable";
import classNames from "classnames";
import { useCallback, useState, type KeyboardEvent } from "react";

export const MenuItemNativeProps =
[
	"text",
	"tooltip",
	"disabled",
	"icon",
	"supportingText",
	"selectable",
	"selected",
	"onSelected",
];

export default function MenuItemRender(props: {item: MenuItemData, menuProps: MenuPropsBase})
{
	const {item: {subMenuGroups, onSelected, ...item}, menuProps} = props;
	const [selectedInternal, setSelectedInternal] = useState((item.selectable ? item.selected : undefined) ?? false);
	const selected = item.selectable ? (item.selected ?? selectedInternal) : false;
	const iconDefinition = ((typeof item?.icon === "function") ? item?.icon?.(selected ?? false) : item?.icon) ?? (selected ? "check" : undefined);
	const iconComponent = convertIconDefinition(iconDefinition);
	const text = (typeof item?.text === "function") ? item?.text?.(selected ?? false) : item?.text;
	const supportingText = (typeof item?.supportingText === "function") ? item?.supportingText?.(selected ?? false) : item?.supportingText;
	const propsExtra: typeof item = {...item};
	// const flipOptions = useMemo<FlipOptions>(() => ({allowedPlacements: ["left-start", "left-end", "right-start", "right-end"]}), []);
	const onClick = useCallback(() =>
	{
		if (item.disabled || !item.selectable)
			return;
		if (item.selected === undefined)
			setSelectedInternal(!selected);
		onSelected?.(!selected);
	}, [item.disabled, item.selectable, item.selected, onSelected, selected]);

	propsExtra.className = classNames("MenuItem", {selectable: item.selectable, selected, disabled: item.disabled}, item.className);
	propsExtra["aria-label"] = text;
	propsExtra["aria-disabled"] = item.disabled || undefined;
	propsExtra["aria-checked"] = item.selectable ? selected : undefined;
	propsExtra["aria-haspopup"] = subMenuGroups.length ? "menu" : undefined;
	propsExtra["aria-expanded"] = subMenuGroups.length ? false : undefined;
	propsExtra.tabIndex = item.disabled ? -1 : 0;
	propsExtra.role = item.selectable ? "menuitemcheckbox" : "menuitem";
	propsExtra.onClick = item.onClick;
	return (
		<div
			className="item"
			onKeyDownCapture={(event: KeyboardEvent<HTMLDivElement>) =>
			{
				const directParentItem = event.currentTarget.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]');
				const subMenu = event.currentTarget.querySelector<HTMLElement>(":scope > .SubMenu");
				const itemOnKeyDown = item.onKeyDown as ((event: KeyboardEvent<HTMLElement>) => void) | undefined;
				let parentItem: HTMLElement | null;
				let firstItem: HTMLElement | null | undefined;

				if (event.key !== "ArrowRight" || item.disabled)
					return;
				if (event.target !== directParentItem)
					return;
				if (!subMenu)
					return;
				itemOnKeyDown?.(event);
				if (event.defaultPrevented)
					return;
				event.preventDefault();
				event.stopPropagation();
				subMenu.style.visibility = "visible";
				subMenu.style.opacity = "1";
				subMenu.classList.add("visible");
				parentItem = event.currentTarget.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]');
				parentItem?.setAttribute("aria-expanded", "true");
				firstItem = Array.from(subMenu.querySelectorAll<HTMLElement>(".item")).map(candidate =>
				({
					wrapper: candidate,
					item: candidate.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]')
				})).find(candidate => candidate.wrapper.closest(".Menu") === subMenu && !candidate.wrapper.closest(".size-ref") && candidate.item?.getAttribute("aria-disabled") !== "true")?.item;
				if (firstItem)
				{
					firstItem.setAttribute("tabindex", "0");
					subMenu.getBoundingClientRect();
					firstItem.focus();
					setTimeout(() =>
					{
						if (subMenu.classList.contains("visible") && document.activeElement !== firstItem)
							firstItem.focus();
					}, 50);
				}
			}}
			onBlur={event =>
			{
				const subMenu = event.currentTarget.querySelector<HTMLElement>(":scope > .SubMenu");

				if (!subMenu)
					return;
				if (event.relatedTarget instanceof Node && subMenu.contains(event.relatedTarget))
					return;
				subMenu.classList.remove("visible");
				subMenu.style.removeProperty("visibility");
				subMenu.style.removeProperty("opacity");
				event.currentTarget.querySelector<HTMLElement>(':scope > [role="menuitem"], :scope > [role="menuitemcheckbox"]')?.setAttribute("aria-expanded", "false");
			}}
			onClick={event =>
			{
				event.stopPropagation();
				onClick();
			}}
		>
			<Polymorphic
				key={item.id}
				name="MenuItem"
				as={item.as}
				base="button"
				props={propsExtra}
				excludePropsName={MenuItemNativeProps}
				disabled={item.disabled}
			>
				<StateLayer subLayer disabled={item.disabled}/>
				<Transitionable value={iconComponent} className="icon leading"/>
				<Transitionable value={text} className="text"/>
				<Transitionable value={supportingText} className="supporting-text"/>
				<div className="spacer"/>
				{!!subMenuGroups.length && <Transitionable value={<Icon name="arrow_right"/>} className="icon trailing"/>}
			</Polymorphic>
			{!!subMenuGroups.length &&
			(
				// <FloatingElement root={document.body} placement="right-start" flip={flipOptions} autoUpdate>
					<MenuRender menuProps={menuProps} groups={subMenuGroups}/>
				// </FloatingElement>
			)}
		</div>
	);
}
