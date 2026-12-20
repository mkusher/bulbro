import * as PIXI from "pixi.js";
import { OutlineFilter } from "pixi-filters/outline";
import { baseStats } from "@/game-formulas";
import type {
	Direction,
	Position,
} from "@/geometry";
import type { AnimatedSprite } from "@/graphics/AnimatedSprite";
import {
	type Animations,
	CharacterSprites,
	movingAnimationDelay,
} from "@/graphics/CharacterSprite";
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
import { LegsSprite } from "./LegsSprite.ts";
import { OverheadHealthBar } from "./OverheadHealthBar.ts";
import { WalkCycle } from "./WalkCycle";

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
		const walking =
			await this.#createWalkingAnimation();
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
					walking,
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
				async () =>
					(
						await this.#buildCharacter()
					)
						.character,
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

	async #createWalkingAnimation(): Promise<
		Animations<PIXI.Container>["walking"]
	> {
		const {
			character,
			torso,
			legsSprite,
			weaponsContainer,
		} =
			await this.#buildCharacter();
		const sprite =
			new PIXI.Container();
		sprite.addChild(
			character,
		);
		// Keep the upper edges of the lifted legs tucked behind the belly.
		torso.parent?.addChild(
			torso,
		);
		const cycle =
			new WalkCycle();
		const contacts =
			new PIXI.Container();
		contacts.scale.set(
			this
				.#characterScaling,
		);
		weaponsContainer.addChildAt(
			contacts,
			0,
		);
		legsSprite.addContacts(
			contacts,
		);
		const center =
			bodySize.width /
			2;
		torso.pivot.set(
			center,
			bodySize.height,
		);
		return {
			getSprite(
				delta,
				player,
				now,
			) {
				// Fade to two flat feet during the existing walk-to-idle grace period.
				const elapsed =
					Math.max(
						0,
						now -
							player.lastMovedAt,
					);
				const weight =
					Math.max(
						0,
						Math.min(
							1,
							(movingAnimationDelay -
								elapsed) /
								70,
						),
					);
				const pose =
					cycle.advance(
						delta,
						player
							.stats
							.speed /
							baseStats.speed,
						player.lastDirection ?? {
							x: 1,
							y: 0,
						},
						weight,
					);
				torso.position.set(
					center +
						pose.shift,
					bodySize.height -
						pose.rise,
				);
				torso.rotation =
					pose.rotation;
				torso.scale.set(
					pose.scaleX,
					pose.scaleY,
				);
				legsSprite.update(
					pose,
				);
				return sprite;
			},
		};
	}

	async #buildCharacter() {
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
		legsSprite.appendTo(
			scaling,
			bodySize,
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
		return {
			character,
			torso,
			legsSprite,
			weaponsContainer,
		};
	}
}
