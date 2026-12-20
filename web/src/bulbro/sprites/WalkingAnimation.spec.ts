import {
	expect,
	it,
} from "bun:test";
import { WalkingAnimation } from "./WalkingAnimation";

it("alternates planted feet every 90 units and holds the pose at rest", async () => {
	const walk =
		new WalkingAnimation(
			async ({
				stride,
			}) =>
				stride,
		);
	walk.update(
		{
			x: 300,
			y: 400,
		},
	);
	expect(
		await walk.getSprite(),
	).toBe(
		1,
	);
	walk.update(
		{
			x: 390,
			y: 400,
		},
	);
	expect(
		await walk.getSprite(),
	).toBe(
		-1,
	);
	walk.update(
		{
			x: 390,
			y: 400,
		},
	);
	expect(
		await walk.getSprite(),
	).toBe(
		-1,
	);
	walk.update(
		{
			x: 390,
			y: 310,
		},
	);
	expect(
		await walk.getSprite(),
	).toBe(
		1,
	);
});

it("keeps the same phase for equal travel across directions and update rates", async () => {
	const walk =
		new WalkingAnimation(
			async ({
				stride,
			}) =>
				stride,
		);
	walk.update(
		{
			x: 0,
			y: 0,
		},
	);
	for (
		let i = 1;
		i <=
		9;
		i++
	)
		walk.update(
			{
				x:
					3 *
					i,
				y:
					4 *
					i,
			},
		);
	expect(
		await walk.getSprite(),
	).toBeCloseTo(
		0,
	);
	walk.update(
		{
			x: 207,
			y: 36,
		},
	);
	expect(
		await walk.getSprite(),
	).toBeCloseTo(
		0,
	);
});

it("alternates the lifted foot while the body dips once per horizontal stride", async () => {
	const walk =
		new WalkingAnimation(
			async (
				pose,
			) =>
				pose,
		);
	for (const [
		x,
		compression,
		leftLift,
		rightLift,
	] of [
		[
			0,
			0.2,
			0,
			0,
		],
		[
			45,
			0.1,
			0,
			1,
		],
		[
			90,
			0,
			0,
			0,
		],
		[
			135,
			0.1,
			1,
			0,
		],
		[
			180,
			0.2,
			0,
			0,
		],
	] as const) {
		walk.update(
			{
				x,
				y: 0,
			},
		);
		const pose =
			await walk.getSprite();
		expect(
			pose.compression,
		).toBeCloseTo(
			compression,
		);
		expect(
			pose.leftLift,
		).toBeCloseTo(
			leftLift,
		);
		expect(
			pose.rightLift,
		).toBeCloseTo(
			rightLift,
		);
	}
});
