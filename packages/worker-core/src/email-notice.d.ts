interface NoticeBrand {
  name: string;
  canvas: string;
  surface: string;
  ink: string;
  accent: string;
  logo?: string;
  display?: 'serif' | 'italic';
}

type NoticeBlock = string | { label: string; value: string } | { label: string; href: string; primary?: boolean };

export function renderNoticeHtml(brand: NoticeBrand, content: {
  heading: string;
  language?: string;
  blocks: readonly NoticeBlock[];
}): string;

export function renderSignInEmail(brand: NoticeBrand, content: {
  heading: string;
  href: string;
  label: string;
  note: string;
  language?: string;
}): { text: string; html: string };
