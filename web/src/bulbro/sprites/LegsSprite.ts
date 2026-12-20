import * as PIXI from "pixi.js";
import { Assets } from "@/Assets";
import type { Size } from "@/geometry";
import type { WalkPose } from "./WalkCycle";

function createContacts(
	parent: PIXI.Container,
) {
	const shadow =
		new PIXI.Graphics()
			.ellipse(
				0,
				0,
				20,
				6,
			)
			.fill(
				0x000000,
			);
	const dust =
		new PIXI.Graphics()
			.circle(
				-21,
				-3,
				4,
			)
			.circle(
				23,
				-5,
				3,
			)
			.fill(
				0xfde5b5,
			);
	parent.addChild(
		shadow,
		dust,
	);
	return {
		shadow,
		dust,
	};
}

class Foot {
	readonly sprite =
		new PIXI.Sprite();
	#baseX = 0;
	#ground = 0;
	#contacts?: ReturnType<
		typeof createContacts
	>;

	appendTo(
		parent: PIXI.Container,
		x: number,
		y: number,
	) {
		const sprite =
			this
				.sprite;
		// Scale and rotate around the sole, preserving the original idle artwork.
		sprite.anchor.set(
			0.5,
			1,
		);
		this.#baseX =
			x +
			sprite.width /
				2;
		this.#ground =
			y +
			sprite.height;
		sprite.position.set(
			this
				.#baseX,
			this
				.#ground,
		);
		parent.addChild(
			sprite,
		);
	}

	addContacts(
		parent: PIXI.Container,
	) {
		this.#contacts =
			createContacts(
				parent,
			);
	}

	update(
		pose: WalkPose["left"],
	) {
		const x =
			this
				.#baseX +
			pose.x;
		const ground =
			this
				.#ground +
			pose.depth;
		this.sprite.position.set(
			x,
			ground -
				pose.lift,
		);
		this.sprite.rotation =
			pose.rotation;
		this.sprite.scale.set(
			pose.scaleX,
			pose.scaleY,
		);
		if (
			this
				.#contacts
		) {
			const {
				shadow,
				dust,
			} =
				this
					.#contacts;
			shadow.position.set(
				x,
				ground,
			);
			shadow.alpha =
				0.3 *
				(1 -
					pose.lift /
						24);
			dust.position.set(
				x,
				ground -
					4 *
						pose.impact,
			);
			dust.alpha =
				pose.impact *
				0.65;
		}
	}
}

export class LegsSprite {
	#left =
		new Foot();
	#right =
		new Foot();

	async init() {
		const source =
			await Assets.get(
				"bulbroHeroes",
			);
		source.scaleMode =
			"linear";
		this.#left.sprite.texture =
			Assets.sharedTexture(
				{
					source,
					frame:
						new PIXI.Rectangle(
							136,
							221,
							37,
							35,
						),
				},
			);
		this.#right.sprite.texture =
			Assets.sharedTexture(
				{
					source,
					frame:
						new PIXI.Rectangle(
							71,
							221,
							35,
							37,
						),
				},
			);
	}

	appendTo(
		container: PIXI.Container,
		bodySize: Size,
	) {
		const y =
			bodySize.height *
			0.9;
		this.#left.appendTo(
			container,
			bodySize.width *
				0.6,
			y,
		);
		this.#right.appendTo(
			container,
			bodySize.width *
				0.05,
			y,
		);
	}

	addContacts(
		parent: PIXI.Container,
	) {
		this.#left.addContacts(
			parent,
		);
		this.#right.addContacts(
			parent,
		);
	}

	update(
		pose: WalkPose,
	) {
		this.#left.update(
			pose.left,
		);
		this.#right.update(
			pose.right,
		);
	}
}
