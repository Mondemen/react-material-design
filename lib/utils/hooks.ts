import { type DependencyList, useCallback, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";
import { isBrowser } from ".";

export function useControllableValue<V>(value: V | undefined, updater: ((value: V) => void) | undefined, defaultValue: V)
{
	const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
	const update = useCallback((newValue: V) =>
	{
		if (value === undefined)
			setUncontrolledValue(newValue);
		updater?.(newValue);
	}, [value, updater]);

	return ([value ?? uncontrolledValue, update] as const);
}

export function useAsyncMemo<T>(factory: () => Promise<T> | undefined | null, deps: DependencyList): T | undefined
export function useAsyncMemo<T>(factory: () => Promise<T> | undefined | null, deps: DependencyList, initial: T): T
export function useAsyncMemo<T>(factory: () => Promise<T> | undefined | null, deps: DependencyList, initial?: T)
{
	const [val, setVal] = useState<T | undefined>(initial);

	useEffect(() =>
	{
		const promise = factory();
		let cancel = false;

		if (promise === undefined || promise === null)
			return;
		promise.then((val) =>
		{
			if (!cancel)
				setVal(val);
		});
		return (() => {cancel = true});
	}, deps); // eslint-disable-line react-hooks/exhaustive-deps
  	return (val);
}

export function useViewTransitions(callback?: (viewTransition?: ViewTransition) => void)
{
	return (() =>
	{
		let viewTransition: ViewTransition;

		if (isBrowser() && "startViewTransition" in document)
			viewTransition = document.startViewTransition(() => callback ? flushSync(() => callback(viewTransition)) : null);
		else
			callback?.();
	});
}

export const useIsomorphicLayoutEffect = isBrowser() ? useLayoutEffect : useEffect;

export function useMount(effect: () => void)
{
	const onMount = useEffectEvent(effect);

	useIsomorphicLayoutEffect(() => {onMount()}, []);
}

export function useUnmount(effect: () => void)
{
	const onUnmount = useEffectEvent(effect);

	useIsomorphicLayoutEffect(() => {return (() => {onUnmount()})}, []);
}
