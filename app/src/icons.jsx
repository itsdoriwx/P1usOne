const I = ({ d, size = 20, fill = 'none', sw = 1.8, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d ? <path d={d} /> : children}
  </svg>
)

export const Back = (p) => <I {...p} d="M19 12H5M11 6l-6 6 6 6" />
export const Arrow = (p) => <I {...p} d="M5 12h14M13 6l6 6-6 6" />
export const Close = (p) => <I {...p} d="M6 6l12 12M18 6L6 18" />
export const Check = (p) => <I {...p} d="M5 12.5l4.5 4.5L19 7.5" />
export const Plus = (p) => <I {...p} d="M12 5v14M5 12h14" />
export const Minus = (p) => <I {...p} d="M5 12h14" />
export const Pencil = (p) => <I {...p} d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
export const Send = (p) => <I {...p} d="M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z" />
export const Clock = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></I>
export const Pin = (p) => <I {...p}><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></I>
export const Ticket = (p) => <I {...p} d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V8zM9 6v12" />
export const Spark = (p) => <I {...p} d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6z" />
export const People = (p) => <I {...p}><circle cx="9" cy="8" r="3.2" /><path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14c2.6 0 4.5 1.5 5 4" /></I>
export const User = (p) => <I {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" /></I>
export const Chat = (p) => <I {...p} d="M4 5h16v11H9l-5 4V5z" />
export const Compass = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" /></I>
export const Calendar = (p) => <I {...p}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></I>
export const MapI = (p) => <I {...p} d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14" />
export const List = (p) => <I {...p} d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
export const Sliders = (p) => <I {...p} d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" />
export const Logout = (p) => <I {...p} d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
export const Camera = (p) => <I {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4V8z" /><circle cx="12" cy="13" r="3.5" /></I>
export const Google = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)
export const Headphones = (p) => <I {...p}><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="14" width="5" height="7" rx="2" /><rect x="16" y="14" width="5" height="7" rx="2" /></I>
export const Smile = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c1.8 2 5.2 2 7 0M9 9.5h.01M15 9.5h.01" /></I>
export const Cup = (p) => <I {...p}><path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8zM16 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2" /></I>
export const Music = (p) => <I {...p}><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></I>
export const Glass = (p) => <I {...p} d="M7 3h10l-1 8a4 4 0 0 1-8 0L7 3zM12 15v6M8.5 21h7M7.5 7h9" />
export const Door = (p) => <I {...p}><path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18" /><circle cx="15" cy="12.5" r="1" /></I>
export const Moon = (p) => <I {...p} d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
export const Bell = (p) => <I {...p} d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2zM10 21h4" />
export const Lock = (p) => <I {...p}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></I>
export const Eye = (p) => <I {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></I>
export const Card = (p) => <I {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></I>
export const Help = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.3 2.1-2.3 3.6M12 17h.01" /></I>
export const Doc = (p) => <I {...p} d="M6 3h8l4 4v14H6V3zM14 3v4h4M9 12h6M9 16h6" />
export const Globe = (p) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.8 3.5 5.8 3.5 9s-1 6.2-3.5 9c-2.5-2.8-3.5-5.8-3.5-9s1-6.2 3.5-9z" /></I>
export const Wallet = (p) => <I {...p} d="M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1V7zM4 7l12-3v3M16 13h.01" />
export const Locate = (p) => <I {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /></I>
export const Star = (p) => <I {...p} fill="currentColor" sw={0} d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.5l-5.3 3 1.1-5.9-4.4-4.1 6-.8z" />
export const Search = (p) => <I {...p}><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></I>
export const Sun = (p) => <I {...p}><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></I>
