interface NoticeBrand {
  name: string;
  canvas: string;
  surface: string;
  ink: string;
  accent: string;
  logo?: string;
  display?: 'serif' | 'italic';
}

type NoticeBlock = string | { label: string; value: string } | { label: string; href: string };

export function renderNoticeHtml(brand: NoticeBrand, content: {
  heading: string;
  language?: string;
  blocks: readonly NoticeBlock[];
}): string;
