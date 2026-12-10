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
  BorderStyle,
  FootnoteReferenceRun
} from "docx";
import { saveAs } from "file-saver";
import { TemplateId, getTemplateById } from "./gemini";

export interface ExportOptions {
  title: string;
  style: 'book' | 'religious' | 'simple';
  fontFamily: string;
  fontSize: 'small' | 'medium' | 'large';
  lineSpacing: 'normal' | 'relaxed' | 'loose';
  includeCover: boolean;
  color: string;
  logoBase64?: string;
  templateId?: TemplateId;
}

import { 
  parseMarkdownBlocks, 
  parseInlineMarkdown, 
  cleanInlineText, 
  MarkdownBlock, 
  InlineNode,
  TableCellData,
  TableRowData
} from "./markdown-parser";

export { parseMarkdownBlocks, parseInlineMarkdown, cleanInlineText };
export type { MarkdownBlock, InlineNode, TableCellData, TableRowData };

export async function exportToWordPro(text: string, options: ExportOptions) {
  const isRTL = (str: string) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);

  const docFont = options.fontFamily === 'amiri' ? 'Amiri' : options.fontFamily === 'traditional' ? 'Traditional Arabic' : 'Noto Naskh Arabic';
  const enFont = 'Times New Roman';

  const template = options.templateId ? getTemplateById(options.templateId) : null;
  const h1DocFont = template ? template.typography.h1FontName.split(' ')[0] : docFont;
  const h2DocFont = template ? template.typography.h2FontName.split(' ')[0] : docFont;
  const h3DocFont = template ? template.typography.h3FontName.split(' ')[0] : docFont;
  const bodyDocFont = template ? template.typography.bodyFontName.split(' ')[0] : docFont;
  
  const fontSizeFactor = options.fontSize === 'small' ? 24 : options.fontSize === 'medium' ? 30 : 36;
  const lineSpacing = options.lineSpacing === 'normal' ? 360 : options.lineSpacing === 'relaxed' ? 420 : 480;

  // Extract footnotes for Microsoft Word genuine footnotes
  const docxFootnotesMap: Record<number, { children: Paragraph[] }> = {};
  const fnRegex = /^\[\^(\d+)\]:\s*(.*)$/gm;
  let fnMatch;
  while ((fnMatch = fnRegex.exec(text)) !== null) {
    const fnId = parseInt(fnMatch[1], 10);
    const fnText = fnMatch[2].trim();
    if (fnId && fnText) {
      docxFootnotesMap[fnId] = {
        children: [
          new Paragraph({
            spacing: { before: 80, after: 60, line: 280 },
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            children: [
              new TextRun({
                text: `${fnText}`,
                font: { cs: bodyDocFont, ascii: enFont, hAnsi: enFont },
                size: Math.max(16, fontSizeFactor - 6),
                color: '333333',
                rightToLeft: true,
              })
            ]
          })
        ]
      };
    }
  }

  const blocks = parseMarkdownBlocks(text);

  // Helper inside to compile inline elements with specific font and sizing
  const compileInlines = (
    inlines: InlineNode[], 
    isQuran = false, 
    isHadith = false, 
    customFont?: string, 
    customSize?: number
  ): (TextRun | FootnoteReferenceRun)[] => {
    return inlines.map(node => {
      // Real Word Footnote Reference Run
      if (node.type === 'footnote_ref' && node.footnoteId) {
        return new FootnoteReferenceRun(node.footnoteId);
      }

      let bold = node.type === 'bold' || isQuran;
      let italics = node.type === 'italic' || isHadith;
      let nodeColor = '222222';
      let fontName = customFont || bodyDocFont;
      
      if (node.type === 'quran_inline' || isQuran) {
        nodeColor = '166534'; // Green theme for Holy Quran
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
        nodeColor = '991B1B'; // Dark Red theme for Prophetic Hadith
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
        nodeColor = options.color.replace('#', '');
      }
      
      if (node.type === 'code') {
        fontName = 'Consolas';
        nodeColor = '444444';
      }
      
      return new TextRun({
        text: node.text,
        font: { cs: fontName, ascii: enFont, hAnsi: enFont },
        bold: bold,
        italics: italics,
        color: nodeColor,
        size: customSize || fontSizeFactor,
        rightToLeft: true,
        shading: node.type === 'code' ? { fill: 'F5F5F5' } : undefined,
      });
    });
  };

  // 1. Create Cover Page
  const coverChildren: Paragraph[] = [];
  if (options.includeCover) {
    coverChildren.push(
      new Paragraph({
        spacing: { before: 1800, after: 300 },
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          new TextRun({
            text: "﷽",
            font: { cs: "Amiri", ascii: enFont, hAnsi: enFont },
            size: 64,
            bold: true,
            color: options.color.replace('#', ''),
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 800, after: 400 },
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          new TextRun({
            text: options.title || "وثيقة مبوبة",
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            size: 56,
            bold: true,
            color: options.color.replace('#', ''),
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 1500 },
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          new TextRun({
            text: "منشور محقق ومنسق آلياً عبر منصة المفرغ الذكي",
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            size: 24,
            color: '666666',
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        spacing: { before: 3000 },
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          new TextRun({
            text: "تم التصدير والتنسيق بجودة طباعة فائقة النظير",
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            size: 18,
            color: '999999',
            italics: true,
            rightToLeft: true,
          }),
        ],
      })
    );
  }

  // 2. Generate custom index/TOC internally dynamically
  const indexChildren: Paragraph[] = [];
  const headings = blocks.filter(b => b.type === 'h1' || b.type === 'h2' || b.type === 'h3');
  
  if (headings.length > 0) {
    indexChildren.push(
      new Paragraph({
        spacing: { before: 600, after: 300 },
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          new TextRun({
            text: "فهرس محتويات الكتاب",
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            size: 32,
            bold: true,
            color: options.color.replace('#', ''),
            rightToLeft: true,
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 600 },
        alignment: AlignmentType.CENTER,
        bidirectional: true,
        children: [
          new TextRun({
            text: "ـــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــــ",
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            size: 14,
            color: 'DDDDDD',
            rightToLeft: true,
          }),
        ],
      })
    );

    headings.forEach((h, idx) => {
      const indent = h.type === 'h2' ? 360 : h.type === 'h3' ? 720 : 0;
      indexChildren.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          indent: { left: indent },
          children: [
            new TextRun({
              text: `${idx + 1}.  `,
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              size: 22,
              bold: h.type === 'h1',
              color: '777777',
              rightToLeft: true,
            }),
            new TextRun({
              text: h.content || '',
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              size: 22,
              bold: h.type === 'h1',
              color: h.type === 'h1' ? options.color.replace('#', '') : '222222',
              rightToLeft: true,
            }),
          ],
        })
      );
    });
  }

  // 3. Process Content blocks to docx entities
  const bodyEntities: any[] = [];
  
  blocks.forEach((block, idx) => {
    // Inject custom styling or layout features
    if (block.type === 'h1') {
      bodyEntities.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          bidirectional: true,
          spacing: { before: 400, after: 300 },
          children: compileInlines(block.inlines || [], false, false, h1DocFont, fontSizeFactor + 8)
        })
      );
    } else if (block.type === 'h2') {
      bodyEntities.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 300, after: 200 },
          children: compileInlines(block.inlines || [], false, false, h2DocFont, fontSizeFactor + 4)
        })
      );
    } else if (block.type === 'h3') {
      bodyEntities.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          alignment: AlignmentType.RIGHT,
          bidirectional: true,
          spacing: { before: 240, after: 150 },
          children: compileInlines(block.inlines || [], false, false, h3DocFont, fontSizeFactor + 2)
        })
      );
    } else if (block.type === 'footnote') {
      if (Object.keys(docxFootnotesMap).length > 0) {
        // Handled as native Word footnotes at the bottom of the page
        return;
      }
      bodyEntities.push(
        new Paragraph({
          spacing: { before: 100, after: 80, line: lineSpacing },
          alignment: AlignmentType.START,
          bidirectional: true,
          border: {
            top: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' }
          },
          children: [
            new TextRun({
              text: "• ",
              font: { cs: bodyDocFont, ascii: enFont, hAnsi: enFont },
              size: Math.max(16, fontSizeFactor - 6),
              color: options.color.replace('#', ''),
              bold: true,
              rightToLeft: true,
            }),
            ...compileInlines(block.inlines || [], false, false, bodyDocFont, Math.max(16, fontSizeFactor - 6))
          ]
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
          spacing: { before: 200, after: 200 },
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
          spacing: { before: 180, after: 180, line: lineSpacing },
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
          shading: { fill: 'F9FAFB' },
          border: {
            right: { style: BorderStyle.SINGLE, size: 24, color: options.color.replace('#', '') }
          },
          children: [
            new TextRun({
              text: block.content || '',
              font: { cs: docFont, ascii: enFont, hAnsi: enFont },
              size: fontSizeFactor,
              italics: true,
              color: '4B5563',
              rightToLeft: true,
            })
          ]
        })
      );
    } else if (block.type === 'list') {
      block.listItems?.forEach((item, innerIdx) => {
        bodyEntities.push(
          new Paragraph({
            spacing: { line: lineSpacing, after: 120 },
            alignment: AlignmentType.RIGHT,
            bidirectional: true,
            indent: { left: 540, hanging: 180 },
            children: [
              new TextRun({
                text: block.listType === 'ordered' ? `${innerIdx + 1}.  ` : '•  ',
                font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                bold: true,
                size: fontSizeFactor,
                color: options.color.replace('#', ''),
                rightToLeft: true,
              }),
              ...compileInlines(item.inlines)
            ]
          })
        );
      });
    } else if (block.type === 'table') {
      const docRows: TableRow[] = [];
      
      // Render Headers
      if (block.headers) {
        docRows.push(
          new TableRow({
            tableHeader: true,
            children: block.headers.map(h => 
              new TableCell({
                shading: { fill: options.color.replace('#', '') },
                margins: { top: 120, bottom: 120, left: 180, right: 180 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    bidirectional: true,
                    children: [
                      new TextRun({
                        text: h.text,
                        font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                        bold: true,
                        size: fontSizeFactor,
                        color: 'FFFFFF',
                        rightToLeft: true,
                      })
                    ]
                  })
                ]
              })
            )
          })
        );
      }
      
      // Render Rows
      if (block.rows) {
        block.rows.forEach(r => {
          docRows.push(
            new TableRow({
              children: r.cells.map(cell => 
                new TableCell({
                  shading: { fill: 'FAFAFA' },
                  margins: { top: 100, bottom: 100, left: 150, right: 150 },
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.RIGHT,
                      bidirectional: true,
                      children: compileInlines(cell.inlines)
                    })
                  ]
                })
              )
            })
          );
        });
      }
      
      bodyEntities.push(
        new Table({
          rows: docRows,
          width: { size: 100, type: WidthType.PERCENTAGE },
          alignment: AlignmentType.CENTER,
          borders: {
            top: { style: BorderStyle.SINGLE, size: 8, color: 'E5E5E5' },
            bottom: { style: BorderStyle.SINGLE, size: 8, color: 'E5E5E5' },
            left: { style: BorderStyle.SINGLE, size: 8, color: 'E5E5E5' },
            right: { style: BorderStyle.SINGLE, size: 8, color: 'E5E5E5' },
            insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'F0F0F0' },
            insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'F0F0F0' },
          }
        }),
        new Paragraph({ spacing: { after: 120 } }) // tiny margin after table
      );
    } else if (block.type === 'code-block') {
      bodyEntities.push(
        new Paragraph({
          spacing: { before: 120, after: 120 },
          shading: { fill: 'F3F4F6' },
          border: {
            top: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
            left: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
            right: { style: BorderStyle.SINGLE, size: 4, color: 'E5E7EB' },
          },
          indent: { left: 360, right: 360 },
          children: [
            new TextRun({
              text: block.content || '',
              font: { ascii: 'Consolas', cs: 'Consolas', hAnsi: 'Consolas' },
              size: fontSizeFactor - 2,
              color: '374151',
            })
          ]
        })
      );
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
              size: 24,
              bold: true,
              color: options.color.replace('#', ''),
              rightToLeft: true,
            })
          ]
        })
      );
    } else {
      // Standard paragraph
      bodyEntities.push(
        new Paragraph({
          spacing: { line: lineSpacing, after: 200 },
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
      spacing: { before: 400, after: 100 },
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

  const sections = [];
  
  // A. Add Cover Page as a separate section
  if (options.includeCover) {
    sections.push({
      properties: { type: SectionType.NEXT_PAGE },
      children: coverChildren,
    });
  }

  // B. Add Table of Contents Section
  if (headings.length > 0) {
    sections.push({
      properties: { type: SectionType.NEXT_PAGE },
      children: indexChildren,
    });
  }

  // C. Add Main Body Content Section with Page numbering headers/footers
  sections.push({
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
                text: "المفرغ الذكي للتحقيق  |  " + (options.title || ""),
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
                text: "منصة المفرغ الذكي للأبحاث والدراسات الإسلامية",
                font: { cs: docFont, ascii: enFont, hAnsi: enFont },
                size: 16,
                color: "999999",
                rightToLeft: true,
              }),
              new TextRun({ text: "  |  ", size: 16, color: 'DDDDDD' }),
              new TextRun({
                children: ["صفحة رقم ", PageNumber.CURRENT],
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
  });

  const doc = new Document({
    footnotes: Object.keys(docxFootnotesMap).length > 0 ? docxFootnotesMap : undefined,
    sections: sections,
    styles: {
      default: {
        document: {
          run: {
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            rightToLeft: true,
          },
          paragraph: {
            alignment: AlignmentType.JUSTIFIED,
          }
        },
        heading1: {
          run: {
            size: 42,
            bold: true,
            color: options.color.replace('#', ''),
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            rightToLeft: true,
          },
          paragraph: {
            alignment: AlignmentType.CENTER,
            spacing: { before: 400, after: 300 },
          },
        },
        heading2: {
          run: {
            size: 32,
            bold: true,
            color: options.color.replace('#', ''),
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            rightToLeft: true,
          },
          paragraph: {
            alignment: AlignmentType.RIGHT,
            spacing: { before: 300, after: 200 },
          },
        },
        heading3: {
          run: {
            size: 26,
            bold: true,
            color: options.color.replace('#', ''),
            font: { cs: docFont, ascii: enFont, hAnsi: enFont },
            rightToLeft: true,
          },
          paragraph: {
            alignment: AlignmentType.RIGHT,
            spacing: { before: 200, after: 150 },
          },
        },
      },
    },
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, `${options.title || 'المفرغ الذكي'}.docx`);
}
