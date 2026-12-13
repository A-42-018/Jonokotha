import type { ReactNode } from "react";

function Svg({ children, className = "size-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false" className={className}>
      {children}
    </svg>
  );
}

export const HomeIcon = () => <Svg><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></Svg>;
export const AreaIcon = () => <Svg><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>;
export const IdeaIcon = () => <Svg><path d="M9 18h6" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" /></Svg>;
export const PersonIcon = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" /></Svg>;
export const PlusIcon = () => <Svg className="size-7"><path d="M12 5v14M5 12h14" /></Svg>;
export const BellIcon = () => <Svg><path d="M6 17V11a6 6 0 1 1 12 0v6l1.5 2h-15L6 17Z" /><path d="M10 21h4" /></Svg>;

// Icons for the jobs in the staff bottom bar.
export const BoardIcon = () => <Svg><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></Svg>;
export const ListIcon = () => <Svg><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></Svg>;
export const ChatIcon = () => <Svg><path d="M4 5h16v11H9l-5 4Z" /></Svg>;
export const ShieldIcon = () => <Svg><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z" /><path d="m9 12 2 2 4-4" /></Svg>;
export const FlagIcon = () => <Svg><path d="M5 21V4h11l-2 4 2 4H5" /></Svg>;
export const PeopleIcon = () => <Svg><circle cx="9" cy="8" r="3.5" /><path d="M3 20c.6-3.5 3-5 6-5s5.4 1.5 6 5M16 5a3 3 0 0 1 0 6M18 15c1.8.6 2.8 2 3 4" /></Svg>;
export const PenIcon = () => <Svg><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3" /></Svg>;
