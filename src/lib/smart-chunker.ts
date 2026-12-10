// src/lib/smart-chunker.ts
// Linguistic segmentation and smart chunking for large Arabic documents

export interface ChunkOptions {
  targetWordCount?: number; // default ~600 words
  maxWordCount?: number; // default ~900 words
  targetCharCount?: number; // default ~3500 chars
  maxCharCount?: number; // default ~5500 chars
}

export interface SplitChunkResult {
  index: number;
  text: string;
  wordCount: number;
  charCount: number;
  startOffset: number;
  endOffset: number;
}

export function countArabicWords(text: string): number {
  if (!text) return 0;
  const matches = text.trim().match(/[\p{L}\p{N}\p{M}]+/gu);
  return matches ? matches.length : 0;
}

export function countArabicChars(text: string): number {
  return text ? text.length : 0;
}

/**
 * Splits text into logical paragraphs while preserving headings and blockquotes.
 */
export function segmentParagraphs(text: string): string[] {
  if (!text) return [];
  // Split on double newlines or lines starting with markdown headings
  const rawBlocks = text.split(/\n\s*\n/);
  const paragraphs: string[] = [];

  for (const block of rawBlocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    // Check if block contains internal markdown headings
    const headingSplit = trimmed.split(/(?=\n#{1,4}\s)/);
    for (const sub of headingSplit) {
      const cleanSub = sub.trim();
      if (cleanSub) {
        paragraphs.push(cleanSub);
      }
    }
  }

  return paragraphs;
}

/**
 * Splits a large paragraph into sentences based on Arabic and standard punctuation.
 */
export function segmentSentences(paragraph: string): string[] {
  if (!paragraph) return [];
  // Split on Arabic question mark (؟), exclamation (!), period (.), semicolon (؛), colon at newline
  const sentenceDelimiters = /(?<=[.!?؟؛])\s+|\n+/;
  const rawSentences = paragraph.split(sentenceDelimiters);
  const sentences: string[] = [];

  for (const s of rawSentences) {
    const trimmed = s.trim();
    if (trimmed) {
      sentences.push(trimmed);
    }
  }

  return sentences.length > 0 ? sentences : [paragraph];
}

/**
 * Smart Linguistic Chunker: Segments massive text into coherent, balanced chunks
 * preserving grammatical and structural boundaries.
 */
export function splitIntoSmartChunks(
  fullText: string,
  options: ChunkOptions = {}
): SplitChunkResult[] {
  const {
    targetWordCount = 650,
    maxWordCount = 950,
    targetCharCount = 3800,
    maxCharCount = 5500,
  } = options;

  if (!fullText || !fullText.trim()) {
    return [];
  }

  const rawParagraphs = segmentParagraphs(fullText);
  if (rawParagraphs.length === 0) {
    return [
      {
        index: 0,
        text: fullText,
        wordCount: countArabicWords(fullText),
        charCount: fullText.length,
        startOffset: 0,
        endOffset: fullText.length,
      },
    ];
  }

  const chunks: SplitChunkResult[] = [];
  let currentChunkParagraphs: string[] = [];
  let currentWords = 0;
  let currentCharCount = 0;
  let currentStartOffset = 0;

  const finalizeChunk = () => {
    if (currentChunkParagraphs.length === 0) return;
    const chunkText = currentChunkParagraphs.join('\n\n');
    const wCount = countArabicWords(chunkText);
    const cCount = chunkText.length;
    const endOffset = currentStartOffset + cCount;

    chunks.push({
      index: chunks.length,
      text: chunkText,
      wordCount: wCount,
      charCount: cCount,
      startOffset: currentStartOffset,
      endOffset,
    });

    currentStartOffset = endOffset;
    currentChunkParagraphs = [];
    currentWords = 0;
    currentCharCount = 0;
  };

  for (const p of rawParagraphs) {
    const pWords = countArabicWords(p);
    const pChars = p.length;

    // Check if the single paragraph is exceptionally huge (e.g. continuous speech with no paragraph breaks)
    if (pWords > maxWordCount || pChars > maxCharCount) {
      // Flush previous chunk first
      if (currentChunkParagraphs.length > 0) {
        finalizeChunk();
      }

      // Sub-segment this oversized paragraph by sentences
      const sentences = segmentSentences(p);
      let sentenceBuffer: string[] = [];
      let bufferWords = 0;
      let bufferChars = 0;

      for (const sent of sentences) {
        const sWords = countArabicWords(sent);
        const sChars = sent.length;

        // If a single sentence is still larger than maxWordCount (extremely rare uninterrupted text), split by word count
        if (sWords > maxWordCount || sChars > maxCharCount) {
          if (sentenceBuffer.length > 0) {
            currentChunkParagraphs.push(sentenceBuffer.join(' '));
            finalizeChunk();
            sentenceBuffer = [];
            bufferWords = 0;
            bufferChars = 0;
          }

          const words = sent.split(/\s+/);
          let wordSubSlice: string[] = [];
          for (const w of words) {
            wordSubSlice.push(w);
            if (wordSubSlice.length >= targetWordCount) {
              currentChunkParagraphs.push(wordSubSlice.join(' '));
              finalizeChunk();
              wordSubSlice = [];
            }
          }
          if (wordSubSlice.length > 0) {
            sentenceBuffer.push(wordSubSlice.join(' '));
            bufferWords += wordSubSlice.length;
            bufferChars += sentenceBuffer[sentenceBuffer.length - 1].length;
          }
          continue;
        }

        if (
          (bufferWords + sWords > targetWordCount || bufferChars + sChars > targetCharCount) &&
          sentenceBuffer.length > 0
        ) {
          currentChunkParagraphs.push(sentenceBuffer.join(' '));
          finalizeChunk();
          sentenceBuffer = [sent];
          bufferWords = sWords;
          bufferChars = sChars;
        } else {
          sentenceBuffer.push(sent);
          bufferWords += sWords;
          bufferChars += sChars;
        }
      }

      if (sentenceBuffer.length > 0) {
        currentChunkParagraphs.push(sentenceBuffer.join(' '));
        // Check if we should keep it open or finalize
        if (bufferWords >= targetWordCount) {
          finalizeChunk();
        } else {
          currentWords = bufferWords;
          currentCharCount = bufferChars;
        }
      }
      continue;
    }

    // Normal paragraph boundary check
    const isHeading = /^(#{1,4}\s|---|===)/.test(p);

    // If adding this paragraph exceeds target words and we already have content, OR if it's a major heading and we already have enough content:
    const willExceed = (currentWords + pWords > targetWordCount) || (currentCharCount + pChars > targetCharCount);
    const headingBreak = isHeading && currentWords >= (targetWordCount * 0.5);

    if ((willExceed || headingBreak) && currentChunkParagraphs.length > 0) {
      finalizeChunk();
    }

    currentChunkParagraphs.push(p);
    currentWords += pWords;
    currentCharCount += pChars;

    if (currentWords >= maxWordCount || currentCharCount >= maxCharCount) {
      finalizeChunk();
    }
  }

  // Finalize any remaining buffer
  if (currentChunkParagraphs.length > 0) {
    finalizeChunk();
  }

  return chunks;
}
