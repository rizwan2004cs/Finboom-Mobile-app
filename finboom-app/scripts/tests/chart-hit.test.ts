import { nearestPoint, sliceAt } from "./chart-hit.ts"
let bad = 0
const ok = (name: string, pass: boolean) => { console.log(`${pass ? "pass" : "FAIL"}  ${name}`); if (!pass) bad++ }
ok("first point at the left edge", nearestPoint(0, 5, 316, 8) === 0)
ok("last point at the right edge", nearestPoint(400, 5, 316, 8) === 4)
ok("middle point", nearestPoint(158, 5, 316, 8) === 2)
ok("snaps to the nearer point", nearestPoint(8 + 75 * 1.4, 5, 316, 8) === 1)
// 124 wide, 26 thick: the ring's middle is 49 from the centre. Slices: 50%, 25%, 25%.
const v = [50, 25, 25]
ok("right side is the first half", sliceAt(62 + 49, 62, v, 124, 26) === 0)
ok("lower left is the second slice", sliceAt(62 - 35, 62 + 35, v, 124, 26) === 1)
ok("upper left is the third slice", sliceAt(62 - 35, 62 - 35, v, 124, 26) === 2)
ok("the hole selects nothing", sliceAt(62, 62, v, 124, 26) === null)
ok("a corner selects nothing", sliceAt(0, 0, v, 124, 26) === null)
ok("a single slice is selected everywhere", sliceAt(62 - 1, 13, [5], 124, 26) === 0)
ok("zero slices are skipped, indexes kept", sliceAt(62 + 49, 62, [0, 10], 124, 26) === 1)
ok("no data selects nothing", sliceAt(111, 62, [], 124, 26) === null)
process.exit(bad ? 1 : 0)
