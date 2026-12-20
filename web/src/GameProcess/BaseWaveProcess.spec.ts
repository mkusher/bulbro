import {
	afterEach,
	expect,
	it,
	mock,
	spyOn,
} from "bun:test";
import { signal } from "@preact/signals";
import type { Logger } from "pino";
import {
	Application,
	ResizePlugin,
	TextureSource,
	Ticker,
	TickerPlugin,
} from "pixi.js";
import { Assets } from "@/Assets";
import { audioEngine } from "@/audio";
import {
	currentGameCanvas,
	currentGameProcess,
	dismissWaveSummary,
	waveSummaryDismissed,
} from "@/currentGameProcess";
import { InMemoryGameEventQueue } from "@/game-events/InMemoryGameEventQueue";
import { VoidGameEventQueue } from "@/game-events/VoidGameEventQueue";
import { StageWithUi } from "@/graphics/StageWithUi";
import {
	deltaTime,
	nowTime,
} from "@/time";
import { waveState } from "@/waveState";
import { BaseGameProcess } from "./BaseGameProcess";
import { BaseWaveProcess } from "./BaseWaveProcess";

const logger =
	{
		child() {
			return this;
		},
	} as unknown as Logger;
const tickFactory =
	() => ({
		tick: () => [],
	});
const originalGetContext =
	HTMLCanvasElement
		.prototype
		.getContext;
afterEach(
	() => {
		HTMLCanvasElement.prototype.getContext =
			originalGetContext;
	},
);

function mockCanvas() {
	HTMLCanvasElement.prototype.getContext =
		(() => ({
			createImageData:
				(
					width: number,
					height: number,
				) => ({
					data: new Uint8ClampedArray(
						width *
							height *
							4,
					),
				}),
			putImageData() {},
		})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}

it("releases each wave renderer after the summary or immediately on failure and reuses atlas frames", async () => {
	mockCanvas();
	const originalGame =
		currentGameProcess.value;
	const originalState =
		waveState.value;
	const originalDismissed =
		waveSummaryDismissed.value;
	const originalCanvas =
		currentGameCanvas.value;
	const game =
		new BaseGameProcess(
			false,
		);
	currentGameProcess.value =
		game;
	const source =
		new TextureSource(
			{
				width: 2048,
				height: 2048,
			},
		);
	const assets =
		spyOn(
			Assets,
			"get",
		).mockResolvedValue(
			source,
		);
	const music =
		spyOn(
			audioEngine,
			"playBgm",
		).mockResolvedValue(
			undefined,
		);
	// Skip text measurement in Happy DOM but use the real field, camera and Pixi teardown.
	const update =
		spyOn(
			StageWithUi.prototype,
			"update",
		).mockImplementation(
			() => {},
		);
	const destroy =
		mock(
			() => {},
		);
	const init =
		spyOn(
			Application.prototype,
			"init",
		).mockImplementation(
			async function (
				this: Application,
			) {
				this.renderer =
					{
						canvas:
							document.createElement(
								"canvas",
							),
						destroy,
					} as unknown as Application["renderer"];
				ResizePlugin.init.call(
					this,
					{},
				);
				TickerPlugin.init.call(
					this,
					{
						sharedTicker: true,
						autoStart: false,
					},
				);
			},
		);
	const tickerListeners =
		Ticker
			.shared
			.count;
	try {
		for (const [
			i,
			result,
		] of (
			[
				"win",
				"win",
				"fail",
			] as const
		).entries()) {
			waveSummaryDismissed.value = false;
			const {
				waveInitPromise,
				wavePromise,
			} =
				i ===
				0
					? game.start(
							[],
							[],
							0,
						)
					: await game.startNextWave(
							waveState.value,
						);
			const wave =
				await waveInitPromise;
			// Stop the first wave during control startup and the others after the ticker starts.
			if (
				i >
				0
			) {
				await Promise.resolve();
				expect(
					Ticker
						.shared
						.count,
				).toBe(
					tickerListeners +
						2,
				);
			}
			const canvas =
				currentGameCanvas.value;
			expect(
				canvas,
			).toBeDefined();
			await wave.stop(
				result,
			);
			expect(
				await wavePromise,
			).toBe(
				result,
			);
			if (
				result ===
				"win"
			) {
				expect(
					currentGameCanvas.value,
				).toBe(
					canvas,
				);
				expect(
					destroy,
				).toHaveBeenCalledTimes(
					i,
				);
				dismissWaveSummary();
			}
			expect(
				currentGameCanvas.value,
			).toBeUndefined();
			expect(
				destroy,
			).toHaveBeenCalledTimes(
				i +
					1,
			);
			expect(
				Ticker
					.shared
					.count,
			).toBe(
				tickerListeners,
			);
			// One lightmap and two background frames across hundreds of objects.
			expect(
				source.listenerCount(
					"resize",
				),
			).toBe(
				3,
			);
			expect(
				source.destroyed,
			).toBe(
				false,
			);
		}
	} finally {
		game.waveProcess?.releaseRenderer();
		init.mockRestore();
		update.mockRestore();
		assets.mockRestore();
		music.mockRestore();
		source.destroy();
		currentGameProcess.value =
			originalGame;
		currentGameCanvas.value =
			originalCanvas;
		waveState.value =
			originalState;
		waveSummaryDismissed.value =
			originalDismissed;
	}
});

it("captures network wave events immediately while local waves discard them", () => {
	mockCanvas();
	const network =
		new BaseWaveProcess(
			logger,
			[],
			signal(
				undefined,
			),
			false,
			tickFactory,
			() =>
				true,
		);
	const local =
		new BaseWaveProcess(
			logger,
			[],
			signal(
				undefined,
			),
			false,
			tickFactory,
		);
	expect(
		network.eventQueue,
	).toBeInstanceOf(
		InMemoryGameEventQueue,
	);
	expect(
		local.eventQueue,
	).toBeInstanceOf(
		VoidGameEventQueue,
	);
	const movement =
		{
			type: "bulbroMoved" as const,
			bulbroId:
				"guest",
			from: {
				x: 1,
				y: 1,
			},
			to: {
				x: 2,
				y: 1,
			},
			direction:
				{
					x: 1,
					y: 0,
				},
			deltaTime:
				deltaTime(
					16,
				),
			occurredAt:
				nowTime(
					100,
				),
		};
	network.eventQueue.addEvent(
		movement,
	);
	expect(
		network.eventQueue.flush(),
	).toEqual(
		[
			movement,
		],
	);
	expect(
		network.eventQueue.flush(),
	).toEqual(
		[],
	);
});
