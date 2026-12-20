import type { Logger } from "pino";
import type { PlayerControl } from "../controls";
import type {
	GameEvent,
	GameEventQueue,
} from "../game-events/GameEvents";
import type { Difficulty } from "../game-formulas";
import type { Player } from "../player";
import type {
	DeltaTime,
	NowTime,
} from "../time";
import type { WaveState } from "../waveState";

export interface TickProcess {
	tick(
		state: WaveState,
		deltaTime: DeltaTime,
		now: NowTime,
	): GameEvent[];
}

export interface WaveProcess {
	readonly gameCanvas:
		| HTMLCanvasElement
		| undefined;
	init(): Promise<this>;
	start(): Promise<
		| "win"
		| "fail"
	>;
	now(): NowTime;
	releaseRenderer(): void;
	stop(
		type:
			| "win"
			| "fail",
	): Promise<
		| "win"
		| "fail"
	>;
	tick: () => void;
	readonly eventQueue: GameEventQueue;
}

export type WavePromises =
	{
		/** Immutable checkpoint captured before initialization or gameplay can advance. */
		initialState?: WaveState;
		waveInitPromise: Promise<WaveProcess>;
		wavePromise: Promise<
			| "win"
			| "fail"
			| undefined
		>;
	};

export type StatePrediction =
	(
		state: WaveState,
		delta: DeltaTime,
		now: NowTime,
	) => WaveState;
export type StatePredictionFactory =
	() => StatePrediction;

export interface GameProcess {
	setEventFilter(
		filter:
			| ((
					event: GameEvent,
			  ) => boolean)
			| null,
		createPrediction?: StatePredictionFactory,
	): void;
	start(
		players: Player[],
		playerControls: PlayerControl[],
		difficulty: Difficulty,
	): WavePromises;
	startWave(
		playerControls: PlayerControl[],
	): WavePromises;
	startNextWave(
		state: WaveState,
		playerControls?: PlayerControl[],
	): Promise<WavePromises>;
	readonly gameCanvas:
		| HTMLCanvasElement
		| undefined;
	readonly waveProcess:
		| WaveProcess
		| undefined;
}

export interface GameEventsProcessor {
	handleEvents(
		events: GameEvent[],
	): void;
}

export type TickProcessFactory =
	(
		logger: Logger,
		controls: PlayerControl[],
	) => TickProcess;
