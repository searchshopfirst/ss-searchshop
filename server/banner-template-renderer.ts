import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

interface TemplateConfig {
  id: string;
  name: string;
  width: number;
  height: number;
  category: string;
  overlayColor: string | null;
  overlayOpacity: string | null;
  overlayPosition: string | null;
  layoutConfig: any;
  textLayers: any;
  logoPlacement: any;
  ctaStyle: any;
  fontFamily: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  accentColor: string | null;
}

interface RenderOptions {
  template: TemplateConfig;
  headline: string;
  tagline?: string;
  callToAction: string;
  logoBase64?: string;
  backgroundImageBase64?: string;
  brandColors: string[];
  suggestedColors?: {
    primary: string;
    secondary: string;
    accent: string;
    textOnPrimary: string;
  } | null;
}

function getContrastColor(hex: string): string {
  const cleanHex = (hex || '#000000').replace('#', '');
  const r = parseInt(cleanHex.slice(0, 2), 16) || 0;
  const g = parseInt(cleanHex.slice(2, 4), 16) || 0;
  const b = parseInt(cleanHex.slice(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#1a1a1a' : '#ffffff';
}

function toTitleCase(str: string): string {
  return str.replace(/\w\S*/g, (txt) => 
    txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
  );
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getTemplatePath(designSet: string, width: number, height: number): string {
  const sizeKey = `${width}x${height}`;
  const templateDir = path.join(process.cwd(), 'attached_assets', 'banner_templates');
  return path.join(templateDir, `${designSet}-${sizeKey}.svg`);
}

export async function renderBannerFromTemplate(options: RenderOptions): Promise<string> {
  const { template, headline, tagline, callToAction, logoBase64, backgroundImageBase64, brandColors, suggestedColors } = options;
  const { width, height, layoutConfig } = template;
  
  const designSet = layoutConfig?.designSet || 'classic';
  const templatePath = getTemplatePath(designSet, width, height);
  
  // Check if template file exists
  if (!fs.existsSync(templatePath)) {
    console.error(`[Banner Template] Template file not found: ${templatePath}`);
    throw new Error(`Template file not found for ${designSet} ${width}x${height}`);
  }
  
  // Read the SVG template
  let svgContent = fs.readFileSync(templatePath, 'utf-8');
  
  // Determine colors
  const primaryColor = suggestedColors?.primary || brandColors[0] || template.primaryColor || '#1e3a5f';
  const accentColor = suggestedColors?.accent || brandColors[2] || brandColors[1] || template.accentColor || '#ff6b00';
  const textColor = suggestedColors?.textOnPrimary || '#ffffff';
  const backgroundColor = suggestedColors?.secondary || brandColors[1] || '#f5f5f5';
  const ctaTextColor = getContrastColor(accentColor);
  
  // Replace placeholder colors in SVG
  svgContent = svgContent
    .replace(/#PRIMARY_COLOR/g, primaryColor)
    .replace(/#ACCENT_COLOR/g, accentColor)
    .replace(/#TEXT_COLOR/g, textColor)
    .replace(/#BACKGROUND_COLOR/g, backgroundColor)
    .replace(/#CTA_TEXT_COLOR/g, ctaTextColor);
  
  // Replace placeholder text
  const headlineText = escapeXml(toTitleCase(headline || 'Your Headline'));
  const taglineText = escapeXml(tagline ? toTitleCase(tagline) : '');
  const ctaText = escapeXml((callToAction || 'Learn More').toUpperCase());
  
  svgContent = svgContent
    .replace(/HEADLINE_TEXT/g, headlineText)
    .replace(/TAGLINE_TEXT/g, taglineText)
    .replace(/CTA_TEXT/g, ctaText);
  
  // Convert SVG to PNG using sharp
  let bannerBuffer = await sharp(Buffer.from(svgContent))
    .png()
    .toBuffer();
  
  // Add logo if provided
  if (logoBase64) {
    try {
      const logoBuffer = Buffer.from(logoBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64');
      
      // Get logo placement from template or use defaults
      const logoPlacement = template.logoPlacement || {};
      const logoX = logoPlacement.x || 15;
      const logoY = logoPlacement.y || 15;
      const maxLogoWidth = logoPlacement.maxWidth || Math.round(width * 0.18);
      const maxLogoHeight = logoPlacement.maxHeight || Math.round(height * 0.6);
      
      // Resize logo to fit within bounds
      const resizedLogo = await sharp(logoBuffer)
        .resize(maxLogoWidth, maxLogoHeight, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
      
      // Get actual dimensions after resize
      const logoMeta = await sharp(resizedLogo).metadata();
      const logoWidth = logoMeta.width || maxLogoWidth;
      const logoHeight = logoMeta.height || maxLogoHeight;
      
      // Center logo in the logo area
      const centeredX = logoX + Math.round((maxLogoWidth - logoWidth) / 2);
      const centeredY = logoY + Math.round((maxLogoHeight - logoHeight) / 2);
      
      // Composite logo onto banner
      bannerBuffer = await sharp(bannerBuffer)
        .composite([{ 
          input: resizedLogo, 
          left: Math.max(0, centeredX), 
          top: Math.max(0, centeredY) 
        }])
        .png()
        .toBuffer();
    } catch (error) {
      console.error('[Banner Template] Failed to add logo:', error);
    }
  }
  
  return `data:image/png;base64,${bannerBuffer.toString('base64')}`;
}

// Legacy function for backward compatibility
export async function renderBannerTemplate(options: {
  width: number;
  height: number;
  designSet: 'classic' | 'bold' | 'curved';
  headline: string;
  tagline?: string;
  callToAction: string;
  logoBase64?: string;
  backgroundImageBase64?: string;
  brandColors: string[];
  suggestedColors?: {
    primary: string;
    secondary: string;
    accent: string;
    textOnPrimary: string;
  } | null;
}): Promise<string> {
  const template: TemplateConfig = {
    id: 'generated',
    name: 'Generated',
    width: options.width,
    height: options.height,
    category: 'generated',
    overlayColor: options.brandColors[0] || '#1e3a5f',
    overlayOpacity: '0.55',
    overlayPosition: 'bottom',
    layoutConfig: { designSet: options.designSet, textAlign: 'left', ctaPosition: 'right', logoPosition: 'left' },
    textLayers: null,
    logoPlacement: { x: 15, y: 15, maxWidth: Math.round(options.width * 0.18), maxHeight: Math.round(options.height * 0.6) },
    ctaStyle: null,
    fontFamily: 'Arial',
    primaryColor: options.brandColors[0] || '#1e3a5f',
    secondaryColor: '#ffffff',
    accentColor: options.brandColors[2] || '#ff6b00',
  };
  
  return renderBannerFromTemplate({
    template,
    headline: options.headline,
    tagline: options.tagline,
    callToAction: options.callToAction,
    logoBase64: options.logoBase64,
    backgroundImageBase64: options.backgroundImageBase64,
    brandColors: options.brandColors,
    suggestedColors: options.suggestedColors,
  });
}
