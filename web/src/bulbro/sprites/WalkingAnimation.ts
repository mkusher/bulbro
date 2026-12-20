import {
	distance,
	type Position,
} from "@/geometry";

// At the base speed of 450 units/s, a foot lands every 200 ms.
const strideLength = 180;
const frameCount = 24;

export interface WalkingPose {
	stride: number;
	compression: number;
	leftLift: number;
	rightLift: number;
}
export class WalkingAnimation<
	R,
> {
	#previous?: Position;
	#travel = 0;
	#frames =
		new Map<
			number,
			Promise<R>
		>();
	readonly #draw: (
		pose: WalkingPose,
	) => Promise<R>;
	constructor(
		draw: (
			pose: WalkingPose,
		) => Promise<R>,
	) {
		this.#draw =
			draw;
	}

	update(
		position: Position,
	) {
		if (
			this
				.#previous
		) {
			this.#travel =
				(this
					.#travel +
					distance(
						this
							.#previous,
						position,
					)) %
				strideLength;
		}
		this.#previous =
			{
				...position,
			};
	}

	getSprite() {
		const frame =
			Math.floor(
				(this
					.#travel *
					frameCount) /
					strideLength,
			);
		let sprite =
			this.#frames.get(
				frame,
			);
		if (
			!sprite
		) {
			const phase =
				(frame *
					2 *
					Math.PI) /
				frameCount;
			const stride =
				Math.cos(
					phase,
				);
			// Lift only the foot swinging forward. Both soles meet the ground at each reversal.
			const swing =
				Math.sin(
					phase,
				);
			sprite =
				this.#draw(
					{
						stride,
						compression:
							(0.2 *
								(1 +
									stride)) /
							2,
						leftLift:
							Math.max(
								0,
								-swing,
							),
						rightLift:
							Math.max(
								0,
								swing,
							),
					},
				);
			this.#frames.set(
				frame,
				sprite,
			);
		}
		return sprite;
	}
}
