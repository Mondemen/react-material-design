import type { CheckboxProps } from "@components/Checkbox/Checkbox";
import CheckboxRender from "@components/Checkbox/Checkbox";
import type { OrderedCollectionChildData } from "@misc/OrderedCollection";
import { useIsomorphicLayoutEffect } from "@utils/hooks";
import { useCallback, useImperativeHandle, useState, type Ref } from "react";

export interface CheckboxChildrenProps
{
	ref?: Ref<{setChecked: (checked: boolean) => void}>,
	children: OrderedCollectionChildData<CheckboxProps>[],
	onValueChange?: (value: boolean | "indeterminate") => void
}

export default function CheckboxChildren(props: CheckboxChildrenProps)
{
	const {ref} = props;
	const [values, setValues] = useState(() => props.children.reduce((values, props) => values.set(props.id, props.defaultChecked ?? props.checked ?? false), new Map<string, boolean>()));
	const setValue = useCallback((id: string, checked: boolean) => setValues(values =>
	{
		const newValues = new Map(values);

		newValues.set(id, checked);
		return (newValues);
	}), []);

	useImperativeHandle(ref, () =>
	({
		setChecked: (checked) => setValues(values =>
		{
			const newValues = new Map(values);

			for (const [id] of newValues)
				newValues.set(id, checked);
			return (newValues);
		})
	}), []);

	useIsomorphicLayoutEffect(() =>
	{
		const valueList = [...values.values()];

		if (!props.children.length)
			return;
		if (valueList.every(value => value))
			props.onValueChange?.(true);
		else if (valueList.some(value => value))
			props.onValueChange?.("indeterminate");
		else
			props.onValueChange?.(false);
	}, [props.children, values]);

	if (!props.children.length)
		return (null);
	return (
		<div className="children">
			{props.children.map(props =>
			(
				<CheckboxRender
					key={props.id}
					{...props}
					onLoaded={checked => setValue(props.id, checked)}
					checked={values.get(props.id)}
					onValueChange={checked =>
					{
						props.onValueChange?.(checked);
						setValue(props.id, checked);
					}}
				/>
			))}
		</div>
	);
}