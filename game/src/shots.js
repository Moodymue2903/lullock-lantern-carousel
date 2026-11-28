// shots.js — deterministic states for the screenshots, so each render of
// a shot looks the same: start (bright, none resting), mid (4 resting),
// late (7 resting, one lantern left), end (breathing cue, mid in-breath).

/** Apply a named shot state to the game. */
export function applyShot(game, name, seed) {
  game.reset(seed);
  game.frozen = true;
  if (name === 'start') {
    game.carousel.rotation = -20;
    game.setCaption(
      'Turn the carousel &middot; rest each lantern &middot; the garden dims, the music quiets, then breathe',
      '8 lanterns glowing &mdash; drag to turn',
    );
  } else if (name === 'mid') {
    for (let i = 0; i < 4; i++) game.settleLanternInstant(i);
    game.carousel.rotation = 10;
    game.setCaption('4 of 8 lanterns resting &mdash; the garden grows quieter', '');
  } else if (name === 'late') {
    for (let i = 0; i < 7; i++) game.settleLanternInstant(i);
    game.carousel.rotation = 20;
    game.setCaption('One lantern left', '');
  } else if (name === 'end') {
    for (let i = 0; i < 8; i++) game.settleLanternInstant(i);
    game.beginBreathing();
    game.breathTime = 12;
    game.setCaption('', '');
  } else {
    game.setCaption(
      'Turn the carousel &middot; rest each lantern &middot; the garden dims, the music quiets, then breathe',
      '8 lanterns glowing &mdash; drag to turn',
    );
  }
  game.syncOverlays();
}
