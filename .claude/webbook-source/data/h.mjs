// Entry helper. name/what/help are [English, Bangla]. who: c=citizen o=office a=admin j=judges and partners.
// jp: inn=Innovation and AI-native design, tech=Technical excellence, biz=Business value, glob=Global scalability and impact, resp=Responsible AI and presentation.
export const E = (id, st, name, what, help, who, jp, o = {}) => ({
  id, st, name, what, help, who, jp,
  ev: o.ev || "", where: o.where || "", wp: o.wp || "", miss: o.miss || null, note: o.note || null, sw: o.sw || "",
});
