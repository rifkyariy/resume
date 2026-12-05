// 作品集数据（双语）。5 大板块 → 点击展开作品详情。
// 纯数据驱动：增删板块 / 作品只改本文件，Works.jsx 仅负责渲染。
//
// 板块字段：
//   id        唯一标识（用于 framer layoutId 共享元素动画）
//   no        编号 '01'…'05'
//   title     板块标题
//   tagline   索引行右侧一句话
//   items[]   扁平作品列表：{ name, meta?, tags?, link? }
//             点击 item 弹出全屏详情，可补充可选媒体/文案字段：
//             { image?, video?, year?, desc? }（缺省时媒体用占位、简介回退 meta/标签）
//   groups[]  分组作品（与 items 二选一）：{ heading, items: string[] }
//   awards[]  奖项 chip（可选）
//   footer    底部技术/备注一行（可选）

export interface WorkListItem {
  name: string
  meta?: string
  tags?: string[]
  link?: string
  slug?: string
}

export interface WorkGroup {
  heading: string
  items: string[]
}

export interface WorkSection {
  id: string
  no: string
  title: string
  tagline: string
  items?: WorkListItem[]
  groups?: WorkGroup[]
  awards?: string[]
  footer?: string
}

export interface WorksLang {
  title: string
  closeLabel: string
  openLabel: string
  hint: string
  awardsLabel: string
  visitLabel: string
  detailPlaceholder: string
  phImageLabel: string
  phButtonLabel: string
  countLabel: (n: number) => string
  sections: WorkSection[]
}

export const WORKS: Record<'zh' | 'en', WorksLang> = {
  zh: {
    title: 'Works',
    closeLabel: '返回',
    openLabel: '展开作品',
    hint: '继续下滑',
    awardsLabel: '获奖',
    visitLabel: '访问作品',
    detailPlaceholder: '你的作品介绍',
    phImageLabel: '图片 / 视频',
    phButtonLabel: '跳转按钮',
    countLabel: (n) => `${n} 件作品`,
    sections: [
      {
        id: 'swe', no: '01', title: 'Software Engineer Works', tagline: 'Products shipped at work',
        items: [
          { name: 'Realtime Dashboard', meta: 'Frontend · 2025', tags: ['React', 'TypeScript'], slug: 'swe-dashboard' },
          { name: 'Payments API', meta: 'Backend · 2024', tags: ['Go', 'Postgres'], slug: 'swe-payments' },
          { name: 'Design System', meta: 'Frontend · 2024', tags: ['React', 'Storybook'], slug: 'swe-design-system' },
        ],
      },
      {
        id: 'research', no: '02', title: 'Research', tagline: 'AI research at NTUST',
        items: [
          { name: 'Vision-Language Grounding', meta: 'Paper draft · 2026', tags: ['PyTorch', 'VLM'], slug: 'research-vlm' },
          { name: 'Efficient On-device LLMs', meta: 'Experiment · 2025', tags: ['Core ML', 'Quantization'], slug: 'research-ondevice' },
        ],
      },
      {
        id: 'personal', no: '03', title: 'Personal Projects', tagline: 'Things I build for fun',
        items: [
          { name: 'Swift Student Challenge Playground', meta: 'iOS · Winner', tags: ['SwiftUI'], slug: 'personal-ssc' },
          { name: 'Concert Setlist Tracker', meta: 'iOS app', tags: ['SwiftUI', 'CloudKit'], slug: 'personal-setlist' },
          { name: 'This 3D Résumé', meta: 'Web', tags: ['Three.js', 'React'], slug: 'personal-resume' },
        ],
      },
      {
        id: 'writing', no: '04', title: 'Writings', tagline: 'Notes and articles',
        items: [
          { name: 'Shipping a Comic-Book Shader in Three.js', meta: 'Article · 2026', slug: 'writing-comic-shader' },
          { name: 'What I Learned Winning the Swift Student Challenge Twice', meta: 'Article · 2025', slug: 'writing-ssc' },
          { name: 'Notes on Running LLMs On-device', meta: 'Notes · 2025', slug: 'writing-llm-notes' },
        ],
      },
    ],

  },
  en: {
    title: 'Works',
    closeLabel: 'Back',
    openLabel: 'Explore',
    hint: 'Keep scrolling',
    awardsLabel: 'Awards',
    visitLabel: 'Visit site',
    detailPlaceholder: 'Your work description',
    phImageLabel: 'Image / Video',
    phButtonLabel: 'Link button',
    countLabel: (n) => `${n} works`,
    sections: [
      {
        id: 'swe', no: '01', title: 'Software Engineer Works', tagline: 'Products shipped at work',
        items: [
          { name: 'Realtime Dashboard', meta: 'Frontend · 2025', tags: ['React', 'TypeScript'], slug: 'swe-dashboard' },
          { name: 'Payments API', meta: 'Backend · 2024', tags: ['Go', 'Postgres'], slug: 'swe-payments' },
          { name: 'Design System', meta: 'Frontend · 2024', tags: ['React', 'Storybook'], slug: 'swe-design-system' },
        ],
      },
      {
        id: 'research', no: '02', title: 'Research', tagline: 'AI research at NTUST',
        items: [
          { name: 'Vision-Language Grounding', meta: 'Paper draft · 2026', tags: ['PyTorch', 'VLM'], slug: 'research-vlm' },
          { name: 'Efficient On-device LLMs', meta: 'Experiment · 2025', tags: ['Core ML', 'Quantization'], slug: 'research-ondevice' },
        ],
      },
      {
        id: 'personal', no: '03', title: 'Personal Projects', tagline: 'Things I build for fun',
        items: [
          { name: 'Swift Student Challenge Playground', meta: 'iOS · Winner', tags: ['SwiftUI'], slug: 'personal-ssc' },
          { name: 'Concert Setlist Tracker', meta: 'iOS app', tags: ['SwiftUI', 'CloudKit'], slug: 'personal-setlist' },
          { name: 'This 3D Résumé', meta: 'Web', tags: ['Three.js', 'React'], slug: 'personal-resume' },
        ],
      },
      {
        id: 'writing', no: '04', title: 'Writings', tagline: 'Notes and articles',
        items: [
          { name: 'Shipping a Comic-Book Shader in Three.js', meta: 'Article · 2026', slug: 'writing-comic-shader' },
          { name: 'What I Learned Winning the Swift Student Challenge Twice', meta: 'Article · 2025', slug: 'writing-ssc' },
          { name: 'Notes on Running LLMs On-device', meta: 'Notes · 2025', slug: 'writing-llm-notes' },
        ],
      },
    ],

  },
}

// 板块配图（横向画廊每张卡片左侧的整高封面）。放到 public/works/covers/ 下。
// 缺图时左栏用大编号渐变占位，放入图片后自动点亮。
export const SECTION_COVERS: Record<string, string> = {
  // placeholder covers (plain colours) reused for the new sections; replace the files to add real art
  swe: `${import.meta.env.BASE_URL}works/covers/ad.jpg`,
  research: `${import.meta.env.BASE_URL}works/covers/maker.jpg`,
  personal: `${import.meta.env.BASE_URL}works/covers/product.jpg`,
  writing: `${import.meta.env.BASE_URL}works/covers/graphics.jpg`,
}

// 统计一个板块的作品数（items 或 groups 求和），用于索引行 hover 显示
export function sectionCount(section: WorkSection): number {
  if (section.items) return section.items.length
  if (section.groups) return section.groups.reduce((n, g) => n + g.items.length, 0)
  return 0
}
