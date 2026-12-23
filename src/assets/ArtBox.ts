/* Measured size of every character picture. Generated: do not edit by hand.
   key: [top, hw]   top = the figure's height above its feet line, hw = its half width, both as a share of the
   frame's height (the feet line is 82% down the frame). A picture that is missing here uses DEFAULT_BOX.
   To rebuild after adding or changing a picture, run the art-box script from the hand-over pack.
   Hand-set entries may carry two more numbers [top, hw, realTop, realHw]: the first pair sets the size it stands at
   (a part of the picture, e.g. the rider), the second is the whole picture, so it is never cut off where room is short. */
export type ArtBoxEntry = readonly [number, number] | readonly [number, number, number, number];
export const DEFAULT_BOX: ArtBoxEntry = [0.76, 0.37];
export const ART_BOX: Record<string, ArtBoxEntry> = {
  astro: [0.797, 0.482],
  blaze: [0.757, 0.289],
  boss0: [0.711, 0.375],
  boss1: [0.698, 0.419],
  boss2: [0.757, 0.323],
  boss3: [0.708, 0.315],
  boss4: [0.729, 0.292],
  boss_stone: [0.734, 0.453],
  breaker: [0.742, 0.35, 0.742, 0.531],   // by hand: sized as if narrower, so the wide hammer pose stands bigger (owner: a bit smaller than Worldbreaker)
  breaker_lb: [0.54, 0.24, 0.674, 0.4],   // by hand: a bit bigger than the Mountain Breaker (owner: same size looked too small); hammer and arms reach past the tile
  camel: [0.802, 0.279],
  caravan: [0.807, 0.284],
  chef: [0.747, 0.367],
  chef_lb: [0.763, 0.385],
  clock: [0.776, 0.44],
  colossus: [0.789, 0.331],
  crystal: [0.804, 0.297],
  dragon: [0.804, 0.417],
  falcon: [0.687, 0.286],
  falcon_lb: [0.625, 0.25, 0.72, 0.39],   // by hand: the rider a little smaller than the Falconer (owner: full-size rider looked too big); horse and falcons reach past the tile
  fox: [0.807, 0.393],
  golem: [0.797, 0.375],
  ink1: [0.679, 0.268],
  ink2: [0.807, 0.352],
  ink3: [0.672, 0.365],
  ink3_lb: [0.55, 0.28, 0.691, 0.389],   // by hand: muscular torso bigger than the Ink Titan; outer tentacle-whips reach slightly past the tile
  inkling: [0.56, 0.24],
  jewel: [0.807, 0.273],
  jewel_lb: [0.44, 0.26, 0.629, 0.41],   // by hand: clearly bigger than Crystal Dragon Lv 10; its four flaming prism wings reach past the tile
  jewel_3: [0.722, 0.396],
  jewel_6: [0.722, 0.395],
  jewel_9: [0.64, 0.402],
  jewel_10: [0.64, 0.402, 0.715, 0.428],   // by hand: sized as Lv 9 (its glow and sparkles reach past the dragon)
  keeper: [0.802, 0.281],
  keeper_lb: [0.765, 0.255],
  lance: [0.804, 0.323],
  lava: [0.794, 0.383],
  lion: [0.804, 0.365],
  master: [0.666, 0.273],
  musket: [0.804, 0.333],
  pc: [0.703, 0.268],
  radio: [0.804, 0.279],
  rifle: [0.804, 0.307],
  roc: [0.731, 0.302],
  sat: [0.786, 0.276],
  sat_lb: [0.51, 0.19, 0.72, 0.27],   // by hand: about 30% bigger than the Orbital Tower (owner's call); dishes and crystals reach past the tile
  speaker: [0.807, 0.331],
  spirit: [0.578, 0.414],
  stone: [0.807, 0.281],
  storm: [0.76, 0.315],
  stormdrg: [0.804, 0.297],
  stormdrg_lb: [0.5, 0.31, 0.645, 0.4],   // by hand: about 30% bigger than the Storm Dragon (its wide wings would make it small)
  sunarch: [0.804, 0.323],
  sunarch_lb: [0.554, 0.203, 0.72, 0.264],   // by hand: about 30% bigger than the Sun Archer
  sundragon: [0.612, 0.339],
  sundragon_lb: [0.42, 0.25, 0.678, 0.4],   // by hand: clearly bigger than the Sun Dragon (its wide wings would make it small)
  sword: [0.804, 0.323],
  tiger: [0.679, 0.396],
  tortoise: [0.747, 0.474],
  tridragon: [0.789, 0.414],
  tv: [0.807, 0.302],
  twin: [0.804, 0.443],
  wanderer: [0.807, 0.227],
  wanderer_lb: [0.765, 0.271],
  wanderer_tf: [0.786, 0.279],
  xbow: [0.807, 0.289],
};
