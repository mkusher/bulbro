import type { Direction } from "@/geometry";

// Each foot stays down just over half a cycle so both touch at handoff.
const stance = 0.55;
const tau =
	Math.PI *
	2;

function footPose(
	phase: number,
	x: number,
	y: number,
	weight: number,
) {
	const swing =
		Math.max(
			0,
			(phase -
				stance) /
				(1 -
					stance),
		);
	const travel =
		phase <
		stance
			? 1 -
				(2 *
					phase) /
					stance
			: -Math.cos(
					Math.PI *
						swing,
				);
	const lift =
		Math.sin(
			Math.PI *
				swing,
		) *
		weight;
	const depth =
		travel *
		y *
		weight;
	const impact =
		Math.sin(
			Math.PI *
				Math.min(
					1,
					phase /
						0.22,
				),
		) *
		weight;

	return {
		x:
			travel *
			x *
			16 *
			weight,
		depth:
			depth *
			6,
		lift:
			lift *
			(20 +
				Math.abs(
					y,
				) *
					4),
		rotation:
			Math.sin(
				tau *
					swing,
			) *
			0.21 *
			x *
			weight,
		scaleX:
			1 +
			depth *
				0.08 +
			impact *
				0.09,
		scaleY:
			1 +
			depth *
				0.08 -
			impact *
				0.1,
		impact,
	};
}

export class WalkCycle {
	#phase = 0;

	advance(
		deltaMs: number,
		speedRatio: number,
		direction: Direction,
		weight: number,
	) {
		// 4.5 steps per second at base speed. Keep upgrades readable.
		const cyclesPerSecond =
			2.25 *
			Math.min(
				1.4,
				Math.sqrt(
					Math.max(
						0,
						speedRatio,
					),
				),
			);
		this.#phase =
			(this
				.#phase +
				(deltaMs *
					cyclesPerSecond) /
					1000) %
			1;
		const phase =
			this
				.#phase;
		// GameSprite already mirrors the entire character on leftward travel.
		const length =
			Math.hypot(
				direction.x,
				direction.y,
			) ||
			1;
		const x =
			Math.abs(
				direction.x,
			) /
			length;
		const y =
			direction.y /
			length;
		const left =
			footPose(
				phase,
				x,
				y,
				weight,
			);
		const right =
			footPose(
				(phase +
					0.5) %
					1,
				x,
				y,
				weight,
			);
		const sway =
			Math.sin(
				tau *
					phase,
			) *
			weight;
		// Compression peaks just after contact, then releases as the other foot passes.
		const impact =
			left.impact +
			right.impact;
		return {
			left,
			right,
			shift:
				sway *
				5,
			rise:
				Math.abs(
					sway,
				) *
					3 -
				impact *
					3,
			rotation:
				sway *
				0.065,
			scaleX:
				1 +
				impact *
					0.045,
			scaleY:
				1 -
				impact *
					0.07,
		};
	}
}

export type WalkPose =
	ReturnType<
		WalkCycle["advance"]
	>;
