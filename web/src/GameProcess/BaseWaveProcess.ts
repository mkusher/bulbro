import type { Signal } from "@preact/signals";
import type { Logger } from "pino";
import {
	type GameEvent,
	type GameEventQueue,
	withEventMeta,
} from "@/game-events/GameEvents";
import { VoidGameEventQueue } from "@/game-events/VoidGameEventQueue";
import {
	audioEngine,
	bgmEnabled,
	setFullBgmVolume,
	setQuietBgmVolume,
} from "../audio";
import type { PlayerControl } from "../controls";
import { DurationTracker } from "../DurationTracker";
import {
	canvasSize,
	scale,
} from "../game-canvas";
import { InMemoryGameEventQueue } from "../game-events/InMemoryGameEventQueue";
import type { Camera } from "../graphics/Camera";
import { createGameCamera } from "../graphics/GameCamera";
import { StageWithUi } from "../graphics/StageWithUi";
import { deltaTime } from "../time";
import { waveState } from "../waveState";
import type {
	GameEventsProcessor,
	StatePrediction,
	TickProcessFactory,
	WaveProcess,
} from "./index";
import { AudioEventsProcessor } from "./processors/AudioEventsProcessor";
import { GameStatsProcessor } from "./processors/GameStatsProcessor";
import { WaveStateProcessor } from "./processors/WaveStateProcessor";

export class BaseWaveProcess
	implements
		WaveProcess
{
	#logger: Logger;
	#scene: StageWithUi;
	#tickIndex = 0;
	#stopped = false;
	#resolvers =
		Promise.withResolvers<
			| "win"
			| "fail"
		>();
	#debug: boolean;
	#playerControls: PlayerControl[];
	#camera: Camera;
	#eventQueue: GameEventQueue;
	#eventFilter: (
		event: GameEvent,
	) => boolean;
	#createTickProcess: TickProcessFactory;
	#durationTracker =
		new DurationTracker();
	#gameCanvasSignal: Signal<
		| HTMLCanvasElement
		| undefined
	>;
	#predictState?: StatePrediction;
	#processors: GameEventsProcessor[];

	constructor(
		baseLogger: Logger,
		playerControls: PlayerControl[],
		gameCanvasSignal: Signal<
			| HTMLCanvasElement
			| undefined
		>,
		debug: boolean,
		createTickProcess: TickProcessFactory,
		eventFilter:
			| ((
					event: GameEvent,
			  ) => boolean)
			| null = null,
		predictState?: StatePrediction,
	) {
		this.#predictState =
			predictState;
		this.#logger =
			baseLogger.child(
				{
					component:
						"WaveProcess",
				},
			);
		this.#debug =
			debug;
		this.#gameCanvasSignal =
			gameCanvasSignal;
		this.#camera =
			createGameCamera();
		this.#scene =
			new StageWithUi(
				this
					.#logger,
				this
					.#debug,
				this
					.#camera,
				scale.value,
			);
		this.#playerControls =
			playerControls;
		this.#eventQueue =
			eventFilter
				? new InMemoryGameEventQueue()
				: new VoidGameEventQueue();
		this.#eventFilter =
			eventFilter ??
			(() =>
				true);
		this.#createTickProcess =
			createTickProcess;
		this.#processors =
			[
				new WaveStateProcessor(
					waveState,
				),
				new AudioEventsProcessor(
					waveState,
				),
				new GameStatsProcessor(),
			];
	}

	get gameCanvas() {
		return this
			.#gameCanvasSignal
			.value;
	}

	get #ticker() {
		return this
			.#camera
			.ticker;
	}

	async init() {
		try {
			await this.#camera.init(
				canvasSize.value,
			);
			await this.#scene.init(
				waveState.value,
			);
		} catch (error) {
			this.releaseRenderer();
			throw error;
		}
		this.#gameCanvasSignal.value =
			this.#camera.canvas;
		return this;
	}

	async start() {
		// Set full volume for in-game
		setFullBgmVolume();

		// Start BGM if enabled
		if (
			bgmEnabled.value
		) {
			audioEngine.playBgm();
		}

		await Promise.all(
			this.#playerControls.map(
				(
					c,
				) =>
					c.start(),
			),
		);
		// The wave may have ended while the controls were starting.
		if (
			this
				.#stopped
		)
			return this
				.#resolvers
				.promise;
		this.#ticker.add(
			this
				.tick,
		);
		this.#ticker.start();
		this.#durationTracker.start();
		return this
			.#resolvers
			.promise;
	}

	now() {
		return this.#durationTracker.length();
	}

	releaseRenderer() {
		this.#ticker?.remove(
			this
				.tick,
		);
		if (
			this.#gameCanvasSignal.peek() ===
			this
				.#camera
				.canvas
		) {
			this.#gameCanvasSignal.value =
				undefined;
		}
		this.#camera.destroy();
	}

	async stop(
		type:
			| "win"
			| "fail",
	) {
		if (
			this
				.#stopped
		)
			return this
				.#resolvers
				.promise;
		this.#stopped = true;
		// Reduce BGM volume for menus (BGM continues playing)
		setQuietBgmVolume();

		this.#ticker?.stop();
		this.#ticker?.remove(
			this
				.tick,
		);

		this.#camera.detach();
		// A win keeps the final frame behind the summary until it is dismissed.
		if (
			type ===
			"fail"
		)
			this.releaseRenderer();

		this.#resolvers.resolve(
			type,
		);
		await Promise.all(
			this.#playerControls.map(
				(
					c,
				) =>
					c.stop(),
			),
		);
		return this
			.#resolvers
			.promise;
	}

	/**
	 * Stops the game ticks. A won wave first lets the materials left on the
	 * field fly into the bag, then the wave is stopped.
	 */
	async #finish(
		type:
			| "win"
			| "fail",
	) {
		this.#ticker.remove(
			this
				.tick,
		);
		if (
			type ===
			"win"
		) {
			try {
				await this.#scene.playBaggingAnimation(
					waveState.value,
					this
						.#ticker,
				);
			} catch (error) {
				this.#logger.error(
					{
						error,
					},
					"Bagging animation failed",
				);
			}
		}
		await this.stop(
			type,
		);
	}

	tick =
		() => {
			const i =
				this
					.#tickIndex++;
			const now =
				this.now();
			const delta =
				deltaTime(
					this
						.#ticker
						.deltaMS,
				);
			const state =
				waveState.value;
			if (
				!state
			) {
				this.#logger.warn(
					{
						i,
					},
					"No current state set",
				);
				return;
			}
			if (
				!state
					.round
					.isRunning
			) {
				this.#logger.info(
					{
						state,
						delta,
						now,
					},
					"Stop wave",
				);
				const waveEnded =
					withEventMeta(
						{
							type: "waveEnded",
						},
						delta,
						now,
					);
				if (
					this.#eventFilter(
						waveEnded,
					)
				)
					this.#eventQueue.addEvent(
						waveEnded,
					);
				this.#finish(
					state.players.some(
						(
							player,
						) =>
							player.healthPoints >
							0,
					)
						? "win"
						: "fail",
				);
				return;
			}
			if (
				i %
					500 ===
				0
			) {
				this.#logger.info(
					{
						state,
						i,
					},
					"Current state",
				);
			}
			// Create a new TickProcess for each tick and generate events
			const tickProcess =
				this.#createTickProcess(
					this
						.#logger,
					this
						.#playerControls,
				);
			const events =
				tickProcess
					.tick(
						state,
						delta,
						now,
					)
					.filter(
						this
							.#eventFilter,
					);

			// Add events to queue for network synchronization
			for (const event of events) {
				this.#eventQueue.addEvent(
					event,
				);
			}

			// Process events through all processors
			for (const processor of this
				.#processors) {
				processor.handleEvents(
					events,
				);
			}

			if (
				waveState.value
			) {
				this.#scene.update(
					delta,
					now,
					this.#predictState?.(
						waveState.value,
						delta,
						now,
					) ??
						waveState.value,
					events,
				);
			}
		};

	get eventQueue() {
		return this
			.#eventQueue;
	}
}
