'use server';
/**
 * @fileOverview A flow to handle OTP generation and "sending".
 * In a real app, this would integrate with an email provider like Resend.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SendOTPInputSchema = z.object({
  email: z.string().email().describe('The user email to send the OTP to.'),
});
export type SendOTPInput = z.infer<typeof SendOTPInputSchema>;

const SendOTPOutputSchema = z.object({
  success: z.boolean().describe('Whether the OTP was "sent" successfully.'),
  otp: z.string().describe('The generated OTP (for demo purposes).'),
});
export type SendOTPOutput = z.infer<typeof SendOTPOutputSchema>;

/**
 * Simulates sending an OTP to the user's email.
 * For a real app, replace the console.log with an actual email API call.
 */
export async function sendOTP(input: SendOTPInput): Promise<SendOTPOutput> {
  return sendOTPFlow(input);
}

const sendOTPFlow = ai.defineFlow(
  {
    name: 'sendOTPFlow',
    inputSchema: SendOTPInputSchema,
    outputSchema: SendOTPOutputSchema,
  },
  async (input) => {
    // Generate a 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    // In a real application, you would use a library like 'resend' or 'nodemailer'
    // to send this code to the user's email address.
    console.log(`[AUTH SERVICE] Sending OTP ${otp} to ${input.email}`);
    
    return {
      success: true,
      otp: otp,
    };
  }
);
