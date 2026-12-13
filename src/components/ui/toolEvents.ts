/** How the header's tools button on phones and tablets opens the helpers that float on desktop. The event's detail is the button to give focus back to. */
export const OPEN_MINA = "jk:open-mina";
export const OPEN_VOICE = "jk:open-voice";

/** Pages where Mina is not offered: typing flows, sign-in, and the staff and developer areas. */
const NO_MINA = ["/report", "/login", "/mfa", "/office", "/admin", "/dev"];
export const minaHidden = (path: string) => NO_MINA.some((p) => path === p || path.startsWith(`${p}/`));
