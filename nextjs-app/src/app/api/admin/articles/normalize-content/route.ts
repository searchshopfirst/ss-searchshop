import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { articles } from "@shared/schema";
import { eq, sql, like, or, and, not } from "drizzle-orm";

function cleanTag(tag: string, tagName: string): string {
  const preserveAttrs = ['href', 'src', 'alt', 'target', 'rel', 'width', 'height'];
  const attrRegex = /(\w+)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g;
  const attrs: string[] = [];
  
  let match;
  while ((match = attrRegex.exec(tag)) !== null) {
    const attrName = match[1].toLowerCase();
    const attrValue = match[2];
    if (preserveAttrs.includes(attrName)) {
      attrs.push(`${attrName}=${attrValue}`);
    }
  }
  
  if (attrs.length > 0) {
    return `<${tagName} ${attrs.join(' ')}>`;
  }
  return `<${tagName}>`;
}

function normalizeArticleContentForDB(html: string | null | undefined): string {
  if (!html) return '';
  
  let content = html;
  
  content = content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  
  for (let pass = 0; pass < 5; pass++) {
    content = content.replace(/\s+style\s*=\s*"[^"]*"/gi, '');
    content = content.replace(/\s+style\s*=\s*'[^']*'/gi, '');
    content = content.replace(/\s+class\s*=\s*"[^"]*"/gi, '');
    content = content.replace(/\s+class\s*=\s*'[^']*'/gi, '');
    content = content.replace(/\s+style\s*=\s*"[^"]*$/gi, '');
    content = content.replace(/\s+class\s*=\s*"[^"]*$/gi, '');
  }
  
  content = content.replace(/<span[^>]*>([^<]*)<\/span>/gi, '$1');
  content = content.replace(/<span[^>]*>\s*$/gi, '');
  content = content.replace(/<p[^>]*>\s*$/gi, '');
  content = content.replace(/<div[^>]*>\s*$/gi, '');
  
  content = content.replace(/<(a|img)(\s[^>]*)>/gi, (match, tagName, attrs) => {
    return cleanTag(match, tagName.toLowerCase());
  });
  
  content = content.replace(/<(p|div|span|h[1-6]|ul|ol|li|strong|em|b|i|u|blockquote|pre|code|table|thead|tbody|tr|td|th|hr|sup|sub|figure|figcaption|br)(\s[^>]*)?>/gi, (match, tagName) => {
    return `<${tagName.toLowerCase()}>`;
  });
  
  content = content.replace(/<(\w+)(\s+[^>]*)?>\s*<\/\1>/gi, '');
  
  content = content.replace(/<div>\s*(<p>)/gi, '$1');
  content = content.replace(/(<\/p>)\s*<\/div>/gi, '$1');
  content = content.replace(/<div>\s*(<h[1-6]>)/gi, '$1');
  content = content.replace(/(<\/h[1-6]>)\s*<\/div>/gi, '$1');
  content = content.replace(/<div>\s*(<ul>)/gi, '$1');
  content = content.replace(/(<\/ul>)\s*<\/div>/gi, '$1');
  content = content.replace(/<div>\s*(<ol>)/gi, '$1');
  content = content.replace(/(<\/ol>)\s*<\/div>/gi, '$1');
  
  content = content.replace(/<span>([^<]*)<\/span>/gi, '$1');
  
  content = content.replace(/&nbsp;/gi, ' ');
  content = content.replace(/\u00A0/g, ' ');
  
  content = content.replace(/\n\s*\n\s*\n+/g, '\n\n');
  content = content.replace(/>\s+</g, '><');
  
  content = content.replace(/<(p|div|h[1-6]|ul|ol|li|blockquote|table|tr|td|th)>/gi, '\n<$1>');
  content = content.replace(/<\/(p|div|h[1-6]|ul|ol|li|blockquote|table|tr|td|th)>/gi, '</$1>\n');
  
  for (let i = 0; i < 3; i++) {
    content = content.replace(/<div>\s*<\/div>/gi, '');
    content = content.replace(/<p>\s*<\/p>/gi, '');
    content = content.replace(/<span>\s*<\/span>/gi, '');
  }
  
  content = content.replace(/\n{3,}/g, '\n\n');
  content = content.trim();
  
  return content;
}

export async function POST(request: NextRequest) {
  try {
    const allArticles = await db
      .select({ id: articles.id, content: articles.content, title: articles.title })
      .from(articles);
    
    let normalized = 0;
    let unchanged = 0;
    let errors = 0;
    const details: { title: string; status: string }[] = [];
    
    for (const article of allArticles) {
      try {
        const originalContent = article.content || '';
        const normalizedContent = normalizeArticleContentForDB(originalContent);
        
        if (normalizedContent !== originalContent) {
          await db
            .update(articles)
            .set({ 
              content: normalizedContent,
              updatedAt: new Date()
            })
            .where(eq(articles.id, article.id));
          normalized++;
          details.push({ title: article.title, status: 'normalized' });
        } else {
          unchanged++;
        }
      } catch (err) {
        errors++;
        details.push({ title: article.title, status: 'error' });
      }
    }
    
    return NextResponse.json({
      success: true,
      summary: {
        total: allArticles.length,
        normalized,
        unchanged,
        errors
      },
      message: `Normalized ${normalized} articles. ${unchanged} were already clean. ${errors} errors.`
    });
  } catch (error) {
    console.error("Error normalizing articles:", error);
    return NextResponse.json(
      { error: "Failed to normalize articles" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const allArticles = await db
      .select({ content: articles.content })
      .from(articles)
      .where(eq(articles.status, 'published'));
    
    let msWordStyle = 0;
    let playgroundEditor = 0;
    let customStyleBlock = 0;
    let hasInlineStyles = 0;
    let cleanHtml = 0;
    
    for (const article of allArticles) {
      const content = article.content || '';
      if (content.includes('OutlineElement') || content.includes('SCXW')) {
        msWordStyle++;
      } else if (content.includes('PlaygroundEditorTheme')) {
        playgroundEditor++;
      } else if (content.includes('article-body-section')) {
        customStyleBlock++;
      } else if (content.includes('style=')) {
        hasInlineStyles++;
      } else {
        cleanHtml++;
      }
    }
    
    return NextResponse.json({
      success: true,
      contentTypes: [
        { content_type: 'MS Word Style', count: msWordStyle },
        { content_type: 'Custom Style Block', count: customStyleBlock },
        { content_type: 'Clean HTML', count: cleanHtml },
        { content_type: 'Has Inline Styles', count: hasInlineStyles },
        { content_type: 'Playground Editor', count: playgroundEditor },
      ].filter(t => t.count > 0).sort((a, b) => b.count - a.count)
    });
  } catch (error) {
    console.error("Error analyzing articles:", error);
    return NextResponse.json(
      { error: "Failed to analyze articles" },
      { status: 500 }
    );
  }
}
