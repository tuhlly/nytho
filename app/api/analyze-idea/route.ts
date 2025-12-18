import { NextRequest, NextResponse } from 'next/server';
import { analyzeIdea } from '@/lib/ai-analyzer';
import { IdeaSubmission } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body: IdeaSubmission = await request.json();

    // Validate required fields
    const requiredFields = [
      'oneLineIdea',
      'problem',
      'targetCustomer',
      'pricingModel',
      'whyNow',
      'distributionStrategy',
      'keyCompetitors',
    ];

    for (const field of requiredFields) {
      if (!body[field as keyof IdeaSubmission] || !String(body[field as keyof IdeaSubmission]).trim()) {
        return NextResponse.json(
          { error: `Missing required field: ${field}` },
          { status: 400 }
        );
      }
    }

    // Analyze the idea
    const report = await analyzeIdea(body);

    return NextResponse.json(report);
  } catch (error) {
    console.error('Error analyzing idea:', error);
    return NextResponse.json(
      { error: 'Failed to analyze idea' },
      { status: 500 }
    );
  }
}

