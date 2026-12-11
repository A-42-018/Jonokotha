# Notices track: Bangla wording for native review

Every Bangla text the notices track added under `src/` (compared with `final-round`): 810 entries from 24 files, listed by script, each with its English text where the code keeps one next to it. No native speaker has reviewed any of it yet.

How to review: read the Bangla against the English. Where it is wrong or unnatural, write the better wording in the last column (or change the file directly). Leave the column empty where the wording is fine, then tick the box of that file. This sheet is a copy: the app reads the source files.

## Screen wording (review these first)

### `src/lib/notice-rules.ts` (15)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 15 | KIND_LABELS.notice | নোটিশ | Notice | |
| 16 | KIND_LABELS.press_release | সরকারি খবর | Press release | |
| 17 | KIND_LABELS.gazette | গেজেট | Gazette | |
| 18 | KIND_LABELS.circular | পরিপত্র | Circular | |
| 19 | KIND_LABELS.order | আদেশ | Order | |
| 20 | KIND_LABELS.job_circular | চাকরির খবর | Job circular | |
| 21 | KIND_LABELS.tender | দরপত্র | Tender | |
| 22 | KIND_LABELS.awareness | সচেতনতার বার্তা | Awareness message | |
| 23 | KIND_LABELS.admission_scholarship | ভর্তি ও বৃত্তি | Admission and scholarship | |
| 24 | KIND_LABELS.auction | নিলাম | Auction | |
| 25 | KIND_LABELS.public_hearing | গণশুনানি | Public hearing | |
| 26 | KIND_LABELS.event | অনুষ্ঠান | Event | |
| 27 | KIND_LABELS.result | ফল | Result | |
| 28 | KIND_LABELS.service_change | সেবার পরিবর্তন | Service change | |
| 29 | KIND_LABELS.emergency | জরুরি খবর | Emergency | |

### `src/lib/strings/admin.ts` (1)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 31 | adType_notice | সরকারি নোটিশ | Government notice | |

### `src/lib/strings/govAdmin.ts` (118)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 9 | gvaNav | সরকারি কাঠামো | Government structure | |
| 11 | gvaLead | মন্ত্রণালয়, বিভাগ ও অন্যান্য প্রতিষ্ঠান, শীর্ষ পদের দায়িত্বপ্রাপ্ত ব্যক্তি এবং কোন ধরনের সমস্যায় কোন প্রতিষ্ঠান দায়ী। অন্য একজন যাচাই না করা পর্যন্ত কিছুই জনসাধারণের জন্য প্রকাশিত হয় না। | Ministries, divisions and other bodies, the people who hold the top offices, and which body answers for which kind of problem. Nothing is public until a different person has checked it. | |
| 12 | gvaTabBodies | প্রতিষ্ঠান | Bodies | |
| 13 | gvaTabHolders | পদধারী | Office holders | |
| 14 | gvaTabMap | বিভাগ ও সংস্থা | Categories and agencies | |
| 15 | gvaLoading | আনা হচ্ছে… | Loading… | |
| 16 | gvaError | আনা যায়নি। | Could not load this. | |
| 17 | gvaRetry | আবার চেষ্টা করুন | Try again | |
| 18 | gvaDone | সম্পন্ন হয়েছে। | Done. | |
| 19 | gvaFail | কাজটি হয়নি। আবার চেষ্টা করুন। | That did not work. Try again. | |
| 20 | gvaDenied | এই কাজের অনুমতি আপনার নেই। | You are not allowed to do this. | |
| 21 | gvaMine | আপনি তৈরি করেছেন | You created this | |
| 22 | gvaSelfVerify | অন্য একজনকে এই প্রতিষ্ঠান যাচাই করতে হবে। আপনি যেটি তৈরি করেছেন সেটি নিজে যাচাই করা যায় না। | A different person must verify this body. You cannot verify one you created. | |
| 23 | gvaSelfReview | অন্য একজনকে এই তথ্য যাচাই করে প্রকাশ করতে হবে। আপনি যেটি তৈরি করেছেন সেটি নিজে প্রকাশ করা যায় না। | A different person must check and publish this record. You cannot publish one you created. | |
| 24 | gvaOneAtATime | একটি প্রতিষ্ঠানে একজনই বর্তমান মন্ত্রী থাকতে পারেন। আগে আগের জনের মেয়াদ শেষ করুন। | A body has one current minister. End the earlier term first. | |
| 25 | gvaBodyNotVerified | প্রতিষ্ঠানটি এখনও যাচাই হয়নি। আগে প্রতিষ্ঠান যাচাই করুন। | The body is not verified yet. Verify the body first. | |
| 26 | gvaSource | সূত্র | Source | |
| 27 | gvaOpen | সূত্র খুলুন | Open the source | |
| 28 | gvaCheckedOn | যাচাইয়ের তারিখ {date} | Checked on {date} | |
| 29 | gvaReason | কারণ (অন্তত ৫ অক্ষর) | Reason (at least 5 characters) | |
| 30 | gvaNote | টীকা (ঐচ্ছিক) | Note (optional) | |
| 31 | gvaCancel | বাতিল | Cancel | |
| 32 | gvaFixFields | চিহ্নিত ঘরগুলো ঠিক করুন। | Fix the marked fields. | |
| 33 | gvaBodiesNew | নতুন প্রতিষ্ঠান | New body | |
| 34 | gvaBodiesEdit | প্রতিষ্ঠানের তথ্য বদলান | Edit body | |
| 35 | gvaEditNote | যাচাই হওয়া প্রতিষ্ঠানের তথ্য বদলালে সেটি আবার খসড়া হয়ে যায় এবং নতুন করে যাচাই লাগে। | Changing a verified body sends it back to draft and it needs to be verified again. | |
| 36 | gvaFilterStatus | অবস্থা | Status | |
| 37 | gvaStatusAll | সব | All | |
| 38 | gvaSearch | খুঁজুন (নাম বা শনাক্তকারী) | Search (name or identifier) | |
| 39 | gvaNoBodies | কোনো প্রতিষ্ঠান নেই | No bodies yet | |
| 40 | gvaNoBodiesBody | প্রথম প্রতিষ্ঠান যোগ করুন, অথবা সূত্রসহ তালিকা আমদানি করুন। | Add the first body, or import a sourced list. | |
| 41 | gvaSt_draft | খসড়া | Draft | |
| 42 | gvaSt_verified | যাচাই হয়েছে | Verified | |
| 43 | gvaSt_inactive | নিষ্ক্রিয় | Inactive | |
| 44 | gvaFSlug | শনাক্তকারী (ইংরেজি ছোট হরফ ও হাইফেন) | Identifier (lower-case English letters and hyphens) | |
| 45 | gvaFKind | ধরন | Kind | |
| 46 | gvaFLevel | স্তর | Level | |
| 47 | gvaFNameBn | বাংলা নাম | Name in Bangla | |
| 48 | gvaFNameEn | ইংরেজি নাম | Name in English | |
| 49 | gvaFShort | সংক্ষিপ্ত নাম | Short name | |
| 50 | gvaFParent | ঊর্ধ্বতন প্রতিষ্ঠানের শনাক্তকারী | Identifier of the body above it | |
| 51 | gvaFUnit | প্রশাসনিক এলাকার কোড (স্থানীয় প্রতিষ্ঠানের জন্য) | Administrative area code (for local bodies) | |
| 52 | gvaFWebsite | সরকারি ওয়েবসাইটের ঠিকানা | Official website (https) | |
| 53 | gvaFNotice | নোটিশ বোর্ডের ঠিকানা | Notice board address (https) | |
| 54 | gvaFDomains | সরকারি ডোমেইন (কমা দিয়ে আলাদা করুন) | Official domains (separate with commas) | |
| 55 | gvaFSource | সূত্রের ঠিকানা | Source address (https) | |
| 56 | gvaFChecked | সূত্র যাচাইয়ের তারিখ | Date the source was checked | |
| 57 | gvaSave | সংরক্ষণ | Save | |
| 58 | gvaEdit | বদলান | Edit | |
| 59 | gvaVerify | যাচাই করুন | Verify | |
| 60 | gvaVerifyBody | আমি সূত্রের ঠিকানা সরকারি পাতার সঙ্গে মিলিয়ে দেখেছি। যাচাই হলে প্রতিষ্ঠানটি জনসাধারণের জন্য দেখা যাবে। | I compared the source address with the official page. Once verified, the body is visible to the public. | |
| 61 | gvaReject | ফেরত পাঠান | Send back | |
| 62 | gvaRejectBody | কারণসহ খসড়ায় ফেরত যাবে। | It goes back to draft with your reason. | |
| 63 | gvaDeactivate | নিষ্ক্রিয় করুন | Deactivate | |
| 64 | gvaDeactivateBody | প্রতিষ্ঠান ও এর পদধারীদের তথ্য জনসাধারণের জন্য আর দেখা যাবে না। | The body and its office holders are no longer shown to the public. | |
| 65 | gvaReactivate | আবার চালু করুন | Reactivate | |
| 66 | gvaKind_ministry | মন্ত্রণালয় | Ministry | |
| 67 | gvaKind_division | বিভাগ | Division | |
| 68 | gvaKind_department | অধিদপ্তর | Department | |
| 69 | gvaKind_directorate | পরিদপ্তর | Directorate | |
| 70 | gvaKind_agency | সংস্থা | Agency | |
| 71 | gvaKind_authority | কর্তৃপক্ষ | Authority | |
| 72 | gvaKind_commission | কমিশন | Commission | |
| 73 | gvaKind_constitutional_body | সাংবিধানিক প্রতিষ্ঠান | Constitutional body | |
| 74 | gvaKind_city_corporation | সিটি করপোরেশন | City corporation | |
| 75 | gvaKind_pourashava | পৌরসভা | Pourashava | |
| 76 | gvaKind_upazila_parishad | উপজেলা পরিষদ | Upazila parishad | |
| 77 | gvaKind_union_parishad | ইউনিয়ন পরিষদ | Union parishad | |
| 78 | gvaKind_zila_parishad | জেলা পরিষদ | Zila parishad | |
| 79 | gvaKind_district_administration | জেলা প্রশাসন | District administration | |
| 80 | gvaKind_upazila_administration | উপজেলা প্রশাসন | Upazila administration | |
| 81 | gvaKind_field_office | মাঠ পর্যায়ের দপ্তর | Field office | |
| 82 | gvaKind_other | অন্যান্য | Other | |
| 83 | gvaLevel_national | জাতীয় | National | |
| 85 | gvaLevel_district | জেলা | District | |
| 86 | gvaLevel_upazila | উপজেলা | Upazila | |
| 87 | gvaLevel_city | সিটি | City | |
| 88 | gvaLevel_union | ইউনিয়ন | Union | |
| 89 | gvaHoldersNew | নতুন পদধারী | New office holder | |
| 90 | gvaHoldersLead | প্রত্যেক ব্যক্তির জন্য একটি করে সূত্র দিতে হবে। কোনো ছবি রাখা হয় না; সংসদ সদস্যের সঙ্গে যুক্ত করলে শুধু তাঁর আগে থেকে থাকা অনুমোদিত ছবি দেখানো হয়। | One source link per person. No photo is stored; for a person linked to an MP, only that MP's existing, approved photo is shown. | |
| 91 | gvaHBody | প্রতিষ্ঠানের শনাক্তকারী | Identifier of the body | |
| 94 | gvaHTitle | পদ | Title | |
| 95 | gvaHNoteField | দায়িত্বের টীকা (ঐচ্ছিক) | Portfolio note (optional) | |
| 96 | gvaHStart | মেয়াদের শুরু | Term start | |
| 99 | gvaHAdd | খসড়া হিসেবে যোগ করুন | Add as a draft | |
| 100 | gvaHNone | কোনো পদধারী নেই | No office holders yet | |
| 101 | gvaHNoneBody | পদধারীদের শুধু এই পাতা থেকে এক এক করে যোগ করা হয়, প্রত্যেকের নিজস্ব সূত্রসহ। | Office holders are added only on this page, one by one, each with its own source. | |
| 103 | gvaHSt_published | প্রকাশিত | Published | |
| 104 | gvaHSt_ended | মেয়াদ শেষ | Term ended | |
| 105 | gvaHSt_withdrawn | সরানো হয়েছে | Withdrawn | |
| 106 | gvaTitle_minister | মন্ত্রী | Minister | |
| 107 | gvaTitle_state_minister | প্রতিমন্ত্রী | State minister | |
| 108 | gvaTitle_deputy_minister | উপমন্ত্রী | Deputy minister | |
| 109 | gvaTitle_adviser | উপদেষ্টা | Adviser | |
| 110 | gvaTitle_head_of_government | সরকারপ্রধান | Head of government | |
| 111 | gvaTerm | মেয়াদ: {from} থেকে {to} | Term: {from} to {to} | |
| 112 | gvaTermOpen | চলমান | ongoing | |
| 113 | gvaHPublish | প্রকাশ করুন | Publish | |
| 114 | gvaHPublishBody | আমি সূত্র দেখে তথ্য মিলিয়েছি। প্রকাশ করলে তথ্যটি জনসাধারণের জন্য দেখা যাবে। | I checked the details against the source. Once published, they are visible to the public. | |
| 115 | gvaHEnd | মেয়াদ শেষ করুন | End the term | |
| 116 | gvaHEndDate | মেয়াদ শেষের তারিখ | End date | |
| 117 | gvaHEndBody | ব্যক্তিটি আগের পদধারী হিসেবে শেষের তারিখসহ দেখা যাবে। | The person stays visible as a past office holder with the end date. | |
| 118 | gvaHWithdraw | সরিয়ে নিন | Withdraw | |
| 119 | gvaHWithdrawBody | ভুল তথ্য তখনই সরে যায় এবং আবার খোলা যায় না। শুদ্ধ তথ্য নতুন করে যোগ করতে হবে। | A wrong entry disappears at once and cannot be reopened. Add the corrected one as a new record. | |
| 120 | gvaMapTitle | সমস্যার ধরন ও প্রতিষ্ঠান | Problem categories and bodies | |
| 121 | gvaMapLead | শুধু পরিসংখ্যান ও তালিকার জন্য। এতে সমস্যার বিবরণ কোথায় যাবে তা বদলায় না। | For statistics and the directory only. This does not change where a report goes. | |
| 122 | gvaMapCategory | সমস্যার ধরন | Problem category | |
| 124 | gvaMapBasis | ভূমিকা | Role | |
| 125 | gvaBasis_primary | প্রধান | Primary | |
| 126 | gvaBasis_supporting | সহায়ক | Supporting | |
| 127 | gvaBasis_oversight | তত্ত্বাবধান | Oversight | |
| 129 | gvaMapSet | যোগ করুন | Add | |
| 130 | gvaMapRemove | সরান | Remove | |
| 131 | gvaMapNone | এখনও কিছু যুক্ত হয়নি | Nothing linked yet | |
| 132 | gvaAgencyTitle | সংস্থাকে প্রতিষ্ঠানের সঙ্গে যুক্ত করুন | Link an agency to a body | |
| 133 | gvaAgencyKey | সংস্থার চাবি | Agency key | |
| 134 | gvaAgencyBody | প্রতিষ্ঠানের শনাক্তকারী (ফাঁকা রাখলে সংযোগ সরে যায়) | Identifier of the body (leave empty to remove the link) | |
| 135 | gvaAgencyLink | সংযোগ সংরক্ষণ | Save the link | |

### `src/lib/strings/govPages.ts` (60)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 9 | gvpTitle | মন্ত্রণালয় ও সরকারি দপ্তর | Ministries and government offices | |
| 10 | gvpLead | দপ্তরের নোটিশ, কাজের হিসাব আর দায়িত্বে থাকা মানুষ। প্রতিটি তথ্যের সূত্র দেখানো হয়। | An office's notices, work figures and the people in charge. Every fact shows its source. | |
| 11 | gvpSearch | দপ্তরের নাম দিয়ে খুঁজুন | Search by office name | |
| 12 | gvpFind | খুঁজুন | Search | |
| 13 | gvpListAria | দপ্তরের তালিকা | List of offices | |
| 14 | gvpEmptyTitle | এখনও কোনো দপ্তর যোগ হয়নি | No office has been added yet | |
| 15 | gvpEmptyBody | যাচাই করা দপ্তর যোগ হলে এখানে দেখা যাবে। | Verified offices appear here once they are added. | |
| 16 | gvpNoMatch | এই নামে কোনো দপ্তর পাওয়া যায়নি | No office was found with that name | |
| 17 | gvpPlannedTitle | দপ্তরের পাতা এখনও চালু হয়নি | Office pages are not switched on yet | |
| 18 | gvpPlannedBody | চালু হলে যাচাই করা দপ্তর এখানে দেখা যাবে। | When they are, verified offices will show here. | |
| 19 | gvpError | তথ্য আনা যায়নি। | Could not load this. | |
| 20 | gvpRetry | আবার চেষ্টা করুন | Try again | |
| 21 | gvpBack | সব দপ্তর | All offices | |
| 22 | gvpSample | নমুনা | Sample | |
| 23 | gvpSource | তথ্যের সূত্র | Source | |
| 24 | gvpChecked | যাচাই: | Checked: | |
| 25 | gvpWebsite | সরকারি ওয়েবসাইট | Official website | |
| 26 | gvpTabsAria | দপ্তরের ভাগ | Office sections | |
| 27 | gvpTabFeed | নোটিশ | Notices | |
| 28 | gvpTabStats | কাজের হিসাব | Work figures | |
| 29 | gvpTabStructure | গঠন | Structure | |
| 30 | gvpTabPeople | দায়িত্বে যাঁরা | People in charge | |
| 31 | gvpAtom | ফিড পড়ার অ্যাপে এই দপ্তরের নোটিশ আনুন | Read this office's notices in a feed reader | |
| 32 | gvpParent | ওপরের দপ্তর: | Part of: | |
| 33 | gvpChildren | এর অধীনে | Offices under it | |
| 34 | gvpNoChildren | এর অধীনে কোনো দপ্তর যোগ হয়নি। | No office has been added under this one. | |
| 35 | gvpAgencies | সঙ্গে থাকা সেবা সংস্থা | Related service agencies | |
| 36 | gvpCurrent | এখন দায়িত্বে | In charge now | |
| 37 | gvpPast | আগে দায়িত্বে ছিলেন | Earlier | |
| 38 | gvpNoPeople | যাচাই করা কোনো নাম এখনও যোগ হয়নি। | No verified name has been added yet. | |
| 39 | gvpTerm | দায়িত্বকাল: | Term: | |
| 40 | gvpTermNow | এখনও | now | |
| 41 | gvpPortfolio | দায়িত্ব: | Responsible for: | |
| 42 | gvpMpLink | সংসদ সদস্য হিসেবে পাতা | Page as member of parliament | |
| 43 | gvpNotAssessment | এই সংখ্যাগুলো দপ্তরের কাজের। কোনো ব্যক্তির মূল্যায়ন নয়। | These figures describe the ministry, not an assessment of the person. | |
| 44 | gvpAsOf | {date} পর্যন্ত হিসাব, শেষ {n} মাসের। | Figures up to {date}, for the last {n} months. | |
| 45 | gvpApprox | হিসাবটি আনুমানিক। সমস্যার ধরন দেখে দপ্তরের সঙ্গে মেলানো হয়েছে। | These figures are approximate: reports are matched to an office by their category. | |
| 46 | gvpHidden | পাঁচের কম হলে সংখ্যা দেখানো হয় না। লুকানো ঘর: {n} | Numbers under five are not shown. Hidden cells: {n} | |
| 47 | gvpFew | পাঁচের কম | under 5 | |
| 48 | gvpReportsHead | জানানো ও সমাধান হওয়া সমস্যা | Problems reported and solved | |
| 49 | gvpMonth | মাস | Month | |
| 50 | gvpReported | জানানো | Reported | |
| 51 | gvpResolved | সমাধান | Solved | |
| 52 | gvpNoReports | স্থানীয় দপ্তরের জন্য এই হিসাব এখনও করা যায় না। | These figures cannot be worked out for a local office yet. | |
| 53 | gvpMedianResolve | সমাধানে মাঝামাঝি সময়: {n} দিন | Middle time to solve: {n} days | |
| 54 | gvpMedianNone | পাঁচটির কম ঘটনা থাকায় মাঝামাঝি সময় দেখানো হচ্ছে না। | The middle time is not shown for fewer than five cases. | |
| 55 | gvpReferralsHead | সেবা সংস্থায় পাঠানো সমস্যা | Problems sent to service agencies | |
| 56 | gvpStage | ধাপ | Stage | |
| 57 | gvpCount | সংখ্যা | Number | |
| 58 | gvpStage_forwarded | পাঠানো হয়েছে | Sent | |
| 59 | gvpStage_received | সংস্থা পেয়েছে | Agency has it | |
| 60 | gvpStage_officially_registered | সংস্থার খাতায় উঠেছে | Entered in the agency's records | |
| 61 | gvpMedianAck | প্রাপ্তি জানাতে মাঝামাঝি সময়: {n} দিন | Middle time to acknowledge: {n} days | |
| 62 | gvpNoticesHead | প্রকাশিত নোটিশ | Notices published | |
| 63 | gvpNoticesNone | এই সময়ে কোনো নোটিশ প্রকাশ হয়নি। | No notice was published in this period. | |
| 64 | gvpProjectsHead | প্রকল্প | Projects | |
| 65 | gvpProjectsNone | এই দপ্তরের নামে কোনো প্রকল্প যোগ হয়নি। | No project names this office. | |
| 66 | gvpDelayed | দেরিতে চলা ধাপ: {n} | Delayed steps: {n} | |
| 67 | gvpDivisionsHead | বিভাগ অনুযায়ী জানানো সমস্যা | Problems reported, by division | |
| 68 | gvpDivision | বিভাগ | Division | |

### `src/lib/strings/mediaGallery.ts` (7)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 6 | mgVideoAlt | ভিডিও {n} | Video {n} | |
| 7 | mgPlay | ভিডিও দেখতে ছুঁয়ে দিন। প্রায় {mb} এমবি ডেটা লাগবে। | Tap to play. It uses about {mb} MB of data. | |
| 8 | mgDuration | {sec} সেকেন্ডের ভিডিও | {sec} second video | |
| 9 | mgNoSound | এতে শব্দ নেই | No sound | |
| 10 | mgDownload | ভিডিওটি চলছে না? ডাউনলোড করুন | Video not playing? Download it | |
| 11 | mgSample | এটি নমুনা, আসল ভিডিও নয় | This is a sample, not a real video | |
| 12 | mgUnavailable | ভিডিওটি এখন দেখানো যাচ্ছে না। | The video cannot be shown right now. | |

### `src/lib/strings/mpWorks.ts` (26)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 4 | mpWorks.mpwTitle | {name}-এর কাজ | Works of {name} | |
| 4 | mpWorks.mpwLink | সব কাজ দেখুন | See all works | |
| 4 | mpWorks.mpwTabs | কাজের ভাগ | Sections | |
| 4 | mpWorks.mpwOngoing | চলছে | Ongoing | |
| 4 | mpWorks.mpwUpcoming | সামনে | Upcoming | |
| 4 | mpWorks.mpwDone | শেষ | Completed | |
| 4 | mpWorks.mpwMap | ম্যাপ | Map | |
| 5 | mpWorks.mpwEmpty | এখানে এখনও কিছু যোগ করা হয়নি। | Nothing has been added here yet. | |
| 5 | mpWorks.mpwPlanned | এই পাতা এখনও চালু হয়নি। | This page is not switched on yet. | |
| 5 | mpWorks.mpwError | লোড করা যায়নি। পরে আবার চেষ্টা করুন। | Could not load. Try again later. | |
| 5 | mpWorks.mpwSample | নমুনা তথ্য | Sample data | |
| 6 | mpWorks.mpwEnd | শেষ হওয়ার কথা: | Due to finish: | |
| 6 | mpWorks.mpwStart | শুরু হওয়ার কথা: | Due to start: | |
| 6 | mpWorks.mpwBy | কাজ করছে: | Done by: | |
| 6 | mpWorks.mpwSource | সূত্র | Source | |
| 6 | mpWorks.mpwChecked | যাচাই: | Checked: | |
| 6 | mpWorks.mpwSteps | ধাপ | Steps | |
| 6 | mpWorks.mpwLate | দেরি হচ্ছে | Delayed | |
| 7 | mpWorks.mpwStepDone | শেষ | Done | |
| 7 | mpWorks.mpwStepWait | বাকি | Not yet | |
| 7 | mpWorks.mpwSoon | সামনের অনুষ্ঠান ও ধাপ | Coming events and steps | |
| 7 | mpWorks.mpwCancelled | বাতিল | Cancelled | |
| 7 | mpWorks.mpwCalendar | ক্যালেন্ডারে যোগ করুন | Add to a calendar | |
| 8 | mpWorks.mpwApprox | জায়গাগুলো আনুমানিক, প্রায় এক কিলোমিটার ঘরে। | Places are approximate, within about one kilometre. | |
| 8 | mpWorks.mpwNoPlaces | কোনো কাজের জায়গা দেওয়া নেই। | No work has a place given. | |
| 8 | mpWorks.mpwMapLabel | কাজের আনুমানিক জায়গার ম্যাপ | Map of approximate work places | |

### `src/lib/strings/nav.ts` (3)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 13 | navNotices | নোটিশ | Notices | |
| 31 | pjFilter | কোন অবস্থার প্রকল্প | Show projects by status | |
| 32 | pjFilterAll | সব প্রকল্প | All projects | |

### `src/lib/strings/notices.ts` (111)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 9 | ntcTitle | সরকারি নোটিশ | Government notices | |
| 10 | ntcLead | সরকারি দপ্তরের সাম্প্রতিক খবর, সহজ ভাষায়। প্রতিটির সঙ্গে মূল উৎস দেখানো হয়। | Recent news from government offices in plain words. Each one shows its official source. | |
| 11 | ntcTabsAria | নোটিশের ভাগ | Notice sections | |
| 12 | ntcTabAll | সব | All | |
| 13 | ntcTabMine | আমার এলাকা | My area | |
| 14 | ntcTabNational | সারা দেশ ও মন্ত্রণালয় | Country and ministries | |
| 15 | ntcTabListings | চাকরি, দরপত্র ও সচেতনতা | Jobs, tenders and campaigns | |
| 16 | ntcTabArchive | পুরোনো | Archive | |
| 17 | ntcFiltersAria | নোটিশ বাছাই | Filter notices | |
| 18 | ntcSearch | শিরোনাম বা স্মারক নম্বর দিয়ে খুঁজুন | Search by title or memo number | |
| 19 | ntcKindLabel | ধরন | Kind | |
| 20 | ntcKindAll | সব ধরন | Every kind | |
| 21 | ntcOpenOnly | শুধু যেগুলোর সময় এখনও আছে | Only those still open | |
| 22 | ntcApply | দেখান | Show | |
| 23 | ntcClear | বাছাই মুছুন | Clear filters | |
| 24 | ntcBodyOnly | এখন শুধু এই দপ্তরের নোটিশ দেখাচ্ছে। | Showing the notices of one office only. | |
| 25 | ntcListAria | নোটিশের তালিকা | List of notices | |
| 26 | ntcMore | আরও পুরোনো নোটিশ | Older notices | |
| 27 | ntcNewest | সবচেয়ে নতুন দেখুন | See the newest | |
| 28 | ntcEmptyTitle | এখানে এখনও কোনো নোটিশ নেই | No notice here yet | |
| 29 | ntcEmptyBody | নতুন নোটিশ যাচাই হলে এখানে দেখা যাবে। | New notices appear here once they are checked. | |
| 30 | ntcNoMatchTitle | এই বাছাইয়ে কিছু পাওয়া যায়নি | Nothing matches these filters | |
| 31 | ntcNoMatchBody | বাছাই বদলান, বা সব নোটিশ দেখুন। | Change the filters, or see every notice. | |
| 32 | ntcNoAreaTitle | আগে আপনার এলাকা বাছুন | Choose your area first | |
| 33 | ntcNoAreaBody | ওপরের মেনু থেকে নির্বাচনী এলাকা বাছলে সেই এলাকার নোটিশ দেখা যাবে। | Pick your constituency in the top menu to see its notices. | |
| 34 | ntcError | নোটিশ আনা যায়নি। | Could not load notices. | |
| 35 | ntcRetry | আবার চেষ্টা করুন | Try again | |
| 36 | ntcPlannedTitle | নোটিশ বোর্ড এখনও চালু হয়নি | The notice board is not switched on yet | |
| 37 | ntcPlannedBody | চালু হলে যাচাই করা সরকারি নোটিশ এখানে দেখা যাবে। | When it is, checked government notices will show here. | |
| 38 | ntcOriginCollector | সরকারি ওয়েবসাইট থেকে নেওয়া, একজন মানুষ যাচাই করেছেন | Taken from an official website, checked by a person | |
| 39 | ntcOriginOffice | যাচাই করা দপ্তর নিজে দিয়েছে | Posted by a verified office | |
| 40 | ntcOriginAdmin | সরকারি লিংক দেখে যোগ করা, একজন মানুষ যাচাই করেছেন | Added from an official link, checked by a person | |
| 41 | ntcIssuedOn | জারির তারিখ: | Issued: | |
| 42 | ntcPublished | এখানে প্রকাশ: | Published here: | |
| 43 | ntcCloses | শেষ সময়: | Closing: | |
| 44 | ntcDaysLeft | আর {n} দিন আছে | {n} days left | |
| 45 | ntcLastDay | আজই শেষ দিন | Today is the last day | |
| 46 | ntcClosed | সময় শেষ | Closed | |
| 47 | ntcUrgent | জরুরি | Urgent | |
| 48 | ntcSample | নমুনা | Sample | |
| 49 | ntcWithdrawn | তুলে নেওয়া হয়েছে | Withdrawn | |
| 50 | ntcWithdrawnBody | এই নোটিশ তুলে নেওয়া হয়েছে। এটি আর কাজে লাগাবেন না। | This notice has been withdrawn. Do not act on it. | |
| 51 | ntcWithdrawnWhy | কারণ: | Reason: | |
| 52 | ntcCorrected | সংশোধন করা হয়েছে | Corrected | |
| 53 | ntcCorrectedBy | এই নোটিশে ভুল ছিল। নতুন নোটিশটি দেখুন: | This notice had a mistake. See the new one: | |
| 54 | ntcCorrects | এটি আগের একটি নোটিশের সংশোধন: | This corrects an earlier notice: | |
| 55 | ntcCorrectionNote | কী বদলেছে: | What changed: | |
| 56 | ntcSummary | সহজ কথায় | In plain words | |
| 57 | ntcSummaryOther | অন্য ভাষায় | In the other language | |
| 58 | ntcAiNote | কৃত্রিম বুদ্ধিমত্তার খসড়া, একজন মানুষ মিলিয়ে দেখেছেন | AI-drafted, checked by a person | |
| 59 | ntcFullText | পুরো লেখা | Full text | |
| 60 | ntcScope | কাদের জন্য | Who it is for | |
| 61 | ntcScope_national | সারা দেশ | The whole country | |
| 62 | ntcScope_division | বিভাগ | Division | |
| 63 | ntcScope_district | জেলা | District | |
| 64 | ntcScope_upazila | উপজেলা | Upazila | |
| 65 | ntcScope_city | সিটি কর্পোরেশন | City corporation | |
| 66 | ntcScope_union | ইউনিয়ন | Union | |
| 67 | ntcScope_ward | ওয়ার্ড | Ward | |
| 68 | ntcScope_constituency | নির্বাচনী এলাকা | Constituency | |
| 69 | ntcMemo | স্মারক নম্বর: | Memo number: | |
| 70 | ntcRef | নোটিশ নম্বর: | Notice number: | |
| 71 | ntcOfficial | মূল নোটিশ খুলুন | Open the official notice | |
| 72 | ntcOfficialAt | ঠিকানা: | Address: | |
| 73 | ntcNewTab | নতুন ট্যাবে খুলবে | opens in a new tab | |
| 74 | ntcChecked | উৎস যাচাই করা হয়েছে: | Source checked: | |
| 75 | ntcFiles | সঙ্গের ফাইল | Attached files | |
| 76 | ntcFileN | ফাইল {n} | File {n} | |
| 77 | ntcPrint | ছাপানোর পাতা | Page for printing | |
| 78 | ntcFeed | ফিড পড়ার অ্যাপে এই নোটিশগুলো আনুন | Read these notices in a feed reader | |
| 79 | ntcFree | সরকারি নোটিশ, বিনা খরচে ছাপা, এটি বিজ্ঞাপন নয়। | Official notice, published free, not an advertisement. | |
| 80 | ntcJobWarn | শুধু সরকারি ওয়েবসাইটে আবেদন করুন। কেউ টাকা চাইলে তা প্রতারণা। | Apply only on the official website. Anyone asking for money is a scam. | |
| 81 | ntcTenderId | টেন্ডার আইডি: | Tender ID: | |
| 82 | ntcListingsLead | এই তালিকায় কেউ টাকা দিয়ে ওপরে উঠতে পারে না। | Nobody can pay to be higher in this list. | |
| 83 | ntcSort | সাজানোর ধরন | Order | |
| 84 | ntcAreaTitle | এলাকার নোটিশ বোর্ড | Area notice board | |
| 85 | ntcAreaHeading | {area}: এলাকার নোটিশ বোর্ড | {area}: area notice board | |
| 86 | ntcAreaOpen | আমার এলাকার বোর্ড খুলুন | Open my area's board | |
| 87 | ntcAreaIntro | এমপি অফিস আর সরকারি দপ্তরের খবর এক জায়গায়। | News from your MP's office and government offices in one place. | |
| 88 | ntcAreaPartial | এই আসনের সব জায়গার তথ্য এখনও যোগ হয়নি। কিছু নোটিশ বাদ পড়তে পারে। | Area data for this seat is partial. Some notices may be missing. | |
| 89 | ntcAreaAlerts | জরুরি সতর্কবার্তা | Urgent alerts | |
| 90 | ntcAreaOffice | এমপি অফিসের ঘোষণা | From the MP's office | |
| 91 | ntcAreaLocal | স্থানীয় সরকারি নোটিশ | Local government notices | |
| 92 | ntcAreaWider | জেলা, বিভাগ ও সারা দেশের নোটিশ | District, division and national notices | |
| 93 | ntcAreaEvents | সামনের অনুষ্ঠান | Coming events | |
| 94 | ntcAreaNone | এখন এখানে কিছু নেই। | Nothing here right now. | |
| 95 | ntcAreaWhen | হবে | On | |
| 96 | ntcAreaHideNational | সারা দেশের নোটিশ লুকান | Hide national notices | |
| 97 | ntcAreaShowNational | সারা দেশের নোটিশ দেখান | Show national notices | |
| 98 | ntcAreaWorks | এলাকার কাজ | Works in the area | |
| 99 | ntcAreaWorksBody | এলাকায় কোন কাজ চলছে তা দেখুন। | See which works are going on in the area. | |
| 100 | ntcAreaWorksLink | প্রকল্পের তালিকা | List of projects | |
| 101 | ntcAreaPrintedOn | ছাপা হয়েছে: | Printed on: | |
| 102 | ntcSortNewest | নতুনগুলো আগে | Newest first | |
| 103 | ntcSortClosing | যার শেষ দিন কাছে, তা আগে | Closing soonest first | |
| 105 | ntcDistrictAll | সব জেলা | All districts | |
| 106 | ntcDistrictNote | শুধু পুরো জেলার জন্য দেওয়া নোটিশ দেখাবে। | Shows only notices addressed to the whole district. | |
| 107 | ntcFollowBody | এই দপ্তরের খবর রাখুন | Follow this office | |
| 108 | ntcFollowingBody | এই দপ্তরের খবর রাখছেন | Following this office | |
| 109 | ntcFollowKind | এই ধরনের খবর রাখুন | Follow this kind | |
| 110 | ntcFollowingKind | এই ধরনের খবর রাখছেন | Following this kind | |
| 111 | ntcFollowSignIn | খবর রাখতে সাইন ইন করুন | Sign in to follow | |
| 112 | ntcFollowFail | রাখা গেল না। আবার চেষ্টা করুন। | Could not save that. Try again. | |
| 113 | ntcRelated | একই দপ্তরের আরও নোটিশ | More from the same office | |
| 114 | ntcBack | সব নোটিশ | All notices | |
| 115 | ntcReport | এই নোটিশে সমস্যা জানান | Report a problem with this notice | |
| 116 | ntcPrintScanSource | মূল নোটিশ দেখতে স্ক্যান করুন | Scan to see the official notice | |
| 117 | ntcPrintScanOurs | সহজ কথায় পড়তে স্ক্যান করুন | Scan to read it in plain words | |
| 118 | ntcMuteGov | সরকারি নোটিশ এলে | When there is a government notice | |
| 119 | pfType_gov_body | সরকারি দপ্তর | Government office | |
| 120 | pfType_notice_kind | নোটিশের ধরন | Kind of notice | |

### `src/lib/strings/noticesAdmin.ts` (137)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 9 | wimNav | প্রকল্পের তথ্য | Project records | |
| 10 | wimTitle | সরকারি প্রকল্পের তথ্য যাচাই | Check government project records | |
| 11 | wimLead | আনা তথ্য মিলিয়ে দেখে প্রকল্প বানান বা জুড়ুন। নিজে থেকে কিছু প্রকাশ হয় না। | Check each imported record, then create or link a project. Nothing is published by itself. | |
| 12 | wimShow | কোনটি দেখবেন | Which to show | |
| 13 | wimStaged | দেখা বাকি | Waiting | |
| 14 | wimApplied | যোগ করা হয়েছে | Added | |
| 15 | wimEmpty | দেখার মতো কোনো তথ্য নেই। | No records to check. | |
| 16 | wimLinkRef | আগের প্রকল্পের নম্বর (থাকলে) | Existing project reference (if any) | |
| 17 | wimSeat | আসনের কী | Seat key | |
| 18 | wimTitleField | প্রকল্পের নাম | Project title | |
| 19 | wimSource | সূত্রের লিংক | Source link | |
| 20 | wimChecked | যাচাইয়ের তারিখ | Date checked | |
| 21 | wimLink | প্রকল্পের সাথে জুড়ুন | Link to the project | |
| 22 | wimCreate | নতুন প্রকল্প বানান | Create a project | |
| 23 | wimReason | বাদ দেওয়ার কারণ | Reason for dropping it | |
| 24 | wimReject | বাদ দিন | Drop | |
| 25 | wimProject | প্রকল্প: | Project: | |
| 26 | wimBudget | বাজেটের লেখা | Budget text | |
| 27 | wimVerified | বাজেট মেলানোর তারিখ | Date the budget was checked | |
| 28 | wimConfirm | বাজেট নিশ্চিত করুন | Confirm budget | |
| 29 | wimSecond | যিনি যোগ করেছেন তিনি নন, অন্য একজন বাজেট নিশ্চিত করবেন। | A second person, not the one who added it, confirms the budget. | |
| 30 | wimBudgetDone | বাজেট নিশ্চিত করা হয়েছে। | The budget is confirmed. | |
| 31 | wimDone | কাজটি হয়েছে। | Done. | |
| 32 | wimFail | কাজটি হয়নি। আবার চেষ্টা করুন। | That did not work. Try again. | |
| 33 | ncaSourcesNav | নোটিশের সূত্র | Notice sources | |
| 35 | ncaSourcesLead | সরকারি ওয়েবসাইটের নোটিশ পাতা। আগে লাইসেন্স দেখুন, তারপর চালু করুন। কিছুই নিজে নিজে প্রকাশ হয় না। | Notice pages of official websites. Check the licence first, then switch on. Nothing is published by itself. | |
| 36 | ncaQueueNav | নোটিশ যাচাই | Review notices | |
| 37 | ncaQueueTitle | সংগ্রহ করা নোটিশ যাচাই | Review collected notices | |
| 38 | ncaQueueLead | সরকারি পাতা থেকে আনা নোটিশ। কেউ দেখে অনুমোদন না করা পর্যন্ত এগুলো সবার কাছে যায় না। | Notices collected from official pages. They are not public until a person approves them. | |
| 39 | ncaAdd | নতুন সূত্র যোগ করুন | Add a source | |
| 40 | ncaFKey | শনাক্তকারী (ইংরেজি ছোট হরফ ও হাইফেন) | Identifier (small English letters and hyphens) | |
| 41 | ncaFName | সূত্রের নাম | Name of the source | |
| 42 | ncaFUrl | পাতার ঠিকানা | Address of the page | |
| 43 | ncaFLicense | ব্যবহারের শর্ত বা লাইসেন্স | Terms of use or licence | |
| 44 | ncaFKind | কী আসে | What it gives | |
| 45 | ncaFParser | পাতার ধরন | Type of page | |
| 46 | ncaFIssuer | কোন প্রতিষ্ঠানের নোটিশ | Which body's notices | |
| 47 | ncaFHours | কত ঘণ্টা পর পর | Every how many hours | |
| 48 | ncaFDetail | প্রতিটি নোটিশের নিজের পাতাও পড়ুন | Also read each notice's own page | |
| 49 | ncaPick | বেছে নিন | Choose | |
| 50 | ncaSave | সূত্র রাখুন | Save source | |
| 51 | ncaSaved | সূত্র রাখা হয়েছে। | Source saved. | |
| 52 | ncaKind_gov_notices | নোটিশ | Notices | |
| 53 | ncaKind_gov_tenders | দরপত্র | Tenders | |
| 54 | ncaKind_gov_jobs | চাকরির খবর | Job circulars | |
| 55 | ncaKind_gov_gazette | গেজেট | Gazettes | |
| 56 | ncaKind_gov_projects | প্রকল্প | Projects | |
| 57 | ncaParser_npf_notice_table | সরকারি পোর্টালের নোটিশ তালিকা | Government portal notice table | |
| 58 | ncaParser_rss | আরএসএস ফিড | RSS feed | |
| 59 | ncaParser_atom | অ্যাটম ফিড | Atom feed | |
| 60 | ncaParser_link_list_pdf | পিডিএফ লিংকের তালিকা | List of PDF links | |
| 61 | ncaParser_json_list | তথ্যের তালিকা | JSON list | |
| 62 | ncaParser_ckan | খোলা তথ্যের পোর্টাল | CKAN data portal | |
| 63 | ncaNoSources | কোনো সূত্র নেই | No sources yet | |
| 64 | ncaNoSourcesBody | লাইসেন্স ও রোবট নিয়ম নিজে দেখে প্রথম সূত্র যোগ করুন। | Read the licence and robots rules yourself, then add the first source. | |
| 65 | ncaOn | চালু | On | |
| 66 | ncaOff | বন্ধ | Off | |
| 67 | ncaLicenceNo | লাইসেন্স দেখা হয়নি | Licence not checked | |
| 68 | ncaLicenceOk | লাইসেন্স দেখা হয়েছে | Licence checked | |
| 69 | ncaLicenceBtn | লাইসেন্স দেখেছি, চালু করুন | I checked the licence, switch on | |
| 70 | ncaLicenceBody | আপনি কি সাইটের ব্যবহারের শর্ত ও রোবট নিয়ম নিজে পড়েছেন? এই সূত্র থেকে আনার অনুমতি আছে? | Have you read the site's terms of use and robots rules yourself? Are we allowed to collect from this source? | |
| 71 | ncaTurnOn | চালু করুন | Switch on | |
| 72 | ncaTurnOff | বন্ধ করুন | Switch off | |
| 73 | ncaPreview | পরীক্ষা করে দেখুন | Preview | |
| 74 | ncaFetch | এখনই আনুন | Fetch now | |
| 75 | ncaPreviewNone | পাতায় কোনো নোটিশ পাওয়া যায়নি। | No notice was found on the page. | |
| 76 | ncaPreviewFound | {n}টি নোটিশ পাওয়া গেছে। কিছুই রাখা হয়নি। | Found {n} notices. Nothing was saved. | |
| 77 | ncaPreviewFail | পাতাটি পড়া যায়নি ({why})। | The page could not be read ({why}). | |
| 78 | ncaFetched | নতুন {n}টি, মিলে যাওয়া {m}টি, পরে আসবে {d}টি। | New: {n}, matched: {m}, left for later: {d}. | |
| 79 | ncaFetchFail | আনা যায়নি ({why})। | Could not fetch ({why}). | |
| 80 | ncaCollectorOff | সংগ্রহ করার সুইচ বন্ধ আছে। আগে ফিচার তালিকা থেকে চালু করুন। | The collector switch is off. Switch it on in the feature list first. | |
| 81 | ncaError | আনা যায়নি। | Could not load. | |
| 82 | ncaFail | কাজটি হয়নি। আবার চেষ্টা করুন। | That did not work. Please try again. | |
| 83 | ncaDenied | এই কাজের অনুমতি আপনার নেই। | You are not allowed to do this. | |
| 84 | ncaDomain | ঠিকানাটি সরকারি ডোমেইনের নয়। | The address is not on an official domain. | |
| 85 | ncaMemoDup | এই স্মারক নম্বরের নোটিশ আগেই প্রকাশিত হয়েছে। | A notice with this memo number is already published. | |
| 86 | ncaBodyNotVerified | প্রতিষ্ঠানটি যাচাই হয়নি। | The body is not verified. | |
| 87 | ncaFixFields | চিহ্নিত ঘরগুলো ঠিক করুন। | Fix the marked fields. | |
| 88 | ncaEmpty | যাচাইয়ের জন্য কিছু নেই | Nothing to review | |
| 89 | ncaEmptyBody | নতুন নোটিশ এলে এখানে দেখা যাবে। | New notices will appear here. | |
| 90 | ncaMore | আরও দেখুন | Show more | |
| 91 | ncaReview | যাচাই করুন | Review | |
| 92 | ncaClose | বন্ধ রাখুন | Close | |
| 93 | ncaOpenSource | সরকারি পাতা খুলুন | Open the official page | |
| 94 | ncaFiles | ফাইল | Files | |
| 95 | ncaFile | ফাইল খুলুন | Open file | |
| 96 | ncaFound | পাতা থেকে পাওয়া শিরোনাম | Title found on the page | |
| 97 | ncaDraftMake | এআই খসড়া বানান | Make an AI draft | |
| 98 | ncaDraftChip | এআই খসড়া | AI draft | |
| 99 | ncaDraftCheck | অনুমোদনের আগে খসড়াটি সরকারি পাতার সঙ্গে মিলিয়ে দেখুন। | Check this draft against the official page before you approve it. | |
| 100 | ncaDraftDone | এআই খসড়া তৈরি হয়েছে। | The AI draft is ready. | |
| 101 | ncaDraftOff | এআই খসড়া এখন বন্ধ আছে। | AI drafts are switched off. | |
| 102 | ncaDraftFailed | এআই খসড়া বানানো যায়নি। নিজে লিখুন বা আবার চেষ্টা করুন। | No AI draft could be made. Write it yourself or try again. | |
| 103 | ncaOriginal | মূল লেখা | Original text | |
| 104 | ncaOriginalNone | মিলিয়ে দেখতে সরকারি পাতাটি খুলুন। | Open the official page to compare. | |
| 105 | ncaQuotes | খসড়া যেসব কথার ওপর দাঁড়িয়ে | Lines the draft rests on | |
| 106 | ncaAction | পাঠককে যা করতে হবে: {text} | What the reader must do: {text} | |
| 107 | ncaFlags | এগুলো ভালো করে দেখুন | Check these points | |
| 108 | ncaFlag_personal_list | এতে মানুষের নামের তালিকা আছে, তাই সারাংশ লেখা হয়নি। | This lists names of people, so no summary was written. | |
| 109 | ncaFlag_number_unsupported | সংখ্যাটি মূল লেখায় নেই: {value} | This number is not in the original: {value} | |
| 110 | ncaFlag_date_unsupported | তারিখটি মূল লেখায় নেই, তাই রাখা হয়নি: {value} | This date is not in the original, so it was left out: {value} | |
| 111 | ncaFlag_closes_differs | খসড়ার শেষ তারিখ পাতার তারিখের সঙ্গে মেলে না: {value} | The draft's closing date differs from the page: {value} | |
| 112 | ncaFlag_issued_differs | খসড়ার প্রকাশের তারিখ পাতার তারিখের সঙ্গে মেলে না: {value} | The draft's issue date differs from the page: {value} | |
| 113 | ncaFlag_claim_unsupported | এই কথাটি মূল লেখায় পাওয়া যায়নি: {value} | This was not found in the original: {value} | |
| 114 | ncaFlag_instruction_in_source | মূল লেখায় যন্ত্রের জন্য নির্দেশের মতো কথা আছে। | The original has text that reads like an instruction to a machine. | |
| 115 | ncaFlag_source_not_read | পাতার লেখা পড়া যায়নি, শুধু ফাইল থেকে খসড়া হয়েছে। | The page text could not be read. The draft is from the file only. | |
| 116 | ncaFlag_pdf_not_read | সঙ্গের ফাইলটি পড়া যায়নি। | The attached file could not be read. | |
| 117 | ncaDupTitle | আগে থেকে থাকতে পারে | May already exist | |
| 118 | ncaDup_same_page | একই পাতা | Same page | |
| 119 | ncaDup_same_page_other_source | অন্য সাইটে একই পাতা | Same page on another site | |
| 120 | ncaDup_same_memo | একই স্মারক নম্বর | Same memo number | |
| 121 | ncaDup_same_title | একই শিরোনাম | Same title | |
| 122 | ncaDupMark | এটি {ref} এর নকল | This duplicates {ref} | |
| 123 | ncaDupMarkBody | এই নোটিশ বাদ যাবে। এর লিংক আগের নোটিশের সাথে রাখা হবে। | This notice will be dropped. Its link will be kept with the earlier notice. | |
| 124 | ncaTitleBn | বাংলা শিরোনাম | Title in Bangla | |
| 125 | ncaSummaryBn | বাংলায় সহজ সারকথা | Plain summary in Bangla | |
| 126 | ncaTitleEn | ইংরেজি শিরোনাম | Title in English | |
| 127 | ncaSummaryEn | ইংরেজি সারকথা | Summary in English | |
| 128 | ncaSummaryHint | সরকারি পাতায় যা আছে শুধু তাই লিখুন। | Write only what the official page says. | |
| 129 | ncaKind | ধরন | Type | |
| 130 | ncaIssuer | কোন প্রতিষ্ঠান দিয়েছে | Issuing body | |
| 131 | ncaIssued | দেওয়ার তারিখ | Date of issue | |
| 132 | ncaCloses | শেষ তারিখ | Closing date | |
| 133 | ncaMemo | স্মারক নম্বর | Memo number | |
| 134 | ncaScope | কাদের জন্য | Who it is for | |
| 135 | ncaScope_national | সারা দেশ | Whole country | |
| 136 | ncaScope_constituency | বাছাই করা আসন | Chosen seats | |
| 137 | ncaScope_keep | যেমন আছে | Leave as it is | |
| 138 | ncaSeatSearch | আসন বা জেলার নাম লিখে খুঁজুন | Search by seat or district name | |
| 139 | ncaSeatRemove | {name} বাদ দিন | Remove {name} | |
| 140 | ncaSeatNone | কোনো আসন পাওয়া যায়নি। | No seat found. | |
| 141 | ncaApprove | অনুমোদন করে প্রকাশ করুন | Approve and publish | |
| 142 | ncaApproveBody | প্রকাশ করলে সবাই দেখতে পাবে। সরকারি পাতার সাথে মিলিয়ে দেখেছেন তো? | Everyone can see it once published. Have you compared it with the official page? | |
| 143 | ncaReason | বাদ দেওয়ার কারণ (অন্তত ৫ অক্ষর) | Reason for dropping (at least 5 letters) | |
| 145 | ncaRejectBody | এই নোটিশ বাদ যাবে এবং আবার আনা হবে না। | This notice will be dropped and not collected again. | |
| 146 | ncaApproved | প্রকাশ করা হয়েছে। | Published. | |
| 147 | ncaRejected | বাদ দেওয়া হয়েছে। | Dropped. | |

### `src/lib/strings/officeEvents.ts` (88)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 10 | aeoNav | এলাকার অনুষ্ঠান | Area events | |
| 12 | aeoLead | উদ্বোধন, ভিত্তিপ্রস্তর, গণশুনানি, ক্যাম্প বা সভার খবর এখানে লিখুন। প্রকাশ করলে এলাকার মানুষ দেখতে পাবেন। | Write down inaugurations, foundation stones, public hearings, camps and meetings here. Once published, people in the area can see them. | |
| 13 | aeoNew | নতুন অনুষ্ঠান | New event | |
| 14 | aeoEditTitle | অনুষ্ঠান বদলান | Change an event | |
| 15 | aeoKind | ধরন | Kind | |
| 16 | aeoKind_inauguration | উদ্বোধন | Inauguration | |
| 17 | aeoKind_foundation_stone | ভিত্তিপ্রস্তর | Foundation stone | |
| 18 | aeoKind_public_hearing | গণশুনানি | Public hearing | |
| 19 | aeoKind_camp | ক্যাম্প | Camp | |
| 20 | aeoKind_meeting | সভা | Meeting | |
| 21 | aeoKind_distribution | বিতরণ | Distribution | |
| 22 | aeoKind_other | অন্য কিছু | Other | |
| 23 | aeoName | অনুষ্ঠানের নাম (অন্তত ৫ অক্ষর) | Name of the event (at least 5 characters) | |
| 24 | aeoDesc | কী হবে | What will happen | |
| 25 | aeoStarts | শুরুর সময় | Starts | |
| 26 | aeoEnds | শেষের সময় | Ends | |
| 27 | aeoVenue | কোথায় হবে | Where | |
| 28 | aeoSource | খবরের উৎসের ওয়েব লিংক | Web link to the source of the news | |
| 29 | aeoProject | যে প্রকল্পের সঙ্গে যোগ আছে (প্রকল্প নম্বর) | Linked project (project number) | |
| 30 | aeoPublicWarn | প্রকাশ করলে নাম, সময় আর জায়গা সবাই দেখতে পাবে। ব্যক্তির ফোন নম্বর বা ঠিকানা লিখবেন না। | Once published, the name, time and place are public. Do not write a person's phone number or home address. | |
| 31 | aeoSaveDraft | খসড়া রাখুন | Keep as draft | |
| 32 | aeoPublish | প্রকাশ করুন | Publish | |
| 33 | aeoSave | সংরক্ষণ করুন | Save | |
| 34 | aeoSaved | অনুষ্ঠান রাখা হয়েছে | Event saved | |
| 35 | aeoPublished | অনুষ্ঠান প্রকাশ হয়েছে | Event published | |
| 36 | aeoSentToMp | সংসদ সদস্যের অনুমোদনের অপেক্ষায় আছে। অনুমোদন পেলে প্রকাশ হবে। | Waiting for the MP's approval. It is published once approved. | |
| 37 | aeoNameShort | নাম অন্তত ৫ অক্ষরে লিখুন। | Write a name of at least 5 characters. | |
| 38 | aeoStartsNeeded | শুরুর সময় দিন। | Give a start time. | |
| 39 | aeoEndsBefore | শেষের সময় শুরুর পরে হতে হবে। | The end time must be after the start. | |
| 40 | aeoSourceBad | লিংকটি ঠিক নয়। নিরাপদ ওয়েব ঠিকানার পুরোটা দিন। | That link is not valid. Give the full address starting with https. | |
| 41 | aeoNone | এই এলাকায় এখনও কোনো অনুষ্ঠান লেখা হয়নি | No event has been written for this area yet | |
| 42 | aeoListTitle | লেখা অনুষ্ঠান | Events written | |
| 43 | aeoStatus_draft | খসড়া | Draft | |
| 44 | aeoStatus_pending_approval | অনুমোদনের অপেক্ষায় | Waiting for approval | |
| 45 | aeoStatus_published | প্রকাশ হয়েছে | Published | |
| 46 | aeoStatus_cancelled | বাতিল হয়েছে | Cancelled | |
| 47 | aeoCancel | বাতিল করুন | Cancel the event | |
| 48 | aeoCancelWhy | বাতিলের কারণ (অন্তত ৫ অক্ষর, সবাই দেখবে) | Reason for cancelling (at least 5 characters, public) | |
| 49 | aeoCancelShort | কারণ অন্তত ৫ অক্ষরে লিখুন। | Write a reason of at least 5 characters. | |
| 50 | aeoCancelSend | বাতিল করে কারণ জানান | Cancel and give the reason | |
| 51 | aeoCancelled | অনুষ্ঠান বাতিল হয়েছে, কারণ সবাই দেখবে | Event cancelled; the reason is public | |
| 52 | aeoCancelReason | বাতিলের কারণ | Reason for cancelling | |
| 53 | aeoBackToDraft | খসড়ায় ফেরান | Back to draft | |
| 54 | aeoBackDone | অনুষ্ঠান খসড়ায় ফিরেছে | Event is a draft again | |
| 55 | aeoChange | বদলান | Change | |
| 56 | aeoCloseForm | বন্ধ করুন | Close | |
| 57 | aeoSample | নমুনা | Sample | |
| 58 | aeoRef | অনুষ্ঠান নম্বর | Event number | |
| 60 | plkTitle | কার কাজ আর কোথায় | Whose work and where | |
| 61 | plkLead | প্রকল্পের সঙ্গে সংসদ সদস্য, বাস্তবায়নকারী সংস্থা আর কাজের জায়গা জুড়ে দিন। জায়গা সবার সামনে মোটামুটি দেখানো হবে, ঠিক ঠিকানা নয়। | Link the project to an MP, an implementing body and a place. The place is shown only roughly to the public, never an exact address. | |
| 63 | plkRep | সংসদ সদস্য | MP | |
| 64 | plkRepNone | কেউ নয় | None | |
| 65 | plkBody | বাস্তবায়নকারী সংস্থা (তালিকার ছোট নাম) | Implementing body (short name in the list) | |
| 66 | plkBodyHint | শুধু যাচাই হওয়া সংস্থা দেখানো হয়। | Only verified bodies are shown. | |
| 67 | plkAgency | সংস্থার কোড (ইচ্ছে হলে) | Agency code (optional) | |
| 68 | plkKind | কাজের ধরন | Kind of work | |
| 69 | plkKindNone | ঠিক করা নেই | Not set | |
| 70 | plkPlace | জায়গার বর্ণনা (যেমন গ্রাম বা মোড়ের নাম) | Description of the place (for example a village or junction) | |
| 71 | plkLat | অক্ষাংশ (ইচ্ছে হলে) | Latitude (optional) | |
| 72 | plkLng | দ্রাঘিমাংশ (ইচ্ছে হলে) | Longitude (optional) | |
| 73 | plkLatLng | অক্ষাংশ আর দ্রাঘিমাংশ দুটোই দিন, নইলে দুটোই খালি রাখুন। | Give both latitude and longitude, or leave both empty. | |
| 74 | plkLatBad | সংখ্যাটি ঠিক নয়। | That number is not valid. | |
| 76 | plkSaved | যোগ রাখা হয়েছে | Links saved | |
| 77 | plkSentToMp | সংসদ সদস্যের অনুমোদনের অপেক্ষায় আছে। | Waiting for the MP's approval. | |
| 78 | plkNothing | কিছু বদলানো হয়নি। | Nothing was changed. | |
| 79 | plkKind_road | রাস্তা | Road | |
| 80 | plkKind_bridge | সেতু | Bridge | |
| 81 | plkKind_drainage | ড্রেন ও নালা | Drain | |
| 82 | plkKind_water_supply | পানি সরবরাহ | Water supply | |
| 83 | plkKind_sanitation | পয়ঃনিষ্কাশন | Sanitation | |
| 84 | plkKind_electricity | বিদ্যুৎ | Electricity | |
| 85 | plkKind_school | স্কুল | School | |
| 86 | plkKind_health | স্বাস্থ্যসেবা | Health care | |
| 87 | plkKind_market | বাজার | Market | |
| 88 | plkKind_embankment | বাঁধ | Embankment | |
| 89 | plkKind_religious_site | উপাসনার জায়গা | Place of worship | |
| 90 | plkKind_community_space | মানুষের জমায়েতের জায়গা | Community space | |
| 93 | apType_event | এলাকার অনুষ্ঠান | Area event | |
| 95 | apF_title | নাম | Name | |
| 96 | apF_description | বিবরণ | Description | |
| 99 | apF_venue_text | জায়গা | Place | |
| 100 | apF_source_url | উৎসের লিংক | Source link | |
| 101 | apF_project_ref | প্রকল্প নম্বর | Project number | |
| 103 | apF_implementing_body_slug | বাস্তবায়নকারী সংস্থা | Implementing body | |
| 104 | apF_agency_key | সংস্থার কোড | Agency code | |
| 106 | apF_location_text | জায়গার বর্ণনা | Description of the place | |
| 107 | apF_lat | অক্ষাংশ | Latitude | |
| 108 | apF_lng | দ্রাঘিমাংশ | Longitude | |

### `src/lib/strings/officeMedia.ts` (25)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 6 | omdTitle | ছবি ও ভিডিও | Photos and videos | |
| 7 | omdLoading | ছবি ও ভিডিও আনা হচ্ছে… | Loading photos and videos… | |
| 8 | omdError | ছবি ও ভিডিও আনা যায়নি। | Could not load the photos and videos. | |
| 9 | omdRetry | আবার চেষ্টা করুন | Try again | |
| 10 | omdEmpty | নাগরিক কোনো ছবি বা ভিডিও দেননি। | The citizen did not add any photo or video. | |
| 11 | omdLead | নাগরিকের দেওয়া ছবি ও ভিডিও। আপনি মঞ্জুর না করা পর্যন্ত এগুলো শুধু অফিসের কাছে থাকে। | Photos and videos from the citizen. They stay with the office only until you approve them. | |
| 12 | omdPending | দেখা বাকি | Not reviewed | |
| 13 | omdApproved | মঞ্জুর | Approved | |
| 14 | omdRejected | বাতিল | Rejected | |
| 15 | omdVisPrivate | গোপন | Private | |
| 16 | omdVisOffice | শুধু অফিস | Office only | |
| 17 | omdVisPublic | সবার জন্য | Public | |
| 18 | omdApproveOffice | অফিসের জন্য মঞ্জুর করুন | Approve for the office | |
| 19 | omdApprovePublic | সবার জন্য মঞ্জুর করুন | Approve for everyone | |
| 20 | omdReject | বাতিল করুন | Reject | |
| 21 | omdChecklistTitle | সবার সামনে দেখানোর আগে চারটি জিনিস মিলিয়ে নিন | Before showing it to everyone, check four things | |
| 22 | omdCkBystanders | চেনা যায় এমন পথচারী বা পাশের মানুষ নেই | No bystanders who can be recognised | |
| 23 | omdCkChildren | কোনো শিশু নেই | No children | |
| 24 | omdCkPlates | গাড়ির নম্বর প্লেট দেখা যায় না | No vehicle number plates visible | |
| 25 | omdCkSound | শব্দ ঠিক আছে, অথবা শব্দ নেই | The sound is acceptable, or there is none | |
| 26 | omdDone | সিদ্ধান্ত সংরক্ষিত হয়েছে | Decision saved | |
| 27 | omdFailed | সংরক্ষণ করা যায়নি। ফাইলটি পুরোপুরি জমা না হলে বা নিরাপত্তা পরীক্ষায় আটকালে মঞ্জুর করা যায় না। | Could not save. A file that has not finished uploading, or that failed the safety check, cannot be approved. | |
| 28 | omdNeedsChecklist | সবার জন্য মঞ্জুর করতে চারটি ঘরেই টিক দিন। | Tick all four boxes to approve for everyone. | |
| 29 | omdVideoLabel | ভিডিও {n} | Video {n} | |
| 30 | omdPhotoLabel | ছবি {n} | Photo {n} | |

### `src/lib/strings/publisher.ts` (72)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 4 | publisher.gpbTitle | দপ্তরের নোটিশ লেখার পাতা | Office notice workspace | |
| 5 | publisher.gpbNav | লেখার পাতার ভাগ | Workspace sections | |
| 6 | publisher.gpbNavList | নোটিশ | Notices | |
| 7 | publisher.gpbNavNew | নতুন নোটিশ | New notice | |
| 8 | publisher.gpbNavStats | হিসাব | Figures | |
| 9 | publisher.gpbNavTeam | আমার ভূমিকা | My role | |
| 10 | publisher.gpbNone | আপনি এখনও কোনো দপ্তরের হয়ে নোটিশ লিখতে পারেন না। | You cannot write notices for any office yet. | |
| 11 | publisher.gpbNoneBody | দপ্তরের আমন্ত্রণ পেলে আর যাচাই হলে এই পাতা কাজ করবে। | This page works after an office invites you and you are verified. | |
| 12 | publisher.gpbError | লোড করা যায়নি। আবার চেষ্টা করুন। | Could not load. Try again. | |
| 13 | publisher.gpbEmpty | এখানে কিছু নেই। | Nothing here. | |
| 14 | publisher.gpbDrafts | খসড়া | Drafts | |
| 15 | publisher.gpbWaiting | অনুমোদনের অপেক্ষায় | Waiting for approval | |
| 16 | publisher.gpbPublished | প্রকাশিত | Published | |
| 17 | publisher.gpbNoTitle | শিরোনাম নেই | No title | |
| 18 | publisher.gpbBody | দপ্তর | Office | |
| 19 | publisher.gpbKind | ধরন | Type | |
| 20 | publisher.gpbTitleBn | বাংলা শিরোনাম | Bangla title | |
| 21 | publisher.gpbTitleEn | ইংরেজি শিরোনাম | English title | |
| 22 | publisher.gpbSummaryBn | বাংলা সারাংশ | Bangla summary | |
| 23 | publisher.gpbSummaryEn | ইংরেজি সারাংশ | English summary | |
| 24 | publisher.gpbTextBn | পুরো লেখা (বাংলা) | Full text (Bangla) | |
| 25 | publisher.gpbTextEn | পুরো লেখা (ইংরেজি) | Full text (English) | |
| 26 | publisher.gpbScope | কাদের জন্য | Who it is for | |
| 27 | publisher.gpbScope_keep | যা আছে তাই থাকুক | Keep as it is | |
| 28 | publisher.gpbScope_national | সারা দেশ | The whole country | |
| 29 | publisher.gpbScope_constituency | বেছে নেওয়া আসন | Chosen seats | |
| 30 | publisher.gpbSeatSearch | আসনের নাম লিখে খুঁজুন | Search a seat by name | |
| 31 | publisher.gpbSeatNone | এই নামে কোনো আসন পাওয়া যায়নি। | No seat matches this name. | |
| 32 | publisher.gpbSeatRemove | {name} বাদ দিন | Remove {name} | |
| 33 | publisher.gpbIssued | জারির তারিখ | Date issued | |
| 34 | publisher.gpbCloses | শেষ তারিখ | Closing date | |
| 35 | publisher.gpbClosingNote | শেষ সময় নিয়ে ছোট কথা | Short note on the closing time | |
| 36 | publisher.gpbMemo | স্মারক নম্বর | Memo number | |
| 37 | publisher.gpbSource | সরকারি পাতার লিংক | Link to the official page | |
| 38 | publisher.gpbSourceHint | শুধু অনুমোদিত সরকারি ঠিকানা চলবে। | Only an allowed government address works. | |
| 39 | publisher.gpbFix | এই ঘরগুলো ঠিক করুন: | Fix these fields: | |
| 40 | publisher.gpbPreview | সবাই এভাবে দেখবে | How everyone will see it | |
| 41 | publisher.gpbSave | খসড়া রাখুন | Save draft | |
| 42 | publisher.gpbSaved | খসড়া রাখা হয়েছে। | Draft saved. | |
| 43 | publisher.gpbSubmit | অনুমোদনের জন্য পাঠান | Send for approval | |
| 44 | publisher.gpbPublish | প্রকাশ করুন | Publish | |
| 45 | publisher.gpbPublishBody | প্রকাশের পর লেখা বদলানো যায় না। শুধু ঠিক করা বা তুলে নেওয়া যায়। | After publishing, the text cannot be edited. It can only be corrected or withdrawn. | |
| 46 | publisher.gpbReturn | লেখকের কাছে ফেরত দিন | Return to the writer | |
| 47 | publisher.gpbWithdraw | নোটিশ তুলে নিন | Withdraw | |
| 48 | publisher.gpbWithdrawBody | পাতাটি থাকবে, আর কারণটি সবাই দেখবে। | The page stays, and everyone sees the reason. | |
| 49 | publisher.gpbCorrect | সংশোধন শুরু করুন | Start a correction | |
| 50 | publisher.gpbNote | কারণ বা মন্তব্য | Reason or note | |
| 51 | publisher.gpbNoteHint | তুলে নিতে অন্তত দশটি অক্ষর, অন্য কাজে অন্তত পাঁচটি। | At least ten letters to withdraw, five for the others. | |
| 52 | publisher.gpbDone | কাজটি হয়েছে। | Done. | |
| 53 | publisher.gpbFail | কাজটি হয়নি। আবার চেষ্টা করুন। | That did not work. Try again. | |
| 54 | publisher.gpbFailOwn | নিজের লেখা নিজে অনুমোদন করা যায় না। | You cannot approve your own writing. | |
| 55 | publisher.gpbFailMfa | এই কাজে দুই ধাপের সাইন ইন লাগে। | This needs two-step sign-in. | |
| 56 | publisher.gpbFailPerm | আপনার এই কাজের অনুমতি নেই। | You are not allowed to do this. | |
| 57 | publisher.gpbStatus | অবস্থা | Status | |
| 58 | publisher.gpbStatus_draft | খসড়া | Draft | |
| 61 | publisher.gpbStatus_withdrawn | তুলে নেওয়া | Withdrawn | |
| 62 | publisher.gpbReviewNote | ফেরতের মন্তব্য: | Note on return: | |
| 63 | publisher.gpbFiles | সঙ্গের ফাইল ও লিংক | Files and links | |
| 64 | publisher.gpbFileUpload | ফাইল দিন (পিডিএফ বা ছবি) | Add a file (PDF or picture) | |
| 65 | publisher.gpbLinkUrl | লিংক | Link | |
| 66 | publisher.gpbLinkAdd | লিংক যোগ করুন | Add link | |
| 67 | publisher.gpbRemove | সরান | Remove | |
| 68 | publisher.gpbRole | ভূমিকা: | Role: | |
| 69 | publisher.gpbRole_editor | লেখক | Writer | |
| 70 | publisher.gpbRole_approver | অনুমোদনকারী | Approver | |
| 71 | publisher.gpbRole_viewer | শুধু দেখা | View only | |
| 72 | publisher.gpbMember_pending | যাচাই বাকি | Waiting for verification | |
| 73 | publisher.gpbMember_active | চালু | Active | |
| 74 | publisher.gpbMember_suspended | স্থগিত | Suspended | |
| 75 | publisher.gpbTeamNote | সদস্য যোগ বা বাদ দেন প্রশাসক। | An administrator adds or removes members. | |
| 76 | publisher.gpbStatsNote | এগুলো সবার জন্য খোলা হিসাব। ছোট সংখ্যা লুকানো থাকে। | These figures are public. Small numbers are hidden. | |
| 77 | publisher.gpbStatsOpen | {name} দপ্তরের হিসাব দেখুন | See the figures of {name} | |

### `src/lib/strings/videoPlus.ts` (50)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 9 | vpRecord | এখনই ভিডিও করুন | Record a video now | |
| 10 | vpCamera | ফোনের ক্যামেরায় তুলুন | Use the phone's camera | |
| 11 | vpReviewAdd | ছবি বা ভিডিও যোগ করুন | Add a photo or video | |
| 12 | vpRemaining | আর {sec} সেকেন্ড বাকি | {sec} seconds left | |
| 13 | vpRecordLead | ফোনের ক্যামেরা দিয়ে এখানেই ছোট ভিডিও তুলুন। এতে ডেটা কম লাগে। | Use the phone's camera right here to make a short video. It uses less data. | |
| 14 | vpWithSound | শব্দ সহ রেকর্ড করুন | Record with sound | |
| 15 | vpSoundNote | শব্দ থাকলে আশেপাশের কথাও অফিস শুনতে পাবে। না চাইলে টিক দেবেন না। | With sound, the office can hear people nearby too. Leave this unticked if you do not want that. | |
| 16 | vpEstimate | প্রতি মিনিটে প্রায় {mb} এমবি ডেটা লাগে। | About {mb} MB of data for each minute. | |
| 17 | vpMaxLen | সর্বোচ্চ {sec} সেকেন্ড। সময় শেষ হলে নিজে থেকে থামবে। | At most {sec} seconds. It stops by itself when the time is up. | |
| 18 | vpOpening | ক্যামেরা খোলা হচ্ছে… | Opening the camera… | |
| 19 | vpStart | শুরু করুন | Start | |
| 20 | vpStop | থামান | Stop | |
| 21 | vpRetake | আবার তুলুন | Record again | |
| 22 | vpCancel | বাদ দিন | Discard | |
| 23 | vpRecording | রেকর্ড হচ্ছে… {sec} সেকেন্ড | Recording… {sec} seconds | |
| 24 | vpPreviewLabel | ক্যামেরার ছবি | Camera picture | |
| 25 | vpDenied | ক্যামেরা ব্যবহারের অনুমতি দেওয়া হয়নি। ব্রাউজারে অনুমতি দিন, অথবা ফোনের ক্যামেরায় তুলে ভিডিও যোগ করুন। | The camera was not allowed. Allow it in the browser, or add a video made with the phone's camera app. | |
| 26 | vpNoCamera | এই ফোনে ক্যামেরা পাওয়া যায়নি। ফোনের ক্যামেরায় তুলে ভিডিও যোগ করুন। | No camera was found on this phone. Add a video made with the phone's camera app. | |
| 27 | vpBusy | ক্যামেরা অন্য কাজে ব্যবহার হচ্ছে। সেটি বন্ধ করে আবার চেষ্টা করুন। | Another app is using the camera. Close it and try again. | |
| 28 | vpRecFailed | রেকর্ড করা গেল না। ফোনের ক্যামেরায় তুলে ভিডিও যোগ করুন। | The recording did not work. Add a video made with the phone's camera app. | |
| 29 | vpShrinkOffer | ভিডিওটি বড়, প্রায় {mb} এমবি। ছোট করে নিলে ডেটা কম লাগবে। | This video is big, about {mb} MB. Making it smaller uses less data. | |
| 30 | vpShrinkMust | ভিডিওটি {max} এমবির বেশি। পাঠাতে হলে আগে ছোট করে নিতে হবে। | This video is over {max} MB. It has to be made smaller before it can be sent. | |
| 31 | vpShrink | ছোট করুন | Make it smaller | |
| 32 | vpShrinkNote | ফোনেই ছোট করা হয়। ভিডিও যতক্ষণের, প্রায় ততক্ষণ লাগবে। পাতাটি খোলা রাখুন। আসল ভিডিও ফোনেই থাকবে। | It is done on the phone and takes about as long as the video. Keep this page open. The original stays on your phone. | |
| 33 | vpShrinking | ছোট করা হচ্ছে… {pct} শতাংশ | Making it smaller… {pct} percent | |
| 34 | vpShrinkStop | ছোট করা থামান | Stop making it smaller | |
| 35 | vpShrinkDone | ছোট করা হয়েছে: {from} এমবি থেকে {to} এমবি। | Made smaller: from {from} MB to {to} MB. | |
| 36 | vpShrinkBigger | ছোট করে লাভ হয়নি, তাই আসল ভিডিওটিই রাখা হলো। | Making it smaller did not help, so the original video is kept. | |
| 37 | vpSmallerCopy | ছোট করা কপিটি পাঠানো হবে। আসল ভিডিও আপনার ফোনেই থাকবে। | The smaller copy will be sent. The original video stays on your phone. | |
| 38 | vpShrinkFail | ছোট করা গেল না। অন্য ভিডিও দিন, অথবা কম সময়ের ভিডিও তুলুন। | It could not be made smaller. Choose another video, or record a shorter one. | |
| 39 | vpShrinkStalled | ছোট করা আটকে গেছে। আবার চেষ্টা করুন। | Making it smaller got stuck. Try again. | |
| 40 | vpShrinkNo | এই ফোনে ভিডিও ছোট করা যায় না। কম সময়ের ভিডিও দিন। | This phone cannot make a video smaller. Choose a shorter video. | |
| 41 | vpUploadingPct | ভিডিও পাঠানো হচ্ছে… {pct} শতাংশ | Sending the video… {pct} percent | |
| 42 | vpQueuedLater | ভিডিওটি এখন যায়নি। ফোনে রাখা আছে, নেট পেলে নিজে থেকে যাবে। | The video did not go yet. It is saved on this phone and will go by itself when there is signal. | |
| 43 | vpNotSaved | ভিডিওটি এখন যায়নি, আর ফোনে রাখার জায়গাও নেই। অফিসকে জানাতে পারেন যে আপনার কাছে ভিডিও আছে। | The video did not go, and there is no room to keep it on this phone. You can tell the office that you have a video. | |
| 44 | vpSavedWithReport | সমস্যাটির সঙ্গে ভিডিওটিও ফোনে রাখা হয়েছে। নেট পেলে দুটোই যাবে। | The video is saved on this phone with the report. Both will go when there is signal. | |
| 45 | vpVideoNotSaved | সমস্যাটি ফোনে রাখা হয়েছে, কিন্তু ভিডিও রাখার জায়গা নেই। ভিডিও ছাড়াই যাবে। | The report is saved on this phone, but there is no room for the video. It will go without the video. | |
| 46 | vpDailyLimit | আজকের জন্য ভিডিও পাঠানোর সীমা শেষ। কাল আবার পাঠাতে পারবেন। | You have sent the most videos allowed for today. You can send again tomorrow. | |
| 47 | vpSent | ভিডিও পাঠানো হয়েছে। | The video was sent. | |
| 48 | vpWithVideo | সঙ্গে {sec} সেকেন্ডের একটি ভিডিও আছে | A {sec} second video goes with it | |
| 49 | vpWaitingTitle | পাঠানো বাকি ভিডিও | Videos waiting to be sent | |
| 50 | vpWaitingLead | এই ভিডিওগুলো ফোনে রাখা আছে। নেট পেলে নিজে থেকে যাবে। | These videos are saved on this phone. They will go by themselves when there is signal. | |
| 51 | vpWaitingItem | {sec} সেকেন্ডের ভিডিও, সমস্যা নম্বর {ref} | {sec} second video, report number {ref} | |
| 52 | vpWaitingReport | {sec} সেকেন্ডের ভিডিও, সমস্যাটি যাওয়ার পর যাবে | {sec} second video, goes after the report is sent | |
| 53 | vpWaitingRefused | এই ভিডিও নেওয়া হয়নি। | This video was not accepted. | |
| 54 | vpSendNow | এখনই পাঠান | Send now | |
| 55 | vpRetry | আবার চেষ্টা করুন | Try again | |
| 56 | vpDiscard | ভিডিও বাদ দিন | Discard the video | |
| 57 | vpAddTitle | এই সমস্যায় ভিডিও যোগ করুন | Add a video to this report | |
| 58 | vpAddLead | আপনার পাঠানো সমস্যায় ছোট ভিডিও যোগ করতে পারেন। অফিস অনুমোদন করলে তবেই সবাই দেখবে। | You can add a short video to a report you sent. Everyone sees it only after the office approves it. | |

## Bangla written inside code (screens, AI prompt, parsers: some are matching words, not wording)

### `src/lib/ai/notice-draft.ts` (9)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 20 | PERSON_LIST_TEMPLATE | এই নোটিশে মানুষের নামের তালিকা আছে। তালিকাটি সরকারি ওয়েবসাইটে দেখুন। | This notice has a list that names people. See the list on the official site. | |
| 51 | LIST_TITLE | ফলাফল |  | |
| 51 | LIST_TITLE | মেধা\s*তালিকা |  | |
| 51 | LIST_TITLE | উপকারভোগী |  | |
| 51 | LIST_TITLE | ভাতাভোগী |  | |
| 51 | LIST_TITLE | সুবিধাভোগী |  | |
| 51 | LIST_TITLE | নির্বাচিত\s*(প্রার্থী\|ব্যক্তি) |  | |
| 51 | LIST_TITLE | খেলাপি |  | |
| 60 | INSTRUCTION | আগের (সব )?নির্দেশ(না)? (বাদ\|ভুলে\|অমান্য) |  | |

### `src/lib/ai/prompts/index.ts` (1)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 129 | NOTICE_SUMMARY_V1.system | Plain everyday Bangla (চলিত). Never add a number, date, place, fee or promise that is not written in the notice. Never name a private person. |  | |

### `src/lib/helper/pagehelp.ts` (22)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 27 | GUIDES./notices | নোটিশ বোর্ড | Notice board | |
| 27 | GUIDES./notices | সরকারি অফিসের নোটিশ এখানে সহজ ভাষায় পড়া যায়। | Read government notices here in plain words. | |
| 28 | GUIDES./notices | ধরন বা সময় বেছে তালিকা ছোট করুন। | Pick a type or period to narrow the list. | |
| 28 | GUIDES./notices | একটি নোটিশ খুলে মূল সরকারি পাতার লিংক দেখুন। | Open a notice to find the link to the official page. | |
| 29 | GUIDES./notices | কাজ করার আগে মূল সরকারি পাতা মিলিয়ে দেখুন। | Check the official page before you act. | |
| 30 | GUIDES./gov | মন্ত্রণালয় ও দপ্তর | Ministries and offices | |
| 30 | GUIDES./gov | সরকারি দপ্তর, তাদের নোটিশ আর হিসাব এখানে দেখা যায়। | See government offices, their notices and figures here. | |
| 31 | GUIDES./gov | তালিকা থেকে একটি দপ্তর বেছে নিন। | Pick an office from the list. | |
| 31 | GUIDES./gov | উপরের ট্যাব থেকে নোটিশ, হিসাব বা মানুষ দেখুন। | Use the tabs for notices, figures or people. | |
| 32 | GUIDES./notices/area | এলাকার নোটিশ বোর্ড | Area notice board | |
| 32 | GUIDES./notices/area | এলাকার ঘোষণা, সতর্কবার্তা আর সরকারি নোটিশ এখানে এক সঙ্গে। | Your area's announcements, alerts and government notices are here together. | |
| 33 | GUIDES./notices/area | ভাগ ধরে নিচে নামুন। | Scroll through the sections. | |
| 33 | GUIDES./notices/area | দেয়ালে লাগাতে ছাপানোর পাতা খুলুন। | Open the print page to pin it on a wall. | |
| 34 | GUIDES./print/board | বোর্ড ছাপানো | Print the board | |
| 34 | GUIDES./print/board | এলাকার সাম্প্রতিক খবর কাগজে ছাপানো যায়। | Print the latest news of the area on paper. | |
| 35 | GUIDES./print/board | ছাপার বোতামে চাপুন। | Press the print button. | |
| 36 | GUIDES./publish | দপ্তরের নোটিশ লেখা | Writing office notices | |
| 36 | GUIDES./publish | যাচাই করা দপ্তরের মানুষ এখানে নোটিশ লেখেন। | People of a verified office write notices here. | |
| 37 | GUIDES./publish | নতুন নোটিশ লিখে খসড়া রাখুন। | Write a new notice and save the draft. | |
| 37 | GUIDES./publish | অনুমোদনের জন্য পাঠান। অন্য একজন প্রকাশ করবেন। | Send it for approval. A second person publishes it. | |
| 38 | GUIDES./print/notice | নোটিশ ছাপানো | Print a notice | |
| 38 | GUIDES./print/notice | এখান থেকে একটি নোটিশ কাগজে ছাপানো যায়। | Print one notice on paper from here. | |

### `src/lib/ingest/notice-candidates.ts` (36)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 35 | D | [0-9০-৯] |  | |
| 39 | MEMO_LABELLED | (?:memo\s*(?:no\|number)\|স্মারক\s*(?:নং\|নম্বর))\s*[.:：ঃ-]*\s*([A-Za-z\u0980-\u09ff0-9]+(?:[./-][A-Za-z\u0980-\u09ff0-9]+){2,12}) |  | |
| 67 | MONTHS.জানুয়ারি | জানুয়ারি |  | |
| 67 | MONTHS.জানুয়ারী | জানুয়ারী |  | |
| 67 | MONTHS.ফেব্রুয়ারি | ফেব্রুয়ারি |  | |
| 67 | MONTHS.ফেব্রুয়ারী | ফেব্রুয়ারী |  | |
| 67 | MONTHS.মার্চ | মার্চ |  | |
| 67 | MONTHS.এপ্রিল | এপ্রিল |  | |
| 67 | MONTHS.মে | মে |  | |
| 67 | MONTHS.জুন | জুন |  | |
| 67 | MONTHS.জুলাই | জুলাই |  | |
| 67 | MONTHS.আগস্ট | আগস্ট |  | |
| 67 | MONTHS.অগাস্ট | অগাস্ট |  | |
| 68 | MONTHS.সেপ্টেম্বর | সেপ্টেম্বর |  | |
| 68 | MONTHS.অক্টোবর | অক্টোবর |  | |
| 68 | MONTHS.নভেম্বর | নভেম্বর |  | |
| 68 | MONTHS.ডিসেম্বর | ডিসেম্বর |  | |
| 84 | DATE_PATTERNS | (?<!\\d)(\\d{1,2})(?:st\|nd\|rd\|th\|শে\|ই\|লা\|রা\|ঠা)?[\\s,.-]+(${MONTH_ALT})[\\s,.-]+(\\d{4})(?!\\d) |  | |
| 113 | KIND_WORDS | গেজেট |  | |
| 114 | KIND_WORDS | দরপত্র |  | |
| 114 | KIND_WORDS | টেন্ডার |  | |
| 115 | KIND_WORDS | নিলাম |  | |
| 116 | KIND_WORDS | গণশুনানি |  | |
| 116 | KIND_WORDS | গণ শুনানি |  | |
| 117 | KIND_WORDS | ফলাফল |  | |
| 118 | KIND_WORDS | ভর্তি |  | |
| 118 | KIND_WORDS | বৃত্তি |  | |
| 119 | KIND_WORDS | নিয়োগ বিজ্ঞপ্তি |  | |
| 119 | KIND_WORDS | চাকরি |  | |
| 119 | KIND_WORDS | জনবল নিয়োগ |  | |
| 120 | KIND_WORDS | প্রেস বিজ্ঞপ্তি |  | |
| 120 | KIND_WORDS | সংবাদ বিজ্ঞপ্তি |  | |
| 121 | KIND_WORDS | পরিপত্র |  | |
| 122 | KIND_WORDS | অফিস আদেশ |  | |
| 122 | KIND_WORDS | প্রজ্ঞাপন |  | |
| 123 | KIND_WORDS | সচেতনতা |  | |

### `src/lib/mp-works-read.ts` (1)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 14 | data.name_bn | নমুনা সংসদ সদস্য |  | |

### `src/lib/notices-public.ts` (2)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 170 | description | সরকারি নোটিশ, প্রতিটির সঙ্গে মূল উৎসের লিংক। |  | |
| 184 |  | জনকথা: সরকারি নোটিশ |  | |

### `src/lib/search-api.ts` (1)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 7 | NOTICE_HIT_LABEL | সরকারি নোটিশ | Government notice | |

## Demo samples (invented sample content, shown only in demo mode)

### `src/lib/demo-sim.ts` (1)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 47 | caption | নমুনা ভিডিও | Sample video | |

### `src/lib/demo/gov.ts` (3)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 8 | DEMO_BODIES.name_bn | নমুনা মন্ত্রণালয় |  | |
| 9 | DEMO_BODIES.name_bn | নমুনা অধিদপ্তর |  | |
| 13 | DEMO_HOLDERS.name_bn | নমুনা ব্যক্তি |  | |

### `src/lib/demo/mp-works.ts` (7)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 7 | work.location_text | নমুনা এলাকা |  | |
| 13 | works.ongoing | নমুনা রাস্তার কাজ |  | |
| 14 | works.upcoming | নমুনা ড্রেনের কাজ |  | |
| 15 | works.recently_completed | নমুনা স্কুল মেরামত |  | |
| 16 | works.upcoming_events.title | নমুনা গণশুনানি |  | |
| 16 | works.upcoming_events.venue_text | নমুনা মিলনায়তন |  | |
| 18 | steps.title | নমুনা ইট বিছানো |  | |

### `src/lib/demo/notices.ts` (14)

- [ ] Reviewed

| Line | Key | Bangla | English | Better Bangla |
|---|---|---|---|---|
| 5 | ISSUER.issuer_name_bn | নমুনা মন্ত্রণালয় |  | |
| 17 | DEMO_GOV_NOTICES | নমুনা: বর্ষায় পানি ফুটিয়ে পান করুন | Sample: boil drinking water in the rains | |
| 18 | DEMO_GOV_NOTICES | এটি উদাহরণের জন্য লেখা নোটিশ। কোনো সরকারি দপ্তর এটি দেয়নি। | An example notice. No government office issued it. | |
| 19 | DEMO_GOV_NOTICES | নমুনা: স্বেচ্ছাসেবক নেওয়া হবে | Sample: volunteers wanted | |
| 20 | DEMO_GOV_NOTICES | উদাহরণের নোটিশ। আবেদন করার মতো কোনো পদ আসলে নেই। | An example notice. There is no real post to apply for. | |
| 21 | DEMO_GOV_NOTICES | নমুনা: সেবা কেন্দ্রের সময় বদল | Sample: service centre hours change | |
| 22 | DEMO_GOV_NOTICES | উদাহরণের নোটিশ। একটি কল্পিত এলাকার কল্পিত সেবা কেন্দ্র। | An example notice about an invented centre in an invented area. | |
| 29 | demoNoticeDetail.areas.constituency_name_bn | নমুনা আসন |  | |
| 42 | demoAreaBoard | নমুনা: আজ রাতে বিদ্যুৎ থাকবে না | Sample: no electricity tonight | |
| 42 | demoAreaBoard | উদাহরণের সতর্কবার্তা। | An example alert. | |
| 43 | demoAreaBoard | নমুনা: অফিসে দেখা করার দিন | Sample: office visiting day | |
| 43 | demoAreaBoard | উদাহরণের বার্তা। আসলে কোনো দিন ঠিক নেই। | An example message. No real day is fixed. | |
| 44 | demoAreaBoard | নমুনা: মতবিনিময় সভা | Sample: open meeting | |
| 44 | demoAreaBoard | উদাহরণের সভা। | An example meeting. | |
