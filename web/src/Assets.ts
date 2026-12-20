import * as PIXI from "pixi.js";
import { audioEngine } from "@/audio/AudioEngine";

const assetDefinitions =
	{
		engineeringTools:
			{
				path: new URL(
					"./assets/engineering-tools.svg",
					import.meta
						.url,
				)
					.href,
			},
		extraWeapons:
			{
				path: new URL(
					"./assets/extra-weapons.svg",
					import.meta
						.url,
				)
					.href,
			},
		weapons:
			{
				path: new URL(
					"./assets/weapons.png",
					import.meta
						.url,
				)
					.href,
			},
		bulbroHeroes:
			{
				path: new URL(
					"./assets/bulbro-heroes.png",
					import.meta
						.url,
				)
					.href,
			},
		objects:
			{
				path: new URL(
					"./assets/objects.png",
					import.meta
						.url,
				)
					.href,
			},
		allEnemies:
			{
				path: new URL(
					"./assets/all-enemies.png",
					import.meta
						.url,
				)
					.href,
			},
		lightmap:
			{
				path: new URL(
					"./assets/lightmap.png",
					import.meta
						.url,
				)
					.href,
			},
	} as const;

export type AssetName =
	keyof typeof assetDefinitions;

type LoadOptions =
	{
		scaleMode?:
			| "nearest"
			| "linear";
	};

// Pixi subscribes each Texture to its source's resize event. Share the
// fixed atlas frames so a long-lived source doesn't retain one per sprite.
const texturesBySource =
	new WeakMap<
		PIXI.TextureSource,
		Map<
			string,
			PIXI.Texture
		>
	>();

export const Assets =
	{
		sharedTexture({
			source,
			frame,
		}: {
			source: PIXI.TextureSource;
			frame?: PIXI.Rectangle;
		}): PIXI.Texture {
			let frames =
				texturesBySource.get(
					source,
				);
			if (
				!frames
			) {
				frames =
					new Map();
				texturesBySource.set(
					source,
					frames,
				);
			}
			const key =
				frame
					? `${frame.x},${frame.y},${frame.width},${frame.height}`
					: "full";
			let texture =
				frames.get(
					key,
				);
			if (
				!texture ||
				texture.destroyed
			) {
				texture =
					new PIXI.Texture(
						{
							source,
							frame,
						},
					);
				frames.set(
					key,
					texture,
				);
			}
			return texture;
		},

		async preloadAll(): Promise<void> {
			const assets =
				Object.values(
					assetDefinitions,
				);

			await Promise.all(
				[
					// Preload image assets
					...assets.map(
						(
							asset,
						) =>
							PIXI.Assets.load(
								asset.path,
							),
					),
					// Preload audio assets
					audioEngine.init(),
				],
			);
		},

		async get(
			name: AssetName,
			options?: LoadOptions,
		): Promise<PIXI.TextureSource> {
			const asset =
				assetDefinitions[
					name
				];
			const path =
				asset.path;

			return PIXI.Assets.load(
				options?.scaleMode
					? {
							src: path,
							data: {
								scaleMode:
									options.scaleMode,
							},
						}
					: path,
			);
		},
	};
