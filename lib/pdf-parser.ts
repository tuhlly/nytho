/**
 * Extract text content from a PDF file
 * Using dynamic import to handle ESM/CJS compatibility
 */
export async function extractTextFromPDF(buffer: Buffer): Promise<string> {
  try {
    // Dynamic import for Next.js compatibility - pdf-parse exports PDFParse as named export
    const { PDFParse } = await import('pdf-parse');
    const parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    return result.text;
  } catch (error) {
    throw new Error(`Failed to parse PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Analyze PDF structure to identify slide breaks and content
 * This is a simple heuristic - in production you'd want more sophisticated parsing
 */
export function analyzePDFStructure(text: string): {
  slideCount: number;
  slides: string[];
} {
  // Simple heuristic: look for common slide indicators
  // Split by double newlines or page numbers
  const slides = text
    .split(/\n\s*\n\s*\n/) // Triple newline often indicates slide break
    .filter(slide => slide.trim().length > 0)
    .map(slide => slide.trim());

  // If we don't find clear breaks, treat entire text as one slide
  const slideCount = slides.length > 1 ? slides.length : 1;
  const finalSlides = slides.length > 1 ? slides : [text];

  return {
    slideCount,
    slides: finalSlides,
  };
}

