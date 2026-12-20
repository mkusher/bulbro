import {
	describe,
	expect,
	it,
} from "bun:test";
import { WalkCycle } from "./WalkCycle";

const forward =
	{
		x: 1,
		y: 0,
	};
const cycleMs =
	1000 /
	2.25;
function poseAt(
	phase: number,
	direction = forward,
) {
	return new WalkCycle().advance(
		phase *
			cycleMs,
		1,
		direction,
		1,
	);
}

describe("Bulbro walk", () => {
	it("keeps a flat supporting foot while the other swings forward", () => {
		const early =
			poseAt(
				0.15,
			);
		const late =
			poseAt(
				0.4,
			);
		expect(
			late
				.left
				.x,
		).toBeLessThan(
			early
				.left
				.x,
		);
		expect(
			late
				.right
				.x,
		).toBeGreaterThan(
			early
				.right
				.x,
		);
		for (
			let i = 0;
			i <
			100;
			i++
		) {
			const {
				left,
				right,
			} =
				poseAt(
					i /
						100,
				);
			const support =
				i <
				50
					? left
					: right;
			expect(
				support.lift,
			).toBe(
				0,
			);
			expect(
				support.rotation,
			).toBe(
				0,
			);
			expect(
				support.depth,
			).toBeCloseTo(
				0,
			);
		}
		expect(
			poseAt(
				0.25,
			)
				.right
				.lift,
		).toBeGreaterThan(
			18,
		);
		expect(
			poseAt(
				0.75,
			)
				.left
				.lift,
		).toBeGreaterThan(
			18,
		);
	});

	it("dips after contact and shifts weight toward the planted foot", () => {
		expect(
			poseAt(
				0.1,
			)
				.scaleY,
		).toBeLessThan(
			poseAt(
				0,
			)
				.scaleY,
		);
		expect(
			poseAt(
				0.1,
			)
				.left
				.scaleY,
		).toBeLessThan(
			1,
		);
		expect(
			poseAt(
				0.25,
			)
				.shift,
		).toBeGreaterThan(
			0,
		);
		expect(
			poseAt(
				0.75,
			)
				.shift,
		).toBeLessThan(
			0,
		);
	});

	it("keeps the same cadence at different refresh rates and responds to speed", () => {
		const expected =
			poseAt(
				0.25,
			);
		for (const fps of [
			30,
			60,
			120,
		]) {
			const cycle =
				new WalkCycle();
			for (
				let frame = 0;
				frame <
				fps;
				frame++
			)
				cycle.advance(
					1000 /
						fps,
					1,
					forward,
					1,
				);
			const pose =
				cycle.advance(
					0,
					1,
					forward,
					1,
				);
			expect(
				pose
					.left
					.x,
			).toBeCloseTo(
				expected
					.left
					.x,
			);
			expect(
				pose
					.right
					.lift,
			).toBeCloseTo(
				expected
					.right
					.lift,
			);
		}
		const fast =
			new WalkCycle().advance(
				100,
				1.44,
				forward,
				1,
			);
		expect(
			fast
				.left
				.x,
		).toBeLessThan(
			new WalkCycle().advance(
				100,
				1,
				forward,
				1,
			)
				.left
				.x,
		);
	});

	it("leaves mirroring to GameSprite and projects vertical travel into depth", () => {
		expect(
			poseAt(
				0.2,
				{
					x:
						-1,
					y: 0,
				},
			),
		).toEqual(
			poseAt(
				0.2,
			),
		);
		const down =
			poseAt(
				0,
				{
					x: 0,
					y: 1,
				},
			);
		expect(
			down
				.left
				.x,
		).toBe(
			0,
		);
		expect(
			down
				.left
				.depth,
		).toBeGreaterThan(
			down
				.right
				.depth,
		);
		expect(
			poseAt(
				0,
				{
					x: 0,
					y:
						-1,
				},
			)
				.left
				.depth,
		).toBeLessThan(
			0,
		);
		const diagonal =
			poseAt(
				0,
				{
					x: 1,
					y: 1,
				},
			);
		expect(
			diagonal
				.left
				.x,
		).toBeGreaterThan(
			0,
		);
		expect(
			diagonal
				.left
				.x,
		).toBeLessThan(
			poseAt(
				0,
			)
				.left
				.x,
		);
		expect(
			diagonal
				.left
				.depth,
		).toBeGreaterThan(
			0,
		);
	});

	it("returns both feet and torso to rest when the walk fades out", () => {
		const pose =
			new WalkCycle().advance(
				100,
				1,
				{
					x: 1,
					y: 1,
				},
				0,
			);
		for (const foot of [
			pose.left,
			pose.right,
		]) {
			expect(
				Math.abs(
					foot.x,
				),
			).toBe(
				0,
			);
			expect(
				foot.lift,
			).toBe(
				0,
			);
			expect(
				foot.scaleY,
			).toBe(
				1,
			);
		}
		expect(
			pose.rotation,
		).toBe(
			0,
		);
		expect(
			pose.scaleY,
		).toBe(
			1,
		);
	});
});
