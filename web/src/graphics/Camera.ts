import type * as PIXI from "pixi.js";
import type {
	Position,
	Size,
} from "@/geometry";
import type { WaveState } from "@/waveState";

export interface Camera {
	stage: PIXI.Container;
	ui: PIXI.Container;
	ticker: PIXI.Ticker;
	canvas:
		| HTMLCanvasElement
		| undefined;
	init(
		size: Size,
	): Promise<void>;
	/** Removes automatic rendering from the ticker when this wave ends. */
	detach(): void;
	/** Releases the renderer once the last frame is no longer visible. */
	destroy(): void;
	zoom(
		scale: number,
	): void;
	setCenter(
		position: Position,
	): void;
	update(
		state: WaveState,
	): void;
}
