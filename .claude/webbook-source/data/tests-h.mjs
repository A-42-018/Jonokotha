// Shape of one test guide. Every text is "English|Bangla" (the Bangla never holds a "|").
// who: space-separated sign-in roles (see ROLES). url: the address to open ("" = no screen).
// steps: list of texts. ok: what should happen. o.no: why it cannot be tested by hand. o.skip: what is missing or known, so it is not reported as a bug.
// o.key: needs the team's full server (a private server key, photo storage and so on).
export const ROLES = {
  visitor: ["Visitor (not signed in)", "দর্শক (সাইন ইন ছাড়া)"],
  citizen: ["Citizen", "নাগরিক"],
  staff: ["Office manager (staff)", "অফিস ম্যানেজার (কর্মী)"],
  officer: ["Case officer", "কেস অফিসার"],
  mp: ["MP", "এমপি"],
  liaison: ["Agency liaison", "সংস্থার প্রতিনিধি"],
  moderator: ["Moderator", "মডারেটর"],
  admin: ["Administrator", "অ্যাডমিন"],
  nobody: ["No sign-in can test it", "কোনো সাইন ইনে পরীক্ষা হয় না"],
};

const split = (s, where) => {
  const i = s.indexOf("|");
  if (i < 1 || i === s.length - 1 || s.indexOf("|", i + 1) >= 0) throw new Error("bad English|Bangla text in " + where + ": " + s);
  return [s.slice(0, i), s.slice(i + 1)];
};

export const GUIDES = {};
export function T(id, who, url, steps, ok, o = {}) {
  if (GUIDES[id]) throw new Error("guide written twice: " + id);
  GUIDES[id] = {
    who: who.split(" "), url,
    steps: steps.map((s) => split(s, id)),
    ok: ok ? split(ok, id) : null,
    no: o.no ? split(o.no, id) : null,
    skip: o.skip ? split(o.skip, id) : null,
    key: !!o.key,
  };
}
