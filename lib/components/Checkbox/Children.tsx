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
	const [values, setValues] = useState(() => props.children.reduce((values, props) => values.set(props.id, props.defaultChecked ?? props.checked ?? false), new Map<string, boolean | "indeterminate">()));
	const [cascadeChange, setCascadeChange] = useState<{checked: boolean, version: number} | null>(null);
	const setValue = useCallback((id: string, checked: boolean | "indeterminate") => setValues(values =>
	{
		if (values.get(id) === checked)
			return (values);
		const newValues = new Map(values);

		newValues.set(id, checked);
		return (newValues);
	}), []);

	useImperativeHandle(ref, () =>
	({
		setChecked: (checked) =>
		{
			setValues(values =>
			{
				const newValues = new Map(values);

				for (const child of props.children)
				{
					if (!child.disabled)
						newValues.set(child.id, checked);
				}
				return (newValues);
			});
			setCascadeChange(change => ({checked, version: ((change?.version ?? 0) + 1) % Number.MAX_SAFE_INTEGER}));
		}
	}), [props.children]);

	useIsomorphicLayoutEffect(() =>
	{
		const valueList = props.children.filter(child => !child.disabled).map(child => values.get(child.id) ?? child.defaultChecked ?? child.checked ?? false);

		if (!props.children.length)
			return;
		if (!valueList.length)
			return (props.onValueChange?.(false));
		if (valueList.every(value => value === true))
			props.onValueChange?.(true);
		else if (valueList.some(value => value !== false))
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
					checked={values.has(props.id) ? values.get(props.id) === true : undefined}
					cascadeChange={props.disabled ? null : cascadeChange}
					onStateChange={checked => setValue(props.id, checked)}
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