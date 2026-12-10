import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  Header, 
  Footer, 
  AlignmentType, 
  PageNumber, 
  HeadingLevel, 
  SectionType,
  Table, 
  TableRow, 
  TableCell, 
  WidthType, 
  BorderStyle
} from "docx";
import { parseMarkdownBlocks } from "./markdown-parser.ts";

export interface ServerExportOptions {
  title?: string;
  fontFamily?: 'amiri' | 'noto' | 'traditional' | 'cairo';
  primaryColor?: string; // hex like #0F5132
  includeCover?: boolean;
}

export async function generateDocxBuffer(text: string, options: ServerExportOptions = {}): Promise<Buffer> {
  const docFont = options.fontFamily === 'noto' ? 'Noto Naskh Arabic' : options.fontFamily === 'cairo' ? 'Cairo' : 'Amiri';
  const enFont = 'Times New Roman';
  const colorHex = (options.primaryColor || '#0F5132').replace('#', '');
  const title = (options.title || 'تفريغ المحاضرة - المفرغ الذكي').replace(/[#*_<>/]/g, '').trim();

  const isRTL = (str: string) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  const blocks = parseMarkdownBlocks(text);

  const fontSizeFactor = 28; // ~14pt
  const lineSpacing = 380; // 1.6x-1.8x line height

  const compileInlines = (inlines: any[], isQuran = false, isHadith = false, customFont?: string, customSize?: number): TextRun[] => {
    return (inlines || []).map(node => {
      let bold = node.type === 'bold' || isQuran;
      let italics = node.type === 'italic' || isHadith;
      let nodeColor = '222222';
      let fontName = customFont || docFont;
      
      if (node.type === 'quran_inline' || isQuran) {
        nodeColor = '166534';
        const txt = node.text || '';
        const wrapped = txt.startsWith('﴿') && txt.endsWith('﴾') ? txt : `﴿ ${txt} ﴾`;
        return new TextRun({
          text: wrapped,
          font: { cs: fontName, ascii: enFont, hAnsi: enFont },
          bold: true,
          color: nodeColor,
          size: customSize || fontSizeFactor,
          rightToLeft: true,
        });
      } else if (node.type === 'hadith_inline' || isHadith) {
        nodeColor = '991B1B';
        const txt = node.text || '';
        const wrapped = txt.startsWith('«') && txt.endsWith('»') ? txt : `« ${txt} »`;
        return new TextRun({
          text: wrapped,
          font: { cs: fontName, ascii: enFont, hAnsi: enFont },
          bold: true,
          italics: true,
          color: nodeColor,
          size: customSize || fontSizeFactor,
          rightToLeft: true,
        });
      } else if (node.type === 'link') {
        nodeColor = colorHex;
      }
      
      return new TextRun({
        text: node.text || '',
        font: { cs: fontName, ascii: enFont, hAnsi: enFont },
        bold: bold,
        italics: italics,
        color: nodeColor,
        size: customSize || fontSizeFactor,
        rightToLeft: true,
      });
    });
  };

  const bodyEntities: any[] = [];

  // Title at the beginning of document
  bodyEntities.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: true,
      spacing: { before: 240, after: 180 },
      children: [
        new TextRun({
          text: "﷽",
          font: { cs: "Amiri", ascii: enFont, hAnsi: enFont },
          size: 44,
          bold: true,
          color: colorHex,
          rightToLeft: true,
        })
      ]
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: true,
      spacing: { before: 100, after: 360 },
      children: [
        new TextRun({
          text: title,
          font: { cs: docFont, ascii: enFont, hAnsi: enFont },
          size: 38,
          bold: true,
          color: colorHex,
          rightToLeft: true,
        })
      ]
    })
  );

  blocks.forEach((block) => {
    if (block.type === 'h1') {
      bodyEntities.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          bidirectional: true,
          spacing: { before: 400, after: 240 },
          children: compileInlines(block.inlines || [], false, false, docFont, fontSizeFactor + 8)
        })
      );
    } else if (block.type === 'h2') {
      bodyEntities.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 320, after: 180 },
          border: {
            right: { style: BorderStyle.SINGLE, size: 24, color: colorHex }
          },
          indent: { right: 180 },
          children: compileInlines(block.inlines || [], false, false, docFont, fontSizeFactor + 4)
        })
      );
    } else if (block.type === 'h3') {
      bodyEntities.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 240, after: 140 },
          children: compileInlines(block.inlines || [], false, false, docFont, fontSizeFactor + 2)
        })
      );
    } else if (block.type === 'quran') {
      let rawText = (block.content || "").trim();
      let citation = '';
      const citMatch = rawText.match(/\[(.*?:.*?)\]\s*$/);
      if (citMatch) {
        citation = ` [${citMatch[1].trim()}]`;
        rawText = rawText.replace(/\[(.*?:.*?)\]\s*$/, '').trim();
      }

      if (rawText.startsWith('﴿')) rawText = rawText.substring(1).trim();
      if (rawText.endsWith('﴾')) rawText = rawText.substring(0, rawText.length - 1).trim();

      bodyEntities.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          bidirectional: true,
          spacing: { before: 240, after: 240, line: 380 },
          shading: { fill: 'F0FDF4' },
          border: {
            top: { style: BorderStyle.SINGLE, size: 6, color: '86EFAC' },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: '86EFAC' },
            left: { style: BorderStyle.SINGLE, size: 6, color: '86EFAC' },
            right: { style: BorderStyle.SINGLE, size: 6, color: '86EFAC' }
          },
          children: [
            new TextRun({
              text: `﴿ ${rawText} ﴾`,
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              bold: true,
              size: fontSizeFactor + 2,
              color: '166534',
              rightToLeft: true,
            }),
            ...(citation ? [
              new TextRun({
                text: citation,
                font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                bold: true,
                size: fontSizeFactor,
                color: '047857',
                rightToLeft: true,
              })
            ] : [])
          ]
        })
      );
    } else if (block.type === 'hadith') {
      let rawText = (block.content || "").trim();
      if (rawText.startsWith('«')) rawText = rawText.substring(1).trim();
      if (rawText.endsWith('»')) rawText = rawText.substring(0, rawText.length - 1).trim();

      bodyEntities.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 200, after: 200, line: lineSpacing },
          shading: { fill: 'FEF2F2' },
          border: {
            right: { style: BorderStyle.SINGLE, size: 20, color: '991B1B' }
          },
          indent: { right: 360, left: 360 },
          children: [
            new TextRun({
              text: `« ${rawText} »`,
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              bold: true,
              italics: true,
              size: fontSizeFactor,
              color: '991B1B',
              rightToLeft: true,
            })
          ]
        })
      );
    } else if (block.type === 'blockquote') {
      bodyEntities.push(
        new Paragraph({
          spacing: { before: 180, after: 180, line: lineSpacing },
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          indent: { left: 720, right: 720 },
          shading: { fill: 'F8FAFC' },
          border: {
            right: { style: BorderStyle.SINGLE, size: 24, color: colorHex }
          },
          children: [
            new TextRun({
              text: block.content || '',
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              size: fontSizeFactor,
              italics: true,
              color: '334155',
              rightToLeft: true,
            })
          ]
        })
      );
    } else if (block.type === 'list') {
      block.listItems?.forEach((item, innerIdx) => {
        bodyEntities.push(
          new Paragraph({
            spacing: { line: lineSpacing, after: 100 },
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            indent: { left: 540, hanging: 180 },
            children: [
              new TextRun({
                text: block.listType === 'ordered' ? `${innerIdx + 1}.  ` : '•  ',
                font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                bold: true,
                size: fontSizeFactor,
                color: colorHex,
                rightToLeft: true,
              }),
              ...compileInlines(item.inlines)
            ]
          })
        );
      });
    } else if (block.type === 'divider') {
      bodyEntities.push(
        new Paragraph({
          spacing: { before: 240, after: 240 },
          alignment: AlignmentType.CENTER,
          bidirectional: true,
          children: [
            new TextRun({
              text: "❖   ❖   ❖",
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              size: 22,
              bold: true,
              color: colorHex,
              rightToLeft: true,
            })
          ]
        })
      );
    } else {
      // Standard paragraph
      bodyEntities.push(
        new Paragraph({
          spacing: { line: lineSpacing, after: 180 },
          alignment: isRTL(block.content || "") ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
          bidirectional: true,
          children: compileInlines(block.inlines || [])
        })
      );
    }
  });

  // Non-commercial usage reminder footer
  bodyEntities.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      bidirectional: true,
      spacing: { before: 500, after: 100 },
      children: [
        new TextRun({
          text: "⚖️ تنبيه وأمانة: لا نُجيز استخدام هذه المواد والتفريغات لأغراض تجارية أو التربح المادي، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله.",
          font: { cs: docFont, ascii: enFont, hAnsi: enFont },
          size: 20,
          italics: true,
          color: "666666",
          rightToLeft: true,
        })
      ]
    })
  );

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                bidirectional: true,
                children: [
                  new TextRun({
                    text: "المفرغ الذكي  |  " + title,
                    font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                    size: 18,
                    color: "888888",
                    rightToLeft: true,
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                bidirectional: true,
                children: [
                  new TextRun({
                    text: "تم التفريغ والتحقيق عبر «المفرغ الذكي»",
                    font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                    size: 16,
                    color: "999999",
                    rightToLeft: true,
                  }),
                  new TextRun({ text: "  |  ", size: 16, color: 'DDDDDD' }),
                  new TextRun({
                    children: ["صفحة ", PageNumber.CURRENT],
                    font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                    size: 16,
                    color: "888888",
                    rightToLeft: true,
                  }),
                ],
              }),
            ],
          }),
        },
        children: bodyEntities,
      }
    ]
  });

  const buffer = await Packer.toBuffer(doc);
  return buffer;
}

export function generateTxtBuffer(text: string, title?: string): Buffer {
  const cleanTitle = (title || 'المفرغ الذكي - تفريغ المحتوى العربي')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/<[^>]+>/g, '')
    .replace(/[#*_<>/]/g, '')
    .trim();

  const header = `====================================================\n` +
    `  ${cleanTitle}\n` +
    `  تاريخ الإنشاء: ${new Date().toLocaleDateString('ar-EG')}\n` +
    `====================================================\n\n`;
  const footer = `\n\n====================================================\n` +
    `⚖️ تنبيه وأمانة: لا نُجيز استخدام هذه المواد والتفريغات لأغراض تجارية أو التربح المادي، وكل من يتاجر بالمحتوى المولد من المفرغ الذكي فلنا معه خصومة أمام الله.\n` +
    `====================================================\n`;

  let clean = text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/^#{1,6}\s*/gm, '') // Remove heading hashes
    .replace(/[*_`~>]/g, '')    // Remove formatting markers
    .replace(/[<>]/g, '')       // Remove isolated angle brackets
    .trim();

  return Buffer.from(header + clean + footer, 'utf-8');
}

export function generateSrtBuffer(text: string): Buffer {
  const cleanText = text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[<>]/g, '');

  const paragraphs = cleanText
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(p => p.length > 0);

  let srtContent = '';
  let currentTimeSec = 0;

  paragraphs.forEach((para, index) => {
    const wordCount = para.split(/\s+/).length;
    const durationSec = Math.max(3, Math.min(15, Math.ceil(wordCount / 2.5)));
    
    const startH = Math.floor(currentTimeSec / 3600);
    const startM = Math.floor((currentTimeSec % 3600) / 60);
    const startS = Math.floor(currentTimeSec % 60);
    
    const endSec = currentTimeSec + durationSec;
    const endH = Math.floor(endSec / 3600);
    const endM = Math.floor((endSec % 3600) / 60);
    const endS = Math.floor(endSec % 60);

    const fmt = (n: number) => n.toString().padStart(2, '0');
    const timecode = `${fmt(startH)}:${fmt(startM)}:${fmt(startS)},000 --> ${fmt(endH)}:${fmt(endM)}:${fmt(endS)},000`;

    srtContent += `${index + 1}\n${timecode}\n${para.replace(/[*#_`]/g, '')}\n\n`;
    currentTimeSec = endSec + 1;
  });

  return Buffer.from(srtContent, 'utf-8');
}
