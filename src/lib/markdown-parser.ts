export interface InlineNode {
  type: 'text' | 'bold' | 'italic' | 'code' | 'link' | 'quran_inline' | 'hadith_inline' | 'footnote_ref';
  text: string;
  url?: string;
  footnoteId?: number;
}

export interface TableCellData {
  text: string;
  inlines: InlineNode[];
}

export interface TableRowData {
  cells: TableCellData[];
}

export interface MarkdownBlock {
  type: 'h1' | 'h2' | 'h3' | 'paragraph' | 'blockquote' | 'quran' | 'hadith' | 'list' | 'table' | 'code-block' | 'divider' | 'callout' | 'footnote';
  id: string;
  isRtl: boolean;
  content?: string;
  level?: number;
  inlines?: InlineNode[];
  listType?: 'ordered' | 'unordered';
  listItems?: { inlines: InlineNode[] }[];
  headers?: TableCellData[];
  rows?: TableRowData[];
}

export function cleanInlineText(raw: string): string {
  if (!raw) return '';
  return raw
    // Decode common HTML entities
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    // Replace HTML line breaks with space
    .replace(/<br\s*\/?>/gi, ' ')
    // Convert bold/italic HTML tags
    .replace(/<(b|strong)[^>]*>(.*?)<\/\1>/gi, '$2')
    .replace(/<(i|em)[^>]*>(.*?)<\/\1>/gi, '$2')
    // Strip all remaining HTML tags
    .replace(/<[^>]+>/g, '')
    // Replace stray < word > with «word» or remove brackets
    .replace(/<([^>\n]+)>/g, '«$1»')
    // Remove leftover isolated < or > or stray heading hashes
    .replace(/[<>]/g, '')
    .replace(/^(#{1,6}|\*|_|-)+\s*/, '')
    .replace(/(\*\*|\*|__|_|`)+/g, '')
    .trim();
}

export function parseInlineMarkdown(text: string): InlineNode[] {
  if (!text) return [];
  const result: InlineNode[] = [];
  let index = 0;
  
  // Clean raw HTML tags and entities before parsing inline structures
  const sanitizedInput = text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<(b|strong)[^>]*>(.*?)<\/\1>/gi, '**$2**')
    .replace(/<(i|em)[^>]*>(.*?)<\/\1>/gi, '*$2*')
    .replace(/<[^>]+>/g, '');

  while (index < sanitizedInput.length) {
    // 0. Footnote reference: [^1] or [1] or superscripts
    const fnRefMatch = sanitizedInput.slice(index).match(/^\[\^(\d+)\]/);
    if (fnRefMatch) {
      const fnNum = parseInt(fnRefMatch[1], 10);
      result.push({ type: 'footnote_ref', text: `[${fnNum}]`, footnoteId: fnNum });
      index += fnRefMatch[0].length;
      continue;
    }

    // 1. Link: [text](url)
    const linkMatch = sanitizedInput.slice(index).match(/^\[(.*?)\]\((.*?)\)/);
    if (linkMatch) {
      const cleanText = cleanInlineText(linkMatch[1]);
      if (cleanText) result.push({ type: 'link', text: cleanText, url: linkMatch[2] });
      index += linkMatch[0].length;
      continue;
    }
    
    // 2. Bold: **text** or __text__
    const boldMatch = sanitizedInput.slice(index).match(/^(\*\*|__)(.*?)\1/);
    if (boldMatch) {
      const cleanText = cleanInlineText(boldMatch[2]);
      if (cleanText) result.push({ type: 'bold', text: cleanText });
      index += boldMatch[0].length;
      continue;
    }
    
    // 3. Italic: *text* or _text_
    const italicMatch = sanitizedInput.slice(index).match(/^(\*|_)(.*?)\1/);
    if (italicMatch) {
      const cleanText = cleanInlineText(italicMatch[2]);
      if (cleanText) result.push({ type: 'italic', text: cleanText });
      index += italicMatch[0].length;
      continue;
    }
    
    // 4. Inline Code: `text`
    const codeMatch = sanitizedInput.slice(index).match(/^`(.*?)`/);
    if (codeMatch) {
      const cleanText = cleanInlineText(codeMatch[1]);
      if (cleanText) result.push({ type: 'code', text: cleanText });
      index += codeMatch[0].length;
      continue;
    }

    // 5. Quran Brackets: ﴿...﴾
    const quranMatch = sanitizedInput.slice(index).match(/^[﴿](.*?)[﴾]/);
    if (quranMatch) {
      const cleanText = cleanInlineText(quranMatch[1]);
      if (cleanText) result.push({ type: 'quran_inline', text: cleanText });
      index += quranMatch[0].length;
      continue;
    }

    // 6. Hadith Brackets: «...»
    const hadithMatch = sanitizedInput.slice(index).match(/^[«](.*?)[»]/);
    if (hadithMatch) {
      const cleanText = cleanInlineText(hadithMatch[1]);
      if (cleanText) result.push({ type: 'hadith_inline', text: cleanText });
      index += hadithMatch[0].length;
      continue;
    }
    
    let nextSpecialIndex = sanitizedInput.length;
    const specials = ['[', '**', '__', '*', '_', '`', '﴿', '«'];
    for (const spec of specials) {
      const pos = sanitizedInput.indexOf(spec, index + 1);
      if (pos !== -1 && pos < nextSpecialIndex) {
        nextSpecialIndex = pos;
      }
    }
    
    const sliceText = sanitizedInput.substring(index, nextSpecialIndex);
    if (sliceText) {
      const cleaned = cleanInlineText(sliceText);
      if (cleaned) {
        result.push({ type: 'text', text: cleaned });
      }
    }
    index = nextSpecialIndex;
  }
  return result;
}

export function parseMarkdownBlocks(text: string): MarkdownBlock[] {
  if (!text) return [];
  
  // Pre-clean HTML tags and entities from full block text
  const cleanInput = text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n')
    .replace(/<h[4-6][^>]*>(.*?)<\/h[4-6]>/gi, '\n### $1\n')
    .replace(/<p[^>]*>(.*?)<\/p>/gi, '\n$1\n');

  const lines = cleanInput.split('\n');
  const blocks: MarkdownBlock[] = [];
  
  let inCodeBlock = false;
  let codeContent: string[] = [];
  
  let currentList: MarkdownBlock | null = null;
  let currentTable: MarkdownBlock | null = null;
  let currentBlockquote: MarkdownBlock | null = null;
  
  const flushList = () => {
    if (currentList) {
      blocks.push(currentList);
      currentList = null;
    }
  };
  
  const flushTable = () => {
    if (currentTable) {
      blocks.push(currentTable);
      currentTable = null;
    }
  };
  
  const flushBlockquote = () => {
    if (currentBlockquote) {
      blocks.push(currentBlockquote);
      currentBlockquote = null;
    }
  };
  
  const isRTL = (str: string) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let trimmed = line.trim();
    
    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        blocks.push({
          type: 'code-block',
          id: `cb-${i}`,
          isRtl: false,
          content: codeContent.join('\n')
        });
        inCodeBlock = false;
        codeContent = [];
      } else {
        flushList();
        flushTable();
        flushBlockquote();
        inCodeBlock = true;
      }
      continue;
    }
    
    if (inCodeBlock) {
      codeContent.push(line);
      continue;
    }
    
    if (!trimmed) {
      flushList();
      flushTable();
      flushBlockquote();
      continue;
    }
    
    if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
      flushList();
      flushTable();
      flushBlockquote();
      blocks.push({
        type: 'divider',
        id: `div-${i}`,
        isRtl: true
      });
      continue;
    }
    
    // Flexible heading match (allows optional space after hashes: #Heading or # Heading)
    const headingMatch = trimmed.match(/^(#{1,6})\s*(.*)$/);
    if (headingMatch) {
      flushList();
      flushTable();
      flushBlockquote();
      
      const level = Math.min(3, headingMatch[1].length);
      let content = headingMatch[2].replace(/^[\s#*_<>-]+/, '').replace(/[\s#*_<>-]+$/, '').trim();
      content = cleanInlineText(content);
      
      if (content) {
        blocks.push({
          type: level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3',
          id: `h-${i}`,
          isRtl: isRTL(content),
          content,
          level,
          inlines: parseInlineMarkdown(content)
        });
      }
      continue;
    }
    
    if (trimmed.startsWith('>')) {
      flushList();
      flushTable();
      const rawContent = trimmed.substring(1).trim();
      const content = cleanInlineText(rawContent);
      if (currentBlockquote) {
        currentBlockquote.content += '\n' + content;
      } else {
        currentBlockquote = {
          type: 'blockquote',
          id: `bq-${i}`,
          isRtl: isRTL(content),
          content
        };
      }
      continue;
    } else {
      flushBlockquote();
    }
    
    const unorderedMatch = trimmed.match(/^([-*+])\s+(.*)$/);
    const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
    
    if (unorderedMatch || orderedMatch) {
      flushTable();
      const listType = unorderedMatch ? 'unordered' : 'ordered';
      const content = unorderedMatch ? unorderedMatch[2] : orderedMatch![2];
      
      if (currentList && currentList.listType === listType) {
        currentList.listItems?.push({ inlines: parseInlineMarkdown(content) });
      } else {
        flushList();
        currentList = {
          type: 'list',
          id: `list-${i}`,
          isRtl: isRTL(content),
          listType,
          listItems: [{ inlines: parseInlineMarkdown(content) }]
        };
      }
      continue;
    } else {
      flushList();
    }
    
    if (trimmed.startsWith('|')) {
      const cells = trimmed.split('|').map(c => c.trim()).filter((_, index, arr) => index > 0 && index < arr.length - 1);
      const isSeparator = cells.every(c => c.match(/^:?-+:?$/));
      
      if (isSeparator) {
        continue;
      }
      
      const parsedCells = cells.map(c => ({
        text: cleanInlineText(c),
        inlines: parseInlineMarkdown(c)
      }));
      
      if (currentTable) {
        currentTable.rows?.push({ cells: parsedCells });
      } else {
        currentTable = {
          type: 'table',
          id: `table-${i}`,
          isRtl: isRTL(trimmed),
          headers: parsedCells,
          rows: []
        };
      }
      continue;
    } else {
      flushTable();
    }
    
    const isQuran = (trimmed.startsWith('﴿') && (trimmed.endsWith('﴾') || trimmed.includes(']'))) || trimmed.startsWith('آية:') || trimmed.startsWith('القرآن:');
    const isExplicitHadith = (trimmed.startsWith('«') && trimmed.endsWith('»')) || trimmed.startsWith('حديث:') || trimmed.startsWith('الحديث:') || trimmed.startsWith('حديث شريف:');
    
    if (isQuran) {
      let rawText = trimmed.replace(/^(آية:|القرآن:)\s*/, '');
      
      // Extract surah citation if attached e.g. [الفاتحة: 2] or [سورة البقرة: 255]
      let citation = '';
      const citMatch = rawText.match(/\[(.*?:.*?)\]\s*$/);
      if (citMatch) {
        citation = ` [${citMatch[1].trim()}]`;
        rawText = rawText.replace(/\[(.*?:.*?)\]\s*$/, '').trim();
      }

      if (rawText.startsWith('﴿')) rawText = rawText.substring(1);
      if (rawText.endsWith('﴾')) rawText = rawText.substring(0, rawText.length - 1);
      
      const cleanVerse = cleanInlineText(rawText);
      const fullFormattedContent = `﴿ ${cleanVerse} ﴾${citation}`;
      
      blocks.push({
        type: 'quran',
        id: `qur-${i}`,
        isRtl: true,
        content: fullFormattedContent,
        inlines: parseInlineMarkdown(fullFormattedContent)
      });
      continue;
    }
    
    if (isExplicitHadith) {
      let rawHadith = trimmed.replace(/^(حديث:|الحديث:|حديث شريف:)\s*/, '').trim();
      if (rawHadith.startsWith('«')) rawHadith = rawHadith.substring(1);
      if (rawHadith.endsWith('»')) rawHadith = rawHadith.substring(0, rawHadith.length - 1);
      
      const cleanHadith = cleanInlineText(rawHadith);
      const fullFormattedHadith = `« ${cleanHadith} »`;
      
      blocks.push({
        type: 'hadith',
        id: `had-${i}`,
        isRtl: true,
        content: fullFormattedHadith,
        inlines: parseInlineMarkdown(fullFormattedHadith)
      });
      continue;
    }

    const footnoteMatch = trimmed.match(/^(\[\^.+?\]:|\[\d+\]:|\*?\s*حاشية\s*\d*:|\*?\s*هامش\s*\d*:)\s*(.*)$/);
    if (footnoteMatch) {
      const cleanContent = cleanInlineText(trimmed);
      blocks.push({
        type: 'footnote',
        id: `fn-${i}`,
        isRtl: true,
        content: cleanContent,
        inlines: parseInlineMarkdown(cleanContent)
      });
      continue;
    }

    const calloutMatch = trimmed.match(/^\[\[(.*?)\]\](.*)$/);
    if (calloutMatch) {
      const cleanContent = cleanInlineText(calloutMatch[2]);
      blocks.push({
        type: 'callout',
        id: `col-${i}`,
        isRtl: isRTL(trimmed),
        content: cleanContent,
        inlines: parseInlineMarkdown(cleanContent)
      });
      continue;
    }
    
    const cleanParagraph = cleanInlineText(trimmed);
    if (!cleanParagraph) continue;

    if (cleanParagraph.length > 350) {
      const sentenceRegex = /([^.!?؛؟\n]+[.!?؛؟]+(?:\s+|$)|[^.!?؛؟\n]+$)/g;
      const rawSentences = cleanParagraph.match(sentenceRegex) || [cleanParagraph];
      
      let currentChunk = '';
      let chunkIndex = 0;
      
      for (const sent of rawSentences) {
        if ((currentChunk + ' ' + sent).trim().length > 300 && currentChunk.trim().length > 0) {
          const finalChunk = currentChunk.trim();
          blocks.push({
            type: 'paragraph',
            id: `p-${i}-${chunkIndex++}`,
            isRtl: isRTL(finalChunk),
            content: finalChunk,
            inlines: parseInlineMarkdown(finalChunk)
          });
          currentChunk = sent;
        } else {
          currentChunk = (currentChunk + ' ' + sent).trim();
        }
      }
      
      if (currentChunk.trim().length > 0) {
        const finalChunk = currentChunk.trim();
        blocks.push({
          type: 'paragraph',
          id: `p-${i}-${chunkIndex}`,
          isRtl: isRTL(finalChunk),
          content: finalChunk,
          inlines: parseInlineMarkdown(finalChunk)
        });
      }
    } else {
      blocks.push({
        type: 'paragraph',
        id: `p-${i}`,
        isRtl: isRTL(cleanParagraph),
        content: cleanParagraph,
        inlines: parseInlineMarkdown(cleanParagraph)
      });
    }
  }
  
  flushList();
  flushTable();
  flushBlockquote();
  
  return blocks;
}

