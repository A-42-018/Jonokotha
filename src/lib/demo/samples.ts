import type { IssueStatus, Status, Category } from "../types";
import { SAMPLE_SPOTS } from "../demoSampleSpots";
import type { DemoCase } from "./cases";
import { bi } from "./util";

/**
 * More example cases for the demo, so every category has at least three. Invented everyday problems: no real report, person or event.
 * Places are neighbourhood names inside the sample area. The photo and credit of each number are in src/lib/demoSamplePhotos.ts.
 * `scripts/seed-demo.mjs` loads the same cases into a database (see tests/unit/sample-issues.test.ts).
 */
type Detail = Extract<IssueStatus, "submitted" | "under_review" | "acknowledged" | "referred_to_authority" | "in_progress" | "resolved">;

/** The public timeline that leads to a status, in the four public labels. Days are counted from the report. */
function steps(detail: Detail, days: number): { status: Status; after: number }[] {
  const out: { status: Status; after: number }[] = [{ status: "received", after: 0 }];
  if (detail === "submitted" || detail === "under_review") return out;
  out.push({ status: "acknowledged", after: Math.min(1, days) });
  if (detail === "referred_to_authority" || detail === "resolved") out.push({ status: "referred", after: Math.min(3, days) });
  if (detail === "resolved") out.push({ status: "resolved", after: Math.max(Math.min(3, days), Math.round(days * 0.7)) });
  return out;
}

function sample(n: string, category: Category, detail: Detail, days: number, affected: number, area: [string, string], title: [string, string], description: [string, string]): DemoCase {
  return {
    ref: `JKD-2026-${n}`, category, detail, days, affected, ...SAMPLE_SPOTS[n], area: bi(...area), title: bi(...title), description: bi(...description),
    photos: [], steps: steps(detail, days),
  };
}

/** A second report of the same problem, so the office's duplicate check has a pair to find in the seeded database. */
export const SAMPLE_DUPLICATE = { ref: "JKD-2026-0114", of: "JKD-2026-0101" };

export const SAMPLE_CASES: DemoCase[] = [
  // Roads (0101 and 0112 are in cases.ts). 0114 is a second report of the 0101 pothole, for the duplicate check.
  sample("0113", "roads", "in_progress", 19, 38, ["সেনপাড়া পর্বতা", "Senpara Parbata"],
    ["গলির রাস্তা ভেঙে খানাখন্দে ভরা", "The lane is broken and full of holes"],
    ["গলির অনেক জায়গায় রাস্তা ভেঙে গেছে। বৃষ্টি হলে গর্তে পানি জমে থাকে। রিকশা হেলে পড়ে, হেঁটে যাওয়াও কঠিন।", "The surface has broken up in many places. The holes stay full after rain. Rickshaws tip and even walking is hard."]),
  sample("0114", "roads", "submitted", 1, 12, ["মিরপুর ১০", "Mirpur 10"],
    ["মিরপুর ১০-এর গর্তে রিকশা উল্টে যাচ্ছে", "Rickshaws are tipping into the Mirpur 10 pothole"],
    ["১০ নম্বরের মূল রাস্তার গর্তে গত সপ্তাহে দুটি রিকশা উল্টেছে। রাতে গর্তটি চোখে পড়ে না।", "Two rickshaws tipped over in the main road pothole at Mirpur 10 last week. The hole cannot be seen at night."]),

  // Drainage
  sample("0115", "drainage", "acknowledged", 11, 24, ["মনিপুর", "Monipur"],
    ["ঘরের পাশের ড্রেন খোলা পড়ে আছে", "The drain beside the homes is left open"],
    ["গলির পাশের ড্রেনে কোনো ঢাকনা নেই। শিশুরা পাশ দিয়েই হাঁটে। সন্ধ্যায় অন্ধকারে পড়ে যাওয়ার ভয় থাকে।", "The drain along the lane has no cover. Children walk right beside it. In the dark there is a risk of falling in."]),
  sample("0116", "drainage", "submitted", 4, 17, ["পাইকপাড়া", "Paikpara"],
    ["ড্রেনে ময়লা আটকে পানি যায় না", "Rubbish has blocked the drain"],
    ["ড্রেন প্লাস্টিক আর ময়লায় বন্ধ হয়ে গেছে। নোংরা পানি জমে দুর্গন্ধ ছড়ায়। মশাও অনেক বেড়েছে।", "Plastic and rubbish have blocked the drain. Dirty water stands and smells. There are many more mosquitoes."]),

  // Water (0105 is in cases.ts)
  sample("0117", "water", "referred_to_authority", 6, 29, ["কল্যাণপুর", "Kallyanpur"],
    ["পাইপ ফেটে রাস্তার পাশে পানি পড়ছে", "A burst pipe is pouring water beside the road"],
    ["কয়েক দিন ধরে ফাটা পাইপ দিয়ে খাবার পানি নষ্ট হচ্ছে। চারপাশ কাদা হয়ে গেছে। বাসার ট্যাপে পানির চাপও কমে গেছে।", "Clean water has been running out of a cracked pipe for days. The ground around it has turned to mud. Pressure at home taps has dropped."]),
  sample("0118", "water", "under_review", 8, 33, ["বাউনিয়া", "Baunia"],
    ["চাপকল নষ্ট, দূর থেকে পানি আনতে হয়", "The hand pump is broken and water is far away"],
    ["পাড়ার চাপকলটি দুই সপ্তাহ ধরে নষ্ট। অনেক পরিবার দূর থেকে পানি টেনে আনে। বয়স্কদের খুব কষ্ট হচ্ছে।", "The neighbourhood hand pump has been broken for two weeks. Many families carry water from far away. It is very hard on older people."]),

  // Electricity (0103 is in cases.ts)
  sample("0119", "electricity", "referred_to_authority", 14, 45, ["মিরপুর ১", "Mirpur 1"],
    ["মাথার ওপর তারের জট ঝুলছে", "A tangle of wires hangs overhead"],
    ["খুঁটিতে অনেক তার জট পাকিয়ে নিচে নেমে এসেছে। বৃষ্টির দিনে আগুন বা শক লাগার ভয় হয়। দোকানিরা চিন্তায় আছেন।", "Many wires are knotted on the pole and sag low. In the rain people fear fire or shocks. Shopkeepers are worried."]),
  sample("0120", "electricity", "acknowledged", 7, 21, ["দুয়ারীপাড়া", "Duaripara"],
    ["বিদ্যুতের খুঁটি হেলে পড়েছে", "An electricity pole is leaning"],
    ["গলির মুখের খুঁটিটি এক দিকে হেলে আছে। তারগুলোও টানটান হয়ে গেছে। ঝড় হলে ভেঙে পড়তে পারে।", "The pole at the mouth of the lane leans to one side. The wires are pulled tight. It could come down in a storm."]),

  // Waste (0104 is in cases.ts)
  sample("0121", "waste", "in_progress", 10, 52, ["ইব্রাহিমপুর", "Ibrahimpur"],
    ["ডাস্টবিন উপচে ময়লা রাস্তায়", "Overflowing bins spill onto the road"],
    ["বড় ডাস্টবিনগুলো সময়মতো খালি করা হয় না। ময়লা রাস্তায় ছড়িয়ে পড়ে। গাড়ি আর পথচারী দুজনেরই অসুবিধা হয়।", "The large bins are not emptied on time. Rubbish spreads across the road. Vehicles and people on foot are both held up."]),
  sample("0122", "waste", "resolved", 26, 34, ["আহমেদনগর", "Ahmed Nagar"],
    ["ফুটপাতে ময়লা, নাক চেপে হাঁটতে হয়", "Rubbish on the footpath, people hold their noses"],
    ["দেয়ালের পাশে ফুটপাতে রোজ ময়লা ফেলা হয়। দুর্গন্ধে হাঁটা যায় না। মানুষ বাধ্য হয়ে রাস্তায় নামে।", "Rubbish is dumped daily on the footpath beside the wall. The smell is unbearable. People are forced to walk on the road."]),

  // Flooding (0109 is in cases.ts)
  sample("0123", "flooding", "acknowledged", 5, 71, ["কাজীপাড়া", "Kazipara"],
    ["অল্প বৃষ্টিতেই মূল সড়কে পানি জমে", "The main road floods after a short rain"],
    ["এক ঘণ্টা বৃষ্টি হলেই দোকানের সামনে পানি জমে যায়। রিকশা আর গাড়ি আটকে পড়ে। দোকানে ক্রেতা আসেন না।", "One hour of rain leaves water in front of the shops. Rickshaws and cars get stuck. Customers stop coming."]),
  sample("0124", "flooding", "resolved", 33, 40, ["টোলারবাগ", "Tolarbagh"],
    ["গলি ডুবে নিচতলার ঘরে পানি ঢোকে", "The lane floods and water enters ground floors"],
    ["বৃষ্টি হলেই পুরো গলি ডুবে যায়। নিচতলার ঘরে পানি ঢুকে জিনিসপত্র নষ্ট হয়। পানি নামতে অনেক সময় লাগে।", "The whole lane goes under water when it rains. Water gets into ground-floor homes and spoils belongings. It takes a long time to drain."]),

  // Health (0107 is in cases.ts)
  sample("0125", "health", "referred_to_authority", 9, 47, ["পীরেরবাগ", "Pirerbagh"],
    ["জমে থাকা পানিতে মশা, ডেঙ্গুর ভয়", "Standing water is breeding mosquitoes"],
    ["খালি জায়গায় অনেক দিন ধরে পানি জমে আছে। সেখানে মশার লার্ভা দেখা যায়। পাড়ায় ডেঙ্গুর ভয় ছড়িয়েছে।", "Water has stood on an empty plot for many days. Mosquito larvae can be seen in it. People fear dengue."]),
  sample("0126", "health", "submitted", 2, 26, ["রূপনগর", "Rupnagar"],
    ["সরকারি হাসপাতালে টিকিটের লম্বা লাইন", "Long queue for tickets at the public hospital"],
    ["টিকিট নিতে সকাল থেকে লম্বা লাইনে দাঁড়াতে হয়। বসার জায়গা নেই। বয়স্ক রোগী আর মায়েদের কষ্ট বেশি।", "People queue from early morning to get a ticket. There is nowhere to sit. It is hardest on older patients and mothers."]),

  // Education (0108 is in cases.ts)
  sample("0127", "education", "under_review", 13, 30, ["মিরপুর ৬", "Mirpur 6"],
    ["স্কুলের পুরনো ঘরে দরজা-জানালা নেই", "The old school block has no doors or windows"],
    ["পুরনো ক্লাসঘরগুলোর দরজা আর জানালা ভেঙে গেছে। চারপাশে আগাছা হয়েছে। জায়গার অভাবে এক ঘরে দুই ক্লাস বসে।", "The doors and windows of the old classrooms are gone. Weeds have grown all around. For lack of space two classes share one room."]),
  sample("0128", "education", "referred_to_authority", 16, 58, ["মিরপুর ৭", "Mirpur 7"],
    ["স্কুলের মাঠে পানি জমে থাকে", "The school ground stays under water"],
    ["বৃষ্টির পর মাঠে অনেক দিন পানি থাকে। শিশুরা খেলতে পারে না। কাদা পেরিয়ে ক্লাসে যেতে হয়।", "Water stays on the ground for days after rain. Children cannot play. They wade through mud to reach class."]),

  // Safety (0106 is in cases.ts)
  sample("0129", "safety", "in_progress", 5, 44, ["শেওড়াপাড়া", "Shewrapara"],
    ["ফুটপাতের ম্যানহোলের ঢাকনা নেই", "A manhole on the footpath has no cover"],
    ["হাঁটার পথের ম্যানহোলটি খোলা পড়ে আছে। রাতে দেখা যায় না। কেউ পড়ে গেলে বড় আঘাত পেতে পারেন।", "The manhole on the walkway is lying open. It cannot be seen at night. Anyone who falls in could be badly hurt."]),
  sample("0130", "safety", "submitted", 3, 19, ["ভাষানটেক", "Bhashantek"],
    ["রেললাইন পার হতে গেট বা পাহারা নেই", "No gate or guard at the railway crossing"],
    ["মানুষ আর রিকশা খোলা রেললাইন পার হয়। কোনো গেট বা সংকেত নেই। ট্রেন এলে বড় বিপদ হতে পারে।", "People and rickshaws cross the open railway line. There is no gate or signal. A passing train is a serious danger."]),

  // Environment (0110 is in cases.ts)
  sample("0131", "environment", "acknowledged", 22, 61, ["কল্যাণপুর", "Kallyanpur"],
    ["খালের পাড়ে ময়লার স্তূপ", "Rubbish is piling up on the canal bank"],
    ["খালের পাড়ে রোজ প্লাস্টিক আর ঘরের ময়লা ফেলা হয়। দুর্গন্ধ ছড়ায়। বর্ষায় ময়লা খালে নেমে পানি আটকে দেয়।", "Plastic and household waste are dumped on the canal bank every day. It smells. In the monsoon it slides into the canal and blocks the water."]),
  sample("0132", "environment", "under_review", 6, 23, ["মিরপুর ১৪", "Mirpur 14"],
    ["রাস্তার পাশের বড় গাছ কাটা হচ্ছে", "Large roadside trees are being cut"],
    ["রাস্তার পাশের পুরনো গাছ একে একে কাটা হচ্ছে। গরমে ছায়া থাকছে না। কাটার অনুমতি আছে কিনা জানতে চাই।", "Old trees beside the road are being cut one by one. There is no shade left in the heat. We want to know if this is allowed."]),

  // Facilities (0111 is in cases.ts)
  sample("0133", "facilities", "referred_to_authority", 20, 37, ["পল্লবী", "Pallabi"],
    ["বাজারের পাবলিক টয়লেট ব্যবহার করা যায় না", "The market's public toilet cannot be used"],
    ["টয়লেটটি ভাঙাচোরা, দরজাও বন্ধ হয় না। পানি আসে না। নারী ক্রেতা আর দোকানিদের খুব অসুবিধা হয়।", "The toilet is damaged and the door does not close. There is no water. Women shopping or trading at the market have nowhere to go."]),
  sample("0134", "facilities", "resolved", 35, 28, ["মিরপুর ২", "Mirpur 2"],
    ["পার্কের দোলনা ভাঙা", "The swings in the park are broken"],
    ["দোলনার একটি শিকল ছিঁড়ে আসনটি ঝুলছে। শিশুরা খেলতে পারে না। পড়ে গিয়ে চোট পেতে পারে।", "One chain has snapped and the seat is hanging. Children cannot use it. They could fall and get hurt."]),

  // Other
  sample("0135", "other", "submitted", 2, 31, ["দারুস সালাম", "Darus Salam"],
    ["গলিতে বেওয়ারিশ কুকুর, পথে ভয় লাগে", "Stray dogs in the lane worry people"],
    ["গলিতে কয়েকটি বেওয়ারিশ কুকুর থাকে। রাতে বাড়ি ফিরতে ভয় লাগে। টিকা দেওয়া আর দেখভালের ব্যবস্থা দরকার।", "A few stray dogs live in the lane. People are afraid on the way home at night. The dogs need vaccination and care."]),
  sample("0136", "other", "resolved", 17, 49, ["কালশী", "Kalshi"],
    ["ঝড়ে গাছ পড়ে রাস্তা বন্ধ", "A tree brought down by a storm blocks the road"],
    ["ঝড়ে বড় একটি গাছ রাস্তার ওপর পড়ে আছে। রিকশা আর অ্যাম্বুলেন্স যেতে পারে না। দ্রুত সরানো দরকার।", "A storm has brought a large tree down across the road. Rickshaws and ambulances cannot pass. It needs clearing quickly."]),
  sample("0137", "other", "under_review", 12, 8, ["মিরপুর ১১", "Mirpur 11"],
    ["দেয়ালজুড়ে পোস্টার লাগানো", "Walls are plastered with posters"],
    ["স্কুল আর বাড়ির দেয়াল পোস্টারে ঢেকে গেছে। ছেঁড়া কাগজ রাস্তায় পড়ে ড্রেনে যায়। পরিষ্কার করা দরকার।", "School and house walls are covered in posters. Torn paper falls on the road and ends up in the drain. They need cleaning."]),
];
