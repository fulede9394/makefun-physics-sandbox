// Crashworks challenge: "Bridge the Gap".
// A ball starts on the left cliff; the goal basket waits on the right.
// Build a bridge across the chasm (or any contraption you like) and get
// a ball into the basket. Hold the win for the score screen; free play
// stays open afterwards — the sandbox never locks you out.
export const CHALLENGE = {
  name: 'Bridge the Gap',
  brief: 'Build across the chasm. Drop a ball in the GOAL basket.',
  goal: { x: 1080, y: 540, r: 46 },
  ballStart: { x: 180, y: 300 },
  parParts: 12,
};

export function ballInGoal(ball, goal) {
  return Math.hypot(ball.x - goal.x, ball.y - (goal.y + 18)) < goal.r;
}

export function scoreFor(elapsedSec, partsUsed, parParts) {
  const timeBonus = Math.max(0, 120 - Math.round(elapsedSec)) * 10;
  const partBonus = Math.max(0, parParts - partsUsed) * 50;
  return 1000 + timeBonus + partBonus;
}
