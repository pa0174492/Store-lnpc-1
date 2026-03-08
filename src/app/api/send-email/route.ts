import { NextRequest, NextResponse } from 'next/server';
import { sendPurchaseConfirmation, sendProjectSubmissionConfirmation, sendWelcomeEmail } from '@/lib/email/service';

export async function POST(request: NextRequest) {
  try {
    const { type, to, data } = await request.json();
    
    if (!to || !type) {
      return NextResponse.json(
        { error: 'Missing required fields: to, type' },
        { status: 400 }
      );
    }

    let result;
    
    switch (type) {
      case 'purchase':
        result = await sendPurchaseConfirmation(to, data);
        break;
      case 'project_submission':
        result = await sendProjectSubmissionConfirmation(to, data);
        break;
      case 'welcome':
        result = await sendWelcomeEmail(to, data);
        break;
      default:
        return NextResponse.json(
          { error: 'Invalid email type' },
          { status: 400 }
        );
    }

    if (result.success) {
      return NextResponse.json({
        success: true,
        messageId: result.messageId,
        message: 'Email sent successfully'
      });
    } else {
      return NextResponse.json(
        { error: 'Failed to send email', details: result.error },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Email API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}