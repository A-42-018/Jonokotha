// Builds the "Testing" section: the how-to-test intro, the tracker controls and one card per function. tests.js makes it work in the browser.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GUIDES, ROLES } from "./data/tests-h.mjs";
import "./data/tests-ab.mjs";
import "./data/tests-c.mjs";
import "./data/tests-d.mjs";
import "./data/tests-efg.mjs";

export { GUIDES, ROLES };

const here = path.dirname(fileURLToPath(import.meta.url));

/** The build fails on any of these. */
export function guideProblems(all) {
  const out = [];
  const ids = new Set(all.map((x) => x.id));
  for (const id of Object.keys(GUIDES)) if (!ids.has(id)) out.push("test guide for an unknown entry " + id);
  for (const x of all) {
    const g = GUIDES[x.id];
    if (!g) { out.push("no test guide " + x.id); continue; }
    for (const r of g.who) if (!ROLES[r]) out.push("unknown role " + r + " in guide " + x.id);
    if (g.who.includes("nobody") !== !!g.no) out.push("'nobody' and a cannot-test reason go together " + x.id);
    if (!g.no && (!g.steps.length || !g.ok)) out.push("guide without steps or expected result " + x.id);
    if (x.st === "partial" && !g.skip) out.push("partial entry without a known-gap text in its guide " + x.id);
  }
  return out;
}

/** The demo sign-in addresses are read from the code, so the book cannot drift from it. Passwords are never read. */
function demoEmails() {
  const src = fs.readFileSync(path.resolve(here, "../../src/lib/demo.ts"), "utf8");
  const list = [...src.matchAll(/^\s+(\w+): "(demo-[a-z]+@jonokotha\.test)",/gm)].map((m) => ({ role: m[1], email: m[2] }));
  if (list.length !== 6) throw new Error("expected six demo accounts in src/lib/demo.ts, found " + list.length);
  return list;
}

export const STATUSES = [["nt", "Not tested", "পরীক্ষা হয়নি"], ["pass", "Pass", "পাস"], ["fail", "Fail", "ফেল"], ["cant", "Cannot test", "পরীক্ষা করা গেল না"]];

export function testingSection({ P, bi, esc, bn, chip, GROUPS, ALL }) {
  const lines = (list, tag = "ol") => `<${tag}>${list.map(([en, b]) => `<li>${P(esc(en), esc(b))}</li>`).join("")}</${tag}>`;
  const box = (cls, head, body) => `<div class="tbox ${cls}"><p class="lbl">${head}</p>${body}</div>`;

  const DEMO = { citizen: ["Citizen", "নাগরিক", "/me"], staff: ["Office manager", "অফিস ম্যানেজার", "/office"], officer: ["Case officer", "কেস অফিসার", "/office/mine"], mp: ["MP", "এমপি", "/office"], liaison: ["Agency liaison", "সংস্থার প্রতিনিধি", "/office/agency"], moderator: ["Moderator", "মডারেটর", "/admin/moderation"] };
  const accounts = `<div class="tablewrap"><table class="accounts"><thead><tr><th scope="col">${bi("Sign in as", "কোন ভূমিকা")}</th><th scope="col">${bi("Email", "ইমেইল")}</th><th scope="col">${bi("Opens", "যে পাতা খোলে")}</th></tr></thead><tbody>${demoEmails().map((a) => `<tr><th scope="row">${bi(DEMO[a.role][0], DEMO[a.role][1])}</th><td><code>${a.email}</code></td><td><code>${DEMO[a.role][2]}</code></td></tr>`).join("")}</tbody></table></div>`;

  const intro = `<div class="howto">
<h3 class="t"><span class="en" lang="en">How to test</span><span class="bn" lang="bn">কীভাবে পরীক্ষা করবেন</span></h3>
<h4 class="t"><span class="en" lang="en">1. Where to run the app</span><span class="bn" lang="bn">১. অ্যাপটি কোথায় চালাবেন</span></h4>
${P("Ask the team lead for the address of the site to test. If the team lead gives you a settings file to run it on your own computer, the address is <code>localhost:3000</code>. All addresses in this list, such as <code>/report</code>, come after that address.", "কোন ঠিকানায় পরীক্ষা করবেন তা দলনেতার কাছ থেকে জেনে নিন। নিজের কম্পিউটারে চালানোর সেটিং ফাইল দিলে ঠিকানা হবে <code>localhost:3000</code>। এই তালিকার <code>/report</code> ধরনের ঠিকানাগুলো সেই ঠিকানার পরে বসে।")}
<h4 class="t"><span class="en" lang="en">2. Demo mode or real sign-in</span><span class="bn" lang="bn">২. ডেমো মোড নাকি আসল সাইন ইন</span></h4>
${P("<strong>Demo mode</strong> (open <code>/demo</code> and turn it on): shows example data, saves nothing. It works for citizen pages only. Turn it off before testing with real sign-in.", "<strong>ডেমো মোড</strong> (<code>/demo</code> খুলে চালু করুন): নমুনা তথ্য দেখায়, কিছুই জমা হয় না। শুধু নাগরিকের পাতায় চলে। আসল সাইন ইনের পরীক্ষার আগে বন্ধ করুন।")}
<div class="warn" role="note">
${P("<strong>Warning: a real sign-in writes into the live database.</strong> The team’s tester settings use the same database as the real site. What you send, publish or change stays there and other people can see it.", "<strong>সতর্কতা: আসল সাইন ইনে যা করবেন তা চালু ডাটাবেসে জমা হয়।</strong> পরীক্ষকদের সেটিং আসল সাইটের একই ডাটাবেস ব্যবহার করে। আপনি যা পাঠাবেন, প্রকাশ করবেন বা বদলাবেন তা থেকে যাবে, অন্যরাও দেখতে পারেন।")}
${lines([
    ["Start every title or text with TEST.", "প্রতিটি শিরোনাম বা লেখার শুরুতে TEST লিখুন।"],
    ["Never write a real name, phone number or address. Never upload a photo of a person.", "আসল নাম, ফোন নম্বর বা ঠিকানা লিখবেন না। কোনো মানুষের ছবি দেবেন না।"],
    ["Keep the area as “Sample Constituency”: the demo office accounts work only there.", "এলাকা “নমুনা নির্বাচনী এলাকা” রাখুন: ডেমো অফিস অ্যাকাউন্ট শুধু সেখানেই কাজ করে।"],
    ["Withdraw test announcements and close test polls when you finish.", "শেষে পরীক্ষার ঘোষণা সরিয়ে নিন, পরীক্ষার জরিপ বন্ধ করুন।"],
    ["Never change a demo account’s password, role or two-step sign-in, and never leave a deletion request on it.", "ডেমো অ্যাকাউন্টের পাসওয়ার্ড, ভূমিকা বা দুই-ধাপের সাইন ইন বদলাবেন না, মোছার অনুরোধ রেখে দেবেন না।"],
  ], "ul")}
</div>
<h4 class="t"><span class="en" lang="en">3. The six demo accounts</span><span class="bn" lang="bn">৩. ছয়টি ডেমো অ্যাকাউন্ট</span></h4>
${P("Open <code>/login</code>. Citizens use the citizen door; office staff, MP and liaison use the office door; the moderator uses the platform door. The password is not written in this book: ask the team lead. There is no demo administrator account. Use a private window to be two people at once.", "<code>/login</code> খুলুন। নাগরিক নাগরিক-দরজা, অফিসের কর্মী, এমপি ও প্রতিনিধি অফিস-দরজা, মডারেটর প্ল্যাটফর্ম-দরজা ব্যবহার করবেন। পাসওয়ার্ড এই বইয়ে লেখা নেই: দলনেতাকে জিজ্ঞাসা করুন। কোনো ডেমো অ্যাডমিন অ্যাকাউন্ট নেই। একসঙ্গে দুজন হতে প্রাইভেট উইন্ডো ব্যবহার করুন।")}
${accounts}
<h4 class="t"><span class="en" lang="en">4. Mark your result</span><span class="bn" lang="bn">৪. ফল লিখুন</span></h4>
${P("Write your name below first. Open a function, follow the steps, then press one result: <strong>Pass</strong> (it did what is written), <strong>Fail</strong> (it did not), <strong>Cannot test</strong> (you could not try it). Office tests need a test report sent first, so start with group A.", "আগে নিচে আপনার নাম লিখুন। একটি সুবিধা খুলে ধাপগুলো করুন, তারপর ফল চাপুন: <strong>পাস</strong> (লেখামতো হয়েছে), <strong>ফেল</strong> (হয়নি), <strong>পরীক্ষা করা গেল না</strong> (চেষ্টা করা যায়নি)। অফিসের পরীক্ষার আগে একটি পরীক্ষার রিপোর্ট লাগে, তাই গ্রুপ A দিয়ে শুরু করুন।")}
<h4 class="t"><span class="en" lang="en">5. How to report a failure</span><span class="bn" lang="bn">৫. ভুল কীভাবে জানাবেন</span></h4>
${P("First read the “Not a bug” box of that function. If it is still wrong, press Fail and write in the note:", "আগে ওই সুবিধার “ভুল নয়” বাক্সটি পড়ুন। তবু ভুল হলে “ফেল” চেপে নোটে লিখুন:")}
${lines([
    ["The address and which account you used.", "ঠিকানা ও কোন অ্যাকাউন্ট ব্যবহার করেছেন।"],
    ["The step number where it went wrong.", "কোন ধাপে সমস্যা হলো।"],
    ["What you expected and what really happened (copy any error message).", "কী হওয়ার কথা ছিল আর কী হলো (ভুলের বার্তা থাকলে লিখুন)।"],
    ["The browser, and the name of your screenshot file.", "ব্রাউজারের নাম ও স্ক্রিনশট ফাইলের নাম।"],
  ], "ul")}
${P("Then press <strong>Export results</strong> and send the file and the screenshots to the team lead. Results are saved only in this browser on this device, so export often and open this same file again.", "তারপর <strong>ফল ফাইলে নামান</strong> চেপে ফাইল ও স্ক্রিনশট দলনেতাকে পাঠান। ফল শুধু এই যন্ত্রের এই ব্রাউজারে থাকে, তাই ঘন ঘন ফাইল নামান এবং এই একই ফাইল আবার খুলুন।")}
</div>`;

  const opt = (v, en, b) => `<option value="${v}">${esc(en)} · ${esc(b)}</option>`;
  const controls = `<div id="t-app" class="tapp">
<div class="tfields">
<label>${bi("Your name", "আপনার নাম")}<input type="text" id="t-name" maxlength="60" autocomplete="name"></label>
<label>${bi("Device and browser", "যন্ত্র ও ব্রাউজার")}<input type="text" id="t-device" maxlength="80" autocomplete="off"></label>
</div>
<p class="tsmall">${bi("Each result is saved with your name, device and today’s date.", "প্রতিটি ফলের সঙ্গে আপনার নাম, যন্ত্র ও আজকের তারিখ রাখা হয়।")}</p>
<div id="t-msg" class="tmsg" role="status" aria-live="polite"></div>
<div class="tprogress">
<p class="tsum" id="t-sum"></p>
<div class="tbar" aria-hidden="true"><i data-s="pass"></i><i data-s="fail"></i><i data-s="cant"></i></div>
<div class="tablewrap"><table class="tgroups"><thead><tr><th scope="col">${bi("Group", "গ্রুপ")}</th>${["pass", "fail", "cant", "nt"].map((s) => { const x = STATUSES.find((y) => y[0] === s); return `<th scope="col" class="n">${bi(x[1], x[2])}</th>`; }).join("")}<th scope="col" class="n">${bi("All", "মোট")}</th></tr></thead>
<tbody>${GROUPS.map((g) => `<tr data-g="${g.k}"><th scope="row">${g.k} ${bi(esc(g.name[0]), esc(g.name[1]))}</th><td class="n" data-c="pass"></td><td class="n" data-c="fail"></td><td class="n" data-c="cant"></td><td class="n" data-c="nt"></td><td class="n" data-c="all"></td></tr>`).join("")}</tbody></table></div>
</div>
<div class="tfiles ctl">
<button type="button" id="t-export">${bi("Export results", "ফল ফাইলে নামান")}</button>
<button type="button" id="t-csv">${bi("Export for spreadsheet (CSV)", "স্প্রেডশিটের ফাইল (CSV)")}</button>
<button type="button" id="t-import">${bi("Import result files", "ফলের ফাইল যোগ করুন")}</button>
<input type="file" id="t-file" accept=".json,.csv,application/json,text/csv" multiple hidden>
<button type="button" id="t-print">${bi("Print the test list", "পরীক্ষার তালিকা ছাপুন")}</button>
<button type="button" id="t-reset" class="tdanger">${bi("Delete all results", "সব ফল মুছুন")}</button>
</div>
<div class="tfilters">
<label>${bi("Result", "ফল")}<select id="t-fs">${opt("all", "All", "সব")}${STATUSES.map((s) => opt(s[0], s[1], s[2])).join("")}${opt("clash", "Testers disagree", "পরীক্ষকদের ফল আলাদা")}</select></label>
<label>${bi("Sign in as", "কোন ভূমিকা")}<select id="t-fr">${opt("all", "Everyone", "সবাই")}${Object.entries(ROLES).map(([k, v]) => opt(k, v[0], v[1])).join("")}</select></label>
<label>${bi("Group", "গ্রুপ")}<select id="t-fg">${opt("all", "All groups", "সব গ্রুপ")}${GROUPS.map((g) => opt(g.k, g.k + " " + g.name[0], g.name[1])).join("")}</select></label>
</div>
<div class="ctl"><button type="button" id="t-open">${bi("Open all shown", "দেখানো সব খুলুন")}</button><button type="button" id="t-close">${bi("Close all", "সব বন্ধ করুন")}</button></div>
<p class="tsmall" id="t-shown" role="status" aria-live="polite"></p>
</div>`;

  const card = (x) => {
    const g = GUIDES[x.id];
    const admin = g.who.length === 1 && g.who[0] === "admin";
    let h = `<details class="tcard" id="t-${x.id}" data-id="${x.id}" data-grp="${x.grp}" data-who="${g.who.join(" ")}">`;
    h += `<summary><span class="tname">${bi(esc(x.name[0]), esc(x.name[1]))}</span><span class="tbadge" data-s="nt">${bi("Not tested", "পরীক্ষা হয়নি")}</span></summary><div class="tinner">`;
    h += `<dl class="meta"><dt>${bi("Sign in as", "যে ভূমিকায়")}</dt><dd>${g.who.map((r) => bi(esc(ROLES[r][0]), esc(ROLES[r][1]))).join(", ")}</dd>`;
    if (g.url) h += `<dt>${bi("Open", "খুলুন")}</dt><dd><code>${esc(g.url)}</code></dd>`;
    h += `<dt>${bi("Built state", "তৈরির অবস্থা")}</dt><dd>${chip(x.st, true)} <a class="tdesc" href="#${x.id}">${bi("Read the description", "বিবরণ পড়ুন")}</a></dd></dl>`;
    if (g.no) h += box("cant", bi("Cannot be tested by hand. Mark “Cannot test”.", "হাতে পরীক্ষা করা যায় না। “পরীক্ষা করা গেল না” দিন।"), P(esc(g.no[0]), esc(g.no[1])));
    if (admin) h += box("cant", bi("Needs an administrator login", "অ্যাডমিন লগইন লাগে"), P("There is no demo administrator. If the team lead gave you no admin login, mark “Cannot test”.", "কোনো ডেমো অ্যাডমিন নেই। দলনেতা অ্যাডমিন লগইন না দিলে “পরীক্ষা করা গেল না” দিন।"));
    if (g.key) h += box("cant", bi("Needs the team’s full server", "দলের পুরো সার্ভার লাগে"), P("This needs a private server key. If you run the app on your own computer and it says something is not configured or not available, mark “Cannot test”.", "এতে সার্ভারের গোপন কী লাগে। নিজের কম্পিউটারে চালালে যদি বলে কিছু বসানো নেই বা পাওয়া যাচ্ছে না, তাহলে “পরীক্ষা করা গেল না” দিন।"));
    if (g.steps.length) h += `<p class="lbl">${bi("Steps", "ধাপ")}</p>${lines(g.steps)}`;
    if (g.ok) h += box("ok", bi("It works if", "ঠিক থাকলে যা হবে"), P(esc(g.ok[0]), esc(g.ok[1])));
    if (g.skip) h += box("skip", x.st === "partial" ? bi("Not a bug: this function is only partly built", "ভুল নয়: সুবিধাটি আংশিক তৈরি") : bi("Not a bug", "ভুল নয়"), P(esc(g.skip[0]), esc(g.skip[1])));
    h += `<div class="ctl tres" role="group" aria-label="Result · ফল">${STATUSES.map((s) => `<button type="button" data-v="${s[0]}" aria-pressed="${s[0] === "nt"}">${bi(s[1], s[2])}</button>`).join("")}</div>`;
    h += `<p class="twho"></p>`;
    h += `<label class="tnote">${bi("Your note: what went wrong", "আপনার নোট: কী ভুল হলো")}<textarea rows="3" maxlength="4000"></textarea></label><p class="tnote-print"></p>`;
    h += `<div class="tothers" hidden></div></div></details>`;
    return h;
  };

  const list = GROUPS.map((g) => `<section class="tgroup" data-grp="${g.k}"><h3 class="t"><span class="en" lang="en"><span class="k">${g.k}</span>${esc(g.name[0])}</span><span class="bn" lang="bn">${esc(g.name[1])}</span></h3>${ALL.filter((x) => x.grp === g.k).map(card).join("\n")}</section>`).join("\n");

  return `<section class="chapter" id="testing" aria-labelledby="testing-h">
<h2 id="testing-h" class="t"><span class="en" lang="en">Testing: what to test and your results</span><span class="bn" lang="bn">পরীক্ষা: কী পরীক্ষা করবেন ও আপনার ফল</span></h2>
${P(`All ${ALL.length} functions, each with a short test guide and a place for your result.`, `${bn(ALL.length)}টি সুবিধার প্রতিটির জন্য ছোট পরীক্ষা-নির্দেশ ও ফল লেখার জায়গা।`)}
${intro}
<noscript><p><strong>Turn on JavaScript to save results. · ফল রাখতে জাভাস্ক্রিপ্ট চালু করুন।</strong></p></noscript>
${controls}
${list}
</section>`;
}
