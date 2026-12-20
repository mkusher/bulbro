import * as PIXI from "pixi.js";
import { OutlineFilter } from "pixi-filters/outline";
import { Assets } from "@/Assets";
import {
	type Direction,
	isEqual,
	type Point,
	type Position,
	rotation,
	type Size,
	zeroPoint,
} from "@/geometry";
import { DebugSprite } from "@/graphics/DebugSprite";
import type { WeaponType } from "@/weapon";

type TextureConfig =
	{
		asset?:
			| "engineeringTools"
			| "extraWeapons";
		position: Position;
		size: Size;
		scale?:
			| number
			| Point;
	};

const empty =
	{
		position:
			{
				x: 0,
				y: 0,
			},
		size: {
			width: 0,
			height: 0,
		},
	} as const;

export const weapons: Record<
	WeaponType,
	TextureConfig
> =
	{
		pruner:
			{
				asset:
					"engineeringTools",
				position:
					{
						x: 0,
						y: 0,
					},
				size: {
					width: 240,
					height: 160,
				},
			},
		screwdriver:
			{
				asset:
					"engineeringTools",
				position:
					{
						x: 240,
						y: 0,
					},
				size: {
					width: 240,
					height: 160,
				},
			},
		wrench:
			{
				asset:
					"engineeringTools",
				position:
					{
						x: 480,
						y: 0,
					},
				size: {
					width: 240,
					height: 160,
				},
			},
		hand: {
			position:
				{
					x: 0,
					y: 40,
				},
			size: {
				width: 145,
				height: 110,
			},
		},
		fist: {
			position:
				{
					x: 235,
					y: 20,
				},
			size: {
				width: 155,
				height: 145,
			},
		},
		pistol:
			{
				position:
					{
						x: 480,
						y: 20,
					},
				size: {
					width: 225,
					height: 165,
				},
			},
		smg: {
			position:
				{
					x: 760,
					y: 10,
				},
			size: {
				width: 240,
				height: 195,
			},
		},
		laserGun:
			{
				position:
					{
						x: 76,
						y: 200,
					},
				size: {
					width: 215,
					height: 170,
				},
			},
		knife:
			{
				position:
					{
						x: 24,
						y: 420,
					},
				size: {
					width: 296,
					height: 116,
				},
			},
		sword:
			{
				position:
					{
						x: 330,
						y: 260,
					},
				size: {
					width: 296,
					height: 155,
				},
			},
		ak47: {
			position:
				{
					x: 660,
					y: 238,
				},
			size: {
				width: 345,
				height: 137,
			},
		},
		doubleBarrelShotgun:
			{
				position:
					{
						x: 640,
						y: 370,
					},
				size: {
					width: 360,
					height: 170,
				},
			},
		brick:
			{
				position:
					{
						x: 16,
						y: 576,
					},
				size: {
					width: 210,
					height: 140,
				},
			},
		orcGun:
			empty,
		flareGun:
			{
				position:
					{
						x: 240,
						y: 568,
					},
				size: {
					width: 240,
					height: 160,
				},
			},
		grenade:
			{
				position:
					{
						x: 496,
						y: 560,
					},
				size: {
					width: 160,
					height: 192,
				},
			},
		machineGun:
			{
				position:
					{
						x: 672,
						y: 584,
					},
				size: {
					width: 336,
					height: 168,
				},
			},
		bazooka:
			{
				position:
					{
						x: 16,
						y: 784,
					},
				size: {
					width: 360,
					height: 180,
				},
			},
		spear:
			{
				asset:
					"extraWeapons",
				position:
					{
						x: 0,
						y: 30,
					},
				size: {
					width: 320,
					height: 100,
				},
			},
		revolver:
			{
				asset:
					"extraWeapons",
				position:
					{
						x: 320,
						y: 0,
					},
				size: {
					width: 240,
					height: 160,
				},
			},
		boomerang:
			{
				asset:
					"extraWeapons",
				position:
					{
						x: 560,
						y: 0,
					},
				size: {
					width: 200,
					height: 160,
				},
			},
		aphidGun:
			empty,
		enemyFist:
			empty,
	} as const;

/**
 * Get the weapon size for a weapon type (in original texture pixels).
 */
export function getWeaponSize(
	weaponType: WeaponType,
): Size {
	return weapons[
		weaponType
	]
		.size;
}

export const weaponTypes =
	Object.keys(
		weapons,
	) as WeaponType[];

/**
 * Manages a weapon sprite graphic.
 *
 * Uses a two-container hierarchy to separate position and rotation:
 * - #positionContainer: Handles position only (x, y)
 * - #rotationContainer: Handles rotation only (rotation, scale.y for flip)
 *
 * This ensures that rotation doesn't affect the weapon's position,
 * keeping the Bulbro's visual position stable during weapon aiming.
 */
export class WeaponSprite {
	#positionContainer =
		new PIXI.Container();
	#rotationContainer =
		new PIXI.Container();
	#sprite =
		new PIXI.Sprite();
	#debugSprite?: DebugSprite;
	#weaponType: WeaponType;
	#scaling: number;

	constructor(
		weaponType: WeaponType,
		scaling: number = 0.5,
		debug: boolean = false,
	) {
		this.#scaling =
			scaling;
		this.#weaponType =
			weaponType;
		if (
			debug
		) {
			const weaponConfig =
				weapons[
					weaponType
				];
			this.#debugSprite =
				new DebugSprite(
					{
						width:
							weaponConfig
								.size
								.width *
							scaling,
						height:
							weaponConfig
								.size
								.height *
							scaling,
					},
					{
						anchor:
							"center",
					},
				);
		}

		// Build hierarchy: positionContainer → rotationContainer → sprite
		this.#rotationContainer.addChild(
			this
				.#sprite,
		);
		if (
			this
				.#debugSprite
		) {
			this.#debugSprite.appendTo(
				this
					.#rotationContainer,
			);
		}
		this.#positionContainer.addChild(
			this
				.#rotationContainer,
		);
	}

	async init() {
		const fullTexture =
			await Assets.get(
				this
					.#weaponConfiguration
					.asset ??
					"weapons",
				{
					scaleMode:
						"linear",
				},
			);
		const weaponConfig =
			this
				.#weaponConfiguration;
		const weaponTexture =
			Assets.sharedTexture(
				{
					source:
						fullTexture,
					frame:
						new PIXI.Rectangle(
							weaponConfig
								.position
								.x,
							weaponConfig
								.position
								.y,
							weaponConfig
								.size
								.width,
							weaponConfig
								.size
								.height,
						),
				},
			);

		this.#sprite.texture =
			weaponTexture;
		this.#sprite.scale.set(
			this
				.#scaling,
		);
		this.#sprite.anchor.set(
			0.5,
		);

		const outlineFilter =
			new OutlineFilter(
				2,
				0x000000,
				1.0,
			);

		this.#sprite.filters =
			[
				outlineFilter,
			];
	}

	get #weaponConfiguration() {
		return weapons[
			this
				.#weaponType
		];
	}

	appendTo(
		container: PIXI.Container,
	) {
		this.remove();
		container.addChild(
			this
				.#positionContainer,
		);

		const weaponConfig =
			this
				.#weaponConfiguration;

		if (
			weaponConfig.scale
		) {
			this.#positionContainer.scale =
				weaponConfig.scale;
		}
	}

	remove() {
		this.#positionContainer.removeFromParent();
	}

	/**
	 * Updates the weapon's position.
	 * Position is applied to the outer container only.
	 */
	updatePosition(
		x: number,
		y: number,
	) {
		this.#positionContainer.x =
			x;
		this.#positionContainer.y =
			y;
	}

	/**
	 * Rotates the weapon to aim in a direction.
	 * Rotation is applied to the inner container only,
	 * ensuring position remains stable.
	 */
	aim(
		direction: Direction,
		/** Extra rotation (radians) on top of the aim, e.g. sway or recoil */
		extraRotation = 0,
	) {
		if (
			isEqual(
				direction,
				zeroPoint(),
			)
		) {
			this.#rotationContainer.rotation =
				extraRotation;
		} else {
			// rotation() returns angle for sprites pointing UP at 0°
			// Weapon sprites point RIGHT at 0°, so subtract PI/2 (90°) to adjust
			this.#rotationContainer.rotation =
				rotation(
					direction,
				) -
				Math.PI /
					2 +
				extraRotation;
		}

		// Handle horizontal flip based on aim direction
		this.#rotationContainer.scale.y =
			Math.abs(
				this
					.#rotationContainer
					.scale
					.y,
			);
		if (
			direction.x <
			0
		) {
			this.#rotationContainer.scale.y *=
				-1;
		}
	}
}
