import type { ButtonGroupProps } from "@components/Button/group/ButtonGroup";
import ButtonGroupRender from "@components/Button/group/ButtonGroup";
import { OrderedCollectionChild, useOrderedCollection } from "@misc/OrderedCollection";

export type {ButtonGroupProps, ConnectedButtonGroupProps, StandardButtonGroupProps} from "./ButtonGroup";

export default function ButtonGroup(props: ButtonGroupProps)
{
	const orderedCollection = useOrderedCollection();

	if (orderedCollection)
		return (<OrderedCollectionChild name="ButtonGroup" content={props}/>);
	return (<ButtonGroupRender {...props}/>);
}
