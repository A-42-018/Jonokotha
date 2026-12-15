/** How the header's tools button on phones and tablets opens the helpers that float on desktop. The event's detail is the button to give focus back to. */
export const OPEN_MINA = "jk:open-mina";
export const OPEN_VOICE = "jk:open-voice";

/** Mina is on every page people use, staff and sign-in pages included, with a guide for each (src/lib/helper/pagehelp.ts). Only the developer test pages go without her. */
const NO_MINA = ["/dev"];
export const minaHidden = (path: string) => NO_MINA.some((p) => path === p || path.startsWith(`${p}/`));
