"""Builds the training set for DSPy (WP B2) and fine-tuning (WP A2): invented reports, one category each.

The test set (tests/ai/dataset.v0.json) is never read for content: it is read only to refuse a training text that
shares too many words with any test text.  python make_train.py
"""
import json
import random
import re
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent

# Each line: a problem as someone would say it. {p} is a place.
BN = {
    "roads": ["{p} যাওয়ার সড়কটা ভেঙে চৌচির", "{p} এলাকার ইটের রাস্তা উঠে গিয়ে কাদা হয়ে থাকে", "{p} এর সেতুর মুখে পিচ ধসে গেছে", "{p} থেকে হাটে যাওয়ার পথে গাড়ি চলতে পারে না", "{p} স্পিড ব্রেকার ভাঙা, দুর্ঘটনা হচ্ছে", "{p} ফুটপাত দখল হয়ে হাঁটার জায়গা নেই", "{p} কালভার্ট দেবে গেছে, পারাপার বন্ধ"],
    "drainage": ["{p} এর নর্দমার মুখ আটকে দুর্গন্ধ ছড়াচ্ছে", "{p} গলির ড্রেনের ঢাকনা নেই, বাচ্চা পড়ে যেতে পারে", "{p} নালা ভরাট হয়ে নোংরা পানি ঘরে ঢুকছে", "{p} ড্রেন অর্ধেক খুঁড়ে ঠিকাদার চলে গেছে", "{p} পয়োনিষ্কাশনের পাইপ ফেটে ময়লা পানি বের হচ্ছে", "{p} নালার পাড় ভেঙে গেছে"],
    "water": ["{p} কলের পানিতে দুর্গন্ধ আর ঘোলা রং", "{p} সরকারি টিউবওয়েল এক মাস ধরে নষ্ট", "{p} খাবার পানির জন্য অনেক দূরে যেতে হয়", "{p} ওয়াসার লাইনে চাপ এত কম যে ওপরের তলায় উঠে না", "{p} পানির পাইপ ফেটে সারাদিন অপচয় হচ্ছে", "{p} টিউবওয়েলের পানিতে আয়রন আর আর্সেনিকের ভয়"],
    "electricity": ["{p} বিদ্যুতের তার ঝুলে মাটির কাছে চলে এসেছে", "{p} ট্রান্সফরমার পুড়ে দুদিন অন্ধকার", "{p} সড়কবাতিগুলো মাসখানেক ধরে জ্বলে না", "{p} ভোল্টেজ ওঠানামায় ফ্রিজ নষ্ট হচ্ছে", "{p} খুঁটি হেলে পড়েছে, যে কোনো সময় ভাঙবে", "{p} লোডশেডিংয়ে পড়াশোনা করা যায় না"],
    "waste": ["{p} মোড়ে আবর্জনার স্তূপ থেকে পচা গন্ধ", "{p} ডাস্টবিন উপচে ময়লা রাস্তায় ছড়িয়ে আছে", "{p} এক সপ্তাহ ধরে ময়লার গাড়ি আসে না", "{p} হাসপাতালের পাশে খোলা জায়গায় বর্জ্য পোড়ানো হচ্ছে", "{p} কসাইখানার উচ্ছিষ্ট রাস্তায় ফেলা হচ্ছে", "{p} খালের ধারে পলিথিন ফেলে ভরাট করছে"],
    "flooding": ["{p} বৃষ্টি নামলেই কোমর সমান পানি জমে", "{p} বন্যার পানি নামছে না, ঘরে থাকা যাচ্ছে না", "{p} বাঁধ ভেঙে ফসলের জমি তলিয়ে গেছে", "{p} জলাবদ্ধতায় এক সপ্তাহ ধরে স্কুলে যাওয়া বন্ধ", "{p} নদীর পানি বেড়ে বাজার ডুবে গেছে", "{p} জোয়ারের পানি প্রতিদিন রাস্তায় উঠে আসে"],
    "health": ["{p} স্বাস্থ্যকেন্দ্র সপ্তাহে একদিনও খোলে না", "{p} উপজেলা হাসপাতালে অ্যাম্বুলেন্স নেই", "{p} ডেঙ্গু রোগী বাড়ছে, মশার ওষুধ দেওয়া হয় না", "{p} ক্লিনিকে বিনামূল্যের ওষুধ বাইরে বিক্রি হচ্ছে", "{p} গর্ভবতী মায়েদের জন্য কোনো নার্স নেই", "{p} টিকা কেন্দ্র বন্ধ পড়ে আছে"],
    "education": ["{p} বিদ্যালয়ে গণিতের শিক্ষক নেই দুই বছর", "{p} স্কুলের শ্রেণিকক্ষে বেঞ্চ নেই, মেঝেতে বসতে হয়", "{p} মাদ্রাসার টয়লেট ভাঙা, ছাত্রীরা আসতে চায় না", "{p} উপবৃত্তির টাকা ছাত্ররা পায়নি", "{p} নতুন স্কুল ভবনের কাজ মাঝপথে থেমে আছে", "{p} শিক্ষক নিয়মিত ক্লাসে আসেন না"],
    "safety": ["{p} সন্ধ্যার পর মেয়েরা উত্ত্যক্ত হওয়ার ভয়ে বের হয় না", "{p} একের পর এক বাড়িতে চুরি হচ্ছে", "{p} মাদক বেচাকেনা বেড়ে গেছে, কেউ কিছু বলে না", "{p} মোটরসাইকেল ছিনতাইকারীরা ঘুরছে", "{p} কিশোর গ্যাংয়ের মারামারিতে আতঙ্ক", "{p} রাতে পাহারা বা টহল কিছুই নেই"],
    "environment": ["{p} ইটভাটার কালো ধোঁয়ায় শ্বাস নেওয়া কষ্ট", "{p} পুকুর ভরাট করে দোকান তোলা হচ্ছে", "{p} রাস্তার পাশের পুরোনো গাছ কেটে ফেলছে", "{p} ডায়িং কারখানার রঙিন পানি নদীতে যাচ্ছে", "{p} সারারাত মাইকের উচ্চ শব্দে ঘুমানো যায় না", "{p} নদী থেকে অবৈধভাবে বালু তোলা হচ্ছে"],
    "facilities": ["{p} গণশৌচাগারে তালা, কেউ ব্যবহার করতে পারে না", "{p} কমিউনিটি সেন্টারের ছাদ ফুটো", "{p} পার্কের বেঞ্চ আর দোলনা ভাঙা", "{p} ঈদগাহ মাঠের দেয়াল ধসে পড়েছে", "{p} যাত্রী ছাউনি ভেঙে রোদে দাঁড়িয়ে থাকতে হয়", "{p} পাঠাগারটি বছরের পর বছর বন্ধ"],
    "other": ["{p} বিধবা ভাতার আবেদন করে কোনো খবর পাইনি", "{p} জন্ম নিবন্ধন সংশোধনের জন্য বারবার ঘুরছি", "{p} ভিজিএফের চাল পাওয়ার তালিকায় নাম নেই", "{p} জমির খতিয়ান তুলতে অতিরিক্ত টাকা চাইছে", "{p} প্রতিবন্ধী কার্ড কীভাবে পাব জানি না", "{p} বেকার যুবকদের প্রশিক্ষণের ব্যবস্থা চাই"],
}
EN = {
    "roads": ["The asphalt near {p} has broken into craters", "The bridge approach at {p} has sunk and vans get stuck", "There is no pavement at {p}, people walk among the buses", "The half-built lane at {p} has been dug up for months"],
    "drainage": ["The gutter at {p} is clogged and stinks", "A drain cover is missing at {p}, someone will fall in", "Sewage backs up into homes near {p}", "The culvert drain at {p} is choked with silt"],
    "water": ["The tap water at {p} is brown and smells", "The hand pump at {p} stopped working weeks ago", "Homes around {p} get no supply in the daytime", "A main pipe is leaking at {p} and pressure is gone"],
    "electricity": ["A live wire is hanging low at {p}", "Power cuts at {p} last half the night", "The street lamps along {p} are all dead", "The transformer at {p} keeps sparking"],
    "waste": ["Rubbish has not been collected from {p} for days", "People dump household refuse beside {p} and dogs scatter it", "The bins at {p} are overflowing", "Someone burns plastic trash every evening at {p}"],
    "flooding": ["Rainwater stands knee deep at {p} for days", "The embankment at {p} gave way and fields are under water", "Our houses at {p} flood every monsoon", "The river rose into the market at {p}"],
    "health": ["The health centre at {p} has no doctor", "Dengue cases are rising at {p} and nobody sprays for mosquitoes", "The clinic at {p} ran out of medicine", "There is no ambulance for patients from {p}"],
    "education": ["The school at {p} has no science teacher", "Children at {p} sit on the floor because there are no benches", "The new classroom block at {p} was never finished", "Students at {p} have not received their stipend"],
    "safety": ["Bikes keep getting stolen around {p}", "Women are harassed on the way home past {p}", "Drug dealing happens openly at {p}", "A gang threatens shopkeepers at {p}"],
    "environment": ["A brick kiln near {p} fills the air with black smoke", "A pond at {p} is being filled in to build shops", "Factory dye is turning the canal at {p} red", "Loudspeakers at {p} run all night"],
    "facilities": ["The public toilet at {p} is locked", "The playground equipment at {p} is rusted and broken", "The bus shelter at {p} has collapsed", "The community hall at {p} has a leaking roof"],
    "other": ["I applied for the widow allowance at {p} and heard nothing", "The office at {p} asks for extra money to correct a birth record", "My name is missing from the food aid list at {p}", "We want job training for young people at {p}"],
}
BANGLISH = {
    "roads": ["{p} er rasta bhenge ekdom shesh", "{p} te gorto te riksha ulte jacche", "{p} bridge er matha boshe gese"],
    "drainage": ["{p} er drain jam hoye gondho ber hocche", "{p} nala bondho, nongra pani ghore dhuke", "{p} e drain er dhakna nai"],
    "water": ["{p} te tin din dhore pani ashe na", "{p} er tubewell noshto", "{p} kol er pani ghola"],
    "electricity": ["{p} e shara raat current thake na", "{p} er street light jole na", "{p} te taar chire jhule ase"],
    "waste": ["{p} moyla pore ase keu ney na", "{p} er dustbin bhore rastay moyla", "{p} e abarjona pochche"],
    "flooding": ["{p} brishti holei hatu pani", "{p} te jolaboddhota, ber howa jay na", "{p} bonnar pani name na"],
    "health": ["{p} hospital e daktar thake na", "{p} clinic e oshudh nai", "{p} e dengue barche mosha mare na keu"],
    "education": ["{p} school e sir nai", "{p} er school er chad diye pani pore", "{p} classroom e bench nai"],
    "safety": ["{p} te raate chintai hoy", "{p} e protidin churi hocche", "{p} mor e maadok bikri"],
    "environment": ["{p} itbhata r dhowa te shash nite koshto", "{p} er pukur bhorat kortese", "{p} e gach kete felche"],
    "facilities": ["{p} er park nongra ar bhanga", "{p} public toilet bondho", "{p} jatri chauni bhenge gese"],
    "other": ["{p} bidhoba bhata pai nai", "{p} jonmo nibondhon thik korte ghurtesi", "{p} chal er list e naam nai"],
}
PLACES_BN = ["ঘাটাইল বাজার", "চরপাড়া", "কলেজ গেট", "দক্ষিণ পাড়া", "রেলস্টেশন", "নতুন হাট", "৩ নম্বর ওয়ার্ড", "মসজিদ রোড", "পূর্বপাড়া", "বটতলা"]
PLACES_EN = ["Ghatail market", "the college gate", "Ward 3", "the railway station", "South Para", "the old ferry ghat", "Mosque Road", "New Haat"]
PLACES_BL = ["ghatail bazar", "college gate", "3 no ward", "station road", "dokkhin para", "notun haat"]
TAILS = {"bn": ["", "। দ্রুত ব্যবস্থা নিন।", "। অনেকদিন ধরে এই অবস্থা।", "। দয়া করে দেখবেন।"], "en": ["", ". Please act soon.", ". It has been like this for weeks.", ". Can the office help?"], "banglish": ["", " please kichu koren", " onek din dhore", " keu dekhe na"]}


def words(s: str) -> set[str]:
    return {w for w in re.split(r"[\s,.।?!'\"-]+", s.lower()) if len(w) > 1}


def overlap(a: set[str], b: set[str]) -> float:
    return len(a & b) / len(a | b) if a | b else 0.0


def build(seed: int = 7) -> list[dict]:
    rng = random.Random(seed)
    test = [words(c["text"]) for f in ("dataset.v0.json", "dataset.abuse.v1.json", "dataset.dups.v1.json")
            for c in json.loads((ROOT / "tests" / "ai" / f).read_text(encoding="utf-8"))["cases"]]
    out, seen = [], set()
    for lang, bank, places in (("bn", BN, PLACES_BN), ("en", EN, PLACES_EN), ("banglish", BANGLISH, PLACES_BL)):
        for category, lines in bank.items():
            for line in lines:
                for _ in range(2):
                    text = line.format(p=rng.choice(places)) + rng.choice(TAILS[lang])
                    if text in seen or any(overlap(words(text), t) > 0.5 for t in test):
                        continue
                    seen.add(text)
                    out.append({"text": text, "category": category, "lang": lang})
    rng.shuffle(out)
    return out


if __name__ == "__main__":
    rows = build()
    (HERE / "intake-train.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
    count = lambda k: {v: sum(r[k] == v for r in rows) for v in sorted({r[k] for r in rows})}
    print(len(rows), count("lang"), count("category"))
