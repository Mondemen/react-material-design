import classNames from "classnames";
import type { ReactNode } from "react";

export interface SliderTrackProps
{
	position: string,
	orientation: "horizontal" | "vertical",
	className: string,
	children: ReactNode
}

export function SliderTrack(props: SliderTrackProps)
{
	return (
		<div style={{"--slider-track-size": props.position}} className={classNames("track", props.className, props.orientation)}>
			<div className="path">{props.children}</div>
		</div>
	);
}
