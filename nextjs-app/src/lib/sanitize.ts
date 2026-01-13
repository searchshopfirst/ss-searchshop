import DOMPurify from 'isomorphic-dompurify';

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'em', 'u', 'b', 'i', 'a', 'ul', 'ol', 'li',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code',
  'img', 'span', 'div', 'table', 'thead', 'tbody', 'tr', 'td', 'th',
  'hr', 'sup', 'sub', 'figure', 'figcaption'
];

const ALLOWED_ATTR = [
  'href', 'src', 'alt', 'title', 'class', 'id', 'target', 'rel',
  'width', 'height', 'style', 'data-testid'
];

export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return '';
  
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: true,
    ADD_ATTR: ['target'],
  });
}

export function normalizeArticleContent(html: string | null | undefined): string {
  if (!html) return '';
  
  let content = html;
  
  content = content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  
  for (let pass = 0; pass < 3; pass++) {
    content = content.replace(/\s+style\s*=\s*"[^"]*"/gi, '');
    content = content.replace(/\s+style\s*=\s*'[^']*'/gi, '');
    content = content.replace(/\s+class\s*=\s*"[^"]*"/gi, '');
    content = content.replace(/\s+class\s*=\s*'[^']*'/gi, '');
  }
  
  content = content.replace(/\s*(paraid|paraeid|aria-level|role|dir)="[^"]*"/gi, '');
  
  content = content.replace(/<span[^>]*>\s*<br\s*\/?>\s*<\/span>/gi, '');
  content = content.replace(/<p[^>]*>\s*<span[^>]*>\s*<br\s*\/?>\s*<\/span>\s*<\/p>/gi, '');
  content = content.replace(/<p[^>]*>\s*<br\s*\/?>\s*<\/p>/gi, '');
  
  content = content.replace(/<div[^>]*>\s*<\/div>/gi, '');
  content = content.replace(/<span[^>]*>\s*<\/span>/gi, '');
  content = content.replace(/<p[^>]*>\s*<\/p>/gi, '');
  
  content = content.replace(/<div>(\s*<p>)/gi, '$1');
  content = content.replace(/(<\/p>\s*)<\/div>/gi, '$1');
  
  content = content.replace(/<span>([^<]*)<\/span>/gi, '$1');
  
  content = content.replace(/(<br\s*\/?>\s*){2,}/gi, '<br>');
  
  content = content.replace(/<(h[1-6])([^>]*)>([\s\S]*?)<\/\1>/gi, (match, tag, attrs, inner) => {
    let cleanInner = inner.replace(/<\/?u>/gi, '');
    
    if (cleanInner === cleanInner.toUpperCase() && cleanInner.length > 10) {
      cleanInner = cleanInner
        .toLowerCase()
        .split(' ')
        .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
    }
    return `<${tag}${attrs}>${cleanInner}</${tag}>`;
  });
  
  content = content.replace(/&nbsp;/gi, ' ');
  
  content = content.replace(/\n\s*\n\s*\n/g, '\n\n');
  
  return DOMPurify.sanitize(content, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel', 'width', 'height', 'data-testid'],
    ALLOW_DATA_ATTR: true,
    ADD_ATTR: ['target'],
  });
}

export function sanitizeAdHtml(html: string | null | undefined): string {
  if (!html) return '';
  
  return DOMPurify.sanitize(html, {
    ADD_TAGS: ['iframe', 'script', 'noscript'],
    ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'async', 'defer'],
    ALLOW_DATA_ATTR: true,
  });
}

export function sanitizeVideoEmbed(html: string | null | undefined): string {
  if (!html) return '';
  
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['iframe', 'video', 'source', 'embed', 'object', 'param'],
    ALLOWED_ATTR: [
      'src', 'width', 'height', 'frameborder', 'allow', 'allowfullscreen',
      'autoplay', 'controls', 'loop', 'muted', 'poster', 'preload', 'type',
      'name', 'value', 'data', 'class', 'id', 'style', 'title'
    ],
  });
}
