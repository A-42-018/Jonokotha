import { pair } from "./pair";

/** "Continue with Google / Facebook" on the sign-in page, the divider to the email code, and the messages when a provider is off or the return trip fails. */
export const socialLogin = pair(
  {
    slGoogle: "গুগল অ্যাকাউন্ট দিয়ে চালিয়ে যান",
    slFacebook: "ফেসবুক অ্যাকাউন্ট দিয়ে চালিয়ে যান",
    slGoogleName: "গুগল",
    slFacebookName: "ফেসবুক",
    slOr: "অথবা ইমেইলে কোড নিন",
    slOff: "{provider} দিয়ে সাইন ইন এখনো চালু হয়নি। নিচে ইমেইলে কোড নিয়ে সাইন ইন করুন।",
    slFailed: "সাইন ইন শেষ হয়নি। আবার চেষ্টা করুন, না হলে ইমেইলে কোড নিন।",
    slNote: "আমরা শুধু আপনার নাম ও ইমেইল পাই। আপনার হয়ে কিছু পোস্ট করি না।",
  },
  {
    slGoogle: "Continue with Google",
    slFacebook: "Continue with Facebook",
    slGoogleName: "Google",
    slFacebookName: "Facebook",
    slOr: "or get a code by email",
    slOff: "Signing in with {provider} is not switched on yet. Use the email code below.",
    slFailed: "Sign-in did not finish. Please try again, or use the email code.",
    slNote: "We only receive your name and email. We never post anything for you.",
  },
);
