import type { Logger } from "pino";
import type { PlayerControl } from "../controls";
import { currentGameCanvas } from "../currentGameProcess";
import { classicMapSize } from "../game-canvas";
import {
	type GameEvent,
	withEventMeta,
} from "../game-events/GameEvents";
import type { Difficulty } from "../game-formulas";
import { logger as defaultLogger } from "../logger";
import type { Player } from "../player";
import {
	deltaTime,
	nowTime,
} from "../time";
import {
	createInitialState,
	nextWave,
	type WaveState,
	waveState,
} from "../waveState";
import { BaseWaveProcess } from "./BaseWaveProcess";
import { FullGameTickProcess } from "./FullGameTickProcess";
import type {
	GameProcess,
	StatePredictionFactory,
	TickProcessFactory,
	WaveProcess,
	WavePromises,
} from "./index";

/**
 * Orchestrates game initialization, input, rendering, and round timing.
 */
export class BaseGameProcess
	implements
		GameProcess
{
	#logger: Logger;
	#waveProcess?: WaveProcess;
	#debug: boolean;
	#playerControls: PlayerControl[] =
		[];
	#eventFilter:
		| ((
				event: GameEvent,
		  ) => boolean)
		| null =
		null;

	#createPrediction?: StatePredictionFactory;

	setEventFilter(
		filter:
			| ((
					event: GameEvent,
			  ) => boolean)
			| null,
		createPrediction?: StatePredictionFactory,
	) {
		this.#createPrediction =
			createPrediction;
		this.#eventFilter =
			filter;
	}

	constructor(
		debug: boolean,
	) {
		this.#debug =
			debug;
		this.#logger =
			defaultLogger.child(
				{
					component:
						"GameProcess",
					debug,
				},
			);
	}

	/**
	 * Initializes Pixi, creates player, starts input & ticker, and begins the round.
	 * Resolves when the round ends.
	 */
	start(
		players: Player[],
		playerControls: PlayerControl[],
		difficulty: Difficulty,
	) {
		this.#logger.info(
			{
				difficulty,
				players,
			},
			"starting the game",
		);

		// Initial game state
		waveState.value =
			createInitialState(
				players,
				classicMapSize,
				difficulty,
				1,
			);

		return this.startWave(
			playerControls,
		);
	}

	startWave(
		playerControls: PlayerControl[],
	): WavePromises {
		this.#playerControls =
			playerControls;
		return this.#startWaveProcess();
	}

	async startNextWave(
		state: WaveState,
		playerControls?: PlayerControl[],
	) {
		if (
			playerControls
		)
			this.#playerControls =
				playerControls;
		if (
			!waveState.value
		) {
			this.#logger.error(
				"no state set to start next wave",
			);
			throw new Error(
				"No state set for the game",
			);
		}
		const tickEvent =
			withEventMeta(
				{
					type: "tick",
				},
				deltaTime(
					0,
				),
				nowTime(
					0,
				),
			);
		waveState.value =
			nextWave(
				state,
				tickEvent as Extract<
					GameEvent,
					{
						type: "tick";
					}
				>,
			);
		this.#logger.info(
			{
				state:
					waveState.value,
			},
			"starting the next wave",
		);
		return this.#startWaveProcess();
	}

	#createTickProcess: TickProcessFactory =
		(
			logger,
			controls,
		) =>
			new FullGameTickProcess(
				logger,
				controls,
			);

	#createWaveProcess() {
		return new BaseWaveProcess(
			this
				.#logger,
			this
				.#playerControls,
			currentGameCanvas,
			this
				.#debug,
			this
				.#createTickProcess,
			this
				.#eventFilter,
			this.#createPrediction?.(),
		);
	}

	#startWaveProcess() {
		const initialState =
			waveState.value;
		// A replacement wave can start without going through the summary.
		this.#waveProcess?.releaseRenderer();
		this.#waveProcess =
			this.#createWaveProcess();
		const waveInitPromise =
			this.#waveProcess.init();
		const wavePromise =
			waveInitPromise.then(
				() =>
					this.#waveProcess?.start(),
			);
		return {
			initialState,
			waveInitPromise,
			wavePromise,
		};
	}

	get waveProcess() {
		return this
			.#waveProcess;
	}

	get gameCanvas() {
		return this
			.#waveProcess
			?.gameCanvas;
	}
}
