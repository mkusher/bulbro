import * as PIXI from "pixi.js";
import { OutlineFilter } from "pixi-filters/outline";
import type {
	Direction,
	Position,
} from "@/geometry";
import type { AnimatedSprite } from "@/graphics/AnimatedSprite";
import { CharacterSprites } from "@/graphics/CharacterSprite";
import { DebugSprite } from "@/graphics/DebugSprite";
import { GameSprite } from "@/graphics/GameSprite";
import { ShadowSprite } from "@/graphics/ShadowSprite";
import { SwingingAnimation } from "@/graphics/SwingingAnimation";
import type {
	DeltaTime,
	NowTime,
} from "@/time";
import {
	deltaTime,
	nowTime,
} from "@/time";
import { WeaponsSprite } from "@/weapon/sprites/WeaponsSprite.ts";
import type { BulbroState } from "../BulbroState";
import { BodySprite } from "./BodySprite.ts";
import {
	FaceSprite,
	type FaceType,
} from "./FaceSprite.ts";
import {
	type LegState,
	LegsSprite,
} from "./LegsSprite.ts";
import { OverheadHealthBar } from "./OverheadHealthBar.ts";
import {
	WalkingAnimation,
	type WalkingPose,
} from "./WalkingAnimation";

export {
	type FaceType,
	faces,
	faceTypes,
} from "./FaceSprite.ts";

const fullSize =
	{
		width: 190,
		height: 280,
	};

const bodySize =
	{
		width: 100,
		height: 130,
	};

/**
 * Manages a player sprite graphic.
 */
export class BulbaSprite extends GameSprite {
	#sprite!: PIXI.Container;
	#debugSprite?: DebugSprite;
	#characterScaling = 0.3;
	#weaponsSprite: WeaponsSprite;
	/**
	 * Holds the weapons outside of the character's swinging animation, so they
	 * only follow the bulbro's position and not its squashing.
	 */
	#weaponsLayer =
		new PIXI.Container();
	#movement?: WalkingAnimation<PIXI.Container>;
	#idle?: AnimatedSprite<PIXI.Container>;
	#whenHit?: AnimatedSprite<PIXI.Container>;
	#whenDangerouslyHit?: AnimatedSprite<PIXI.Container>;
	#characterSprites?: CharacterSprites<PIXI.Container>;
	#shadow: ShadowSprite;
	#faceType: FaceType;
	#overheadHealthBar: OverheadHealthBar;

	constructor(
		faceType: FaceType,
		debug?: boolean,
	) {
		super(
			{
				anchor:
					"bottom-center",
				direction:
					{
						type: "flip",
					},
			},
		);
		this.#faceType =
			faceType;
		this.#shadow =
			new ShadowSprite(
				{
					width:
						fullSize.width *
						this
							.#characterScaling,
					height:
						fullSize.height *
						this
							.#characterScaling,
				},
			);
		this.#weaponsSprite =
			new WeaponsSprite(
				Boolean(
					debug,
				),
			);
		this.#overheadHealthBar =
			new OverheadHealthBar(
				bodySize.width *
					this
						.#characterScaling,
				bodySize.height *
					this
						.#characterScaling +
					5,
			);
		if (
			debug
		) {
			this.#debugSprite =
				new DebugSprite(
					fullSize,
					{
						anchor:
							"bottom-center",
					},
				);
		}
	}

	async init(
		bulbro: BulbroState,
	) {
		this.#idle =
			this.#createSwingingAnimation(
				80,
				0.1,
			);
		this.#movement =
			this.#createWalkingAnimation();
		this.#whenHit =
			this.#createSwingingAnimation(
				50,
				0.25,
			);

		this.#whenDangerouslyHit =
			this.#createSwingingAnimation(
				60,
				0.3,
			);

		this.#characterSprites =
			new CharacterSprites(
				{
					walking:
						this
							.#movement,
					hurt: this
						.#whenHit,
					hurtALot:
						this
							.#whenDangerouslyHit,
					idle: this
						.#idle,
				},
			);

		this.#shadow.appendTo(
			this
				.container,
		);

		this.#sprite =
			await this.#idle.getSprite(
				deltaTime(
					0,
				),
			);
		this.addChild(
			this
				.#sprite,
		);
		if (
			this
				.#debugSprite
		) {
			this.#debugSprite.appendTo(
				this
					.container,
			);
		}
		this.update(
			bulbro,
			deltaTime(
				0,
			),
			nowTime(
				0,
			),
		);
	}

	/**
	 * Adds this sprite to a PIXI container.
	 */
	override appendTo(
		parent: PIXI.Container,
		layer: PIXI.RenderLayer,
	): void {
		super.appendTo(
			parent,
			layer,
		);
		this.#overheadHealthBar.appendTo(
			parent,
			layer,
		);
	}

	update(
		player: BulbroState,
		delta: DeltaTime,
		now: NowTime,
	) {
		// A dead Bulbro disappears from the field until the next wave
		this.container.visible =
			player.isAlive();
		this.container.alpha =
			player.isInvulnerable(
				now,
			) &&
			Math.floor(
				now /
					50,
			) %
				2 ===
				0
				? 0.5
				: 1;
		this.#updateSpritePosition(
			player.position,
			player.lastDirection,
		);

		if (
			this
				.#debugSprite
		) {
			const shape =
				player.toMovableObject();
			const rectangle =
				shape
					.shape
					.type ===
				"rectangle"
					? shape.shape
					: (() => {
							throw new Error(
								"Shape is not supported",
							);
						})();

			this.#debugSprite?.update(
				rectangle,
			);
		}
		this.#weaponsSprite.update(
			player,
			now,
		);

		this.#overheadHealthBar.update(
			player,
		);

		this.#movement?.update(
			player.position,
		);
		this.#characterSprites
			?.getSprite(
				player,
				delta,
				now,
			)
			.then(
				(
					sprite,
				) => {
					if (
						sprite
					) {
						this.#renderCharacterSprite(
							player,
							sprite,
						);
					}
				},
			);
	}

	#renderCharacterSprite =
		(
			player: BulbroState,
			sprite: PIXI.Container,
		) => {
			if (
				this
					.#sprite !==
				sprite
			) {
				if (
					this
						.#sprite
				) {
					sprite.x =
						this.#sprite.x;
					sprite.y =
						this.#sprite.y;
					this.#sprite?.removeFromParent();
				}
				this.#sprite =
					sprite;
				this.addChild(
					sprite,
				);
			}
			// Place weapons where the frame's weaponsContainer is, but outside of
			// the swinging character so they don't squash along with it.
			// Hierarchy: sprite (SwingingAnimation) -> character -> weaponsContainer
			const character =
				sprite
					.children[0] as PIXI.Container;
			const weaponsContainer =
				character
					.children[0] as PIXI.Container;
			this.#weaponsLayer.position.set(
				weaponsContainer.x,
				weaponsContainer.y,
			);
			// Keep weapons drawn on top of the character
			this.addChild(
				this
					.#weaponsLayer,
			);
			this.#weaponsSprite.appendTo(
				this
					.#weaponsLayer,
			);
			this.#updateSpritePosition(
				player.position,
				player.lastDirection,
			);
		};

	#updateSpritePosition(
		pos: Position,
		lastDirection?: Direction,
	): void {
		this.updatePosition(
			pos,
			lastDirection,
		);

		if (
			!this
				.#sprite
		) {
			return;
		}
	}

	/**
	 * Removes this sprite from its parent container.
	 */
	override remove(): void {
		this.#weaponsSprite.remove();
		this.#overheadHealthBar.remove();
		super.remove();
	}

	#createSwingingAnimation(
		frameSpeed: number,
		amplitude: number,
	) {
		const swinging =
			new SwingingAnimation(
				() =>
					this.#buildCharacter(),
				frameSpeed,
				amplitude,
				{
					x:
						-0.8,
					y: 1,
				},
			);
		return swinging.createAnimatedSprite();
	}

	#createWalkingAnimation() {
		return new WalkingAnimation<PIXI.Container>(
			async (
				pose,
			) => {
				const character =
					await this.#buildCharacter(
						"normal",
						pose,
					);

				const container =
					new PIXI.Container();
				container.addChild(
					character,
				);
				return container;
			},
		);
	}

	async #buildCharacter(
		legState: LegState = "normal",
		pose?: WalkingPose,
	) {
		const bodySprite =
			new BodySprite();
		const legsSprite =
			new LegsSprite();

		const faceSprite =
			new FaceSprite(
				this
					.#faceType,
			);
		await Promise.all(
			[
				bodySprite.init(),
				legsSprite.init(),
				faceSprite.init(),
			],
		);
		const bodySize =
			bodySprite.size;
		const character =
			new PIXI.Container();
		const weaponsContainer =
			new PIXI.Container();
		const scaling =
			new PIXI.Container();
		scaling.scale =
			this.#characterScaling;
		weaponsContainer.addChild(
			scaling,
		);
		character.addChild(
			weaponsContainer,
		);
		const torso =
			new PIXI.Container();
		scaling.addChild(
			torso,
		);
		bodySprite.appendTo(
			torso,
		);
		faceSprite.appendTo(
			torso,
			bodySize,
		);
		if (
			pose
		) {
			// Squash around the bottom of the body and shift weight over the planted leg.
			torso.pivot.set(
				bodySize.width /
					2,
				bodySize.height,
			);
			torso.position.set(
				bodySize.width /
					2 +
					6 *
						(pose.rightLift -
							pose.leftLift),
				bodySize.height,
			);
			torso.scale.set(
				1 +
					pose.compression *
						0.8,
				1 -
					pose.compression,
			);
		}
		legsSprite.appendTo(
			scaling,
			bodySize,
			legState,
			pose,
		);
		scaling.filters =
			[
				new OutlineFilter(
					3,
					0x000000,
					1.0,
				),
			];

		// Use fixed body dimensions for offset calculation, not dynamic container bounds.
		// Container bounds change when weapons rotate, causing unwanted character movement.
		const scaledBodyHeight =
			bodySize.height *
			this
				.#characterScaling;
		const scaledBodyWidth =
			bodySize.width *
			this
				.#characterScaling;
		weaponsContainer.y =
			-scaledBodyHeight -
			5;
		weaponsContainer.x =
			-scaledBodyWidth /
			2;
		return character;
	}
}
