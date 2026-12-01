# Ring Toss

Land rings on the bottle necks before you run out of rings.

## How to play

- Move the mouse to aim, and click to throw a ring. The red cross shows where it will land.
- Your hand sways from side to side, so the cross drifts up to 24 px either way. Time your throw.
- You have 10 rings. The game ends when the last ring has landed.
- Click again on the game over screen to play another round.

## Scoring

Three rows of five bottles stand at the back of the booth. A ring scores when it
lands within the bottle's neck, and bottles further back are smaller and worth more:

| Row    | Neck  | Points |
| ------ | ----- | ------ |
| Back   | 8 px  | 30     |
| Middle | 10 px | 20     |
| Front  | 12 px | 10     |

A bottle that already wears a ring can't score again in the same round.

Your final score is saved to the carnival's score board when the game ends.

## Files

- `game.ts`: the game logic (`createState`, `throwRing`, `step`, `swayAt`, `bottleAt`)
  and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
