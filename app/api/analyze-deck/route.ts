import { NextRequest, NextResponse } from 'next/server';
import { extractTextFromPDF, analyzePDFStructure } from '@/lib/pdf-parser';
import { analyzeDeckStructure } from '@/lib/deck-analyzer';
import { analyzeDeck } from '@/lib/ai-analyzer';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    if (file.type !== 'application/pdf') {
      return NextResponse.json(
        { error: 'File must be a PDF' },
        { status: 400 }
      );
    }

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Extract text from PDF
    const text = await extractTextFromPDF(buffer);

    if (!text || text.trim().length === 0) {
      return NextResponse.json(
        { error: 'Could not extract text from PDF. Please ensure the PDF contains text (not just images).' },
        { status: 400 }
      );
    }

    // Analyze PDF structure
    const structure = analyzePDFStructure(text);

    // Rule-based analysis
    const ruleBasedAnalysis = analyzeDeckStructure(text);

    // AI analysis
    const report = await analyzeDeck(text, structure.slideCount, ruleBasedAnalysis);

    // Return report with extracted text for consistency checking
    return NextResponse.json({
      ...report,
      extractedText: text, // Include for consistency checking
    });
  } catch (error) {
    console.error('Error analyzing deck:', error);
    return NextResponse.json(
      { error: 'Failed to analyze deck' },
      { status: 500 }
    );
  }
}

