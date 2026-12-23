import type { CheckboxProps as CheckboxPropsBase } from "@components/Checkbox/Checkbox";
import CheckboxRender from "@components/Checkbox/Checkbox";
import { useLabelContext } from "@components/Label/Label";
import { OrderedCollectionChild, useOrderedCollection } from "@misc/OrderedCollection";
import type { PropsWithChildren } from "react";

export type CheckboxProps = PropsWithChildren<Omit<CheckboxPropsBase, "labelContext" | "onLoaded" | "orderedCollectionName">>;

export default function Checkbox(props: CheckboxProps)
{
	const orderedCollection = useOrderedCollection();
	const labelContext = useLabelContext();

	if (orderedCollection)
		return (<OrderedCollectionChild name="Checkbox" content={{...props, labelContext}}/>);
	return (<CheckboxRender {...props} orderedCollectionName="Checkbox" labelContext={labelContext}/>);
}
