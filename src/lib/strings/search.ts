import { pair } from "./pair";

/** WP 17 (b): results from the server-side search over every public record. */
export const search = pair(
  {
    ssTitle: "পুরো তালিকা থেকে খোঁজার ফল",
    ssLead: "যা এখনো আনা হয়নি, এমন লেখাও এখানে আসে। শুধু সবার জন্য খোলা লেখা খোঁজা হয়।",
    ssLoading: "খোঁজা হচ্ছে…",
    ssError: "পুরো তালিকায় এখন খোঁজা যায়নি। উপরের তালিকা থেকে খুঁজে দেখুন।",
    ssNone: "পুরো তালিকায় কিছু পাওয়া যায়নি।",
    ssKindIssue: "সমস্যা",
    ssKindIdea: "ধারণা",
    ssKindQuestion: "প্রশ্ন",
    ssKindAnnouncement: "ঘোষণা",
    ssKindProject: "প্রকল্প",
  },
  {
    ssTitle: "Results from the whole record",
    ssLead: "This also finds items that have not been loaded yet. Only items open to everyone are searched.",
    ssLoading: "Searching…",
    ssError: "The whole record could not be searched just now. Try the list above.",
    ssNone: "Nothing found in the whole record.",
    ssKindIssue: "Problem",
    ssKindIdea: "Idea",
    ssKindQuestion: "Question",
    ssKindAnnouncement: "Announcement",
    ssKindProject: "Project",
  },
);
