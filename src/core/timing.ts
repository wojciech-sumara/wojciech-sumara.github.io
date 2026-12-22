/**
 * The activation's timetable, shared by the picture (core/activation.ts, core/HoloCore.ts), the sound
 * (core/audio.ts) and the HUD label (hero/controls.ts). Seconds from the click on "Activate core".
 */

/** The power arrives: the flash, the deep impact of the sound, the end of the 3D animation. */
export const ARRIVE = 3.3;
/** The voice line starts this long after the power arrives. */
export const VOICE_AFTER = 0.45;
/** The layers of the standby tower lock into the dial one by one (the two inner ones together), each with a tick. */
export const LANDINGS = [0, 1, 2, 3, 4, 5].map((i) => 0.7 + 0.11 * i);
