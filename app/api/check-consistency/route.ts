import { NextRequest, NextResponse } from 'next/server';
import { checkConsistency } from '@/lib/ai-analyzer';
import { IdeaSubmission } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { idea, deckText } = body;

    if (!idea || !deckText) {
      return NextResponse.json(
        { error: 'Missing idea or deckText' },
        { status: 400 }
      );
    }

    // Validate idea structure
    const requiredFields = [
      'oneLineIdea',
      'problem',
      'targetCustomer',
      'pricingModel',
      'distributionStrategy',
      'keyCompetitors',
    ];

    for (const field of requiredFields) {
      if (!idea[field] || !String(idea[field]).trim()) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    // Check consistency
    const consistency = await checkConsistency(idea as IdeaSubmission, deckText);

    return NextResponse.json(consistency);
  } catch (error) {
    console.error('Error checking consistency:', error);
    return NextResponse.json(
      { error: 'Failed to check consistency' },
      { status: 500 }
    );
  }
}

