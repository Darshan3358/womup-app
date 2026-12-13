import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as https from 'https';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly fast2smsKey?: string;
  private readonly sinchProjectId?: string;
  private readonly sinchAppId?: string;
  private readonly sinchAccessKey?: string;
  private readonly sinchKeySecret?: string;
  private readonly sinchFromNumber?: string;
  private readonly sinchRegion: string;
  private readonly isProduction: boolean;
  private readonly testOtp?: string;

  constructor(private readonly configService: ConfigService) {
    this.fast2smsKey = this.configService.get<string>('FAST2SMS_API_KEY');
    this.sinchProjectId = this.configService.get<string>('SINCH_PROJECT_ID');
    this.sinchAppId = this.configService.get<string>('SINCH_APP_ID');
    this.sinchAccessKey = this.configService.get<string>('SINCH_ACCESS_KEY');
    this.sinchKeySecret = this.configService.get<string>('SINCH_KEY_SECRET');
    this.sinchFromNumber = this.configService.get<string>('SINCH_FROM_NUMBER') || '+447457431768';
    this.sinchRegion = (this.configService.get<string>('SINCH_REGION') || 'us').toLowerCase();
    this.isProduction = this.configService.get<string>('NODE_ENV') === 'production';
    this.testOtp = !this.isProduction ? this.configService.get<string>('TEST_OTP') : undefined;

    if (this.sinchProjectId && this.sinchAppId && this.sinchAccessKey && this.sinchKeySecret) {
      this.logger.log(`SmsService initialized with Sinch Conversation API (region: ${this.sinchRegion})`);
    } else if (this.fast2smsKey) {
      this.logger.log('SmsService initialized with Fast2SMS delivery gateway');
    } else {
      this.logger.warn('No SMS API key configured (SINCH_* or FAST2SMS_API_KEY) — Running in DEV OTP logging mode');
    }
  }

  /**
   * Generate cryptographically secure random 6-digit OTP
   */
  generateOtp(): string {
    const min = 100000;
    const max = 999999;
    return String(crypto.randomInt(min, max + 1));
  }

  /**
   * SHA-256 hash for secure DB storage (Never store plain text OTP)
   */
  hashOtp(otp: string): string {
    return crypto.createHash('sha256').update(otp).digest('hex');
  }

  /**
   * Timing-safe verification against stored hash
   */
  verifyOtpHash(submittedOtp: string, storedHash: string): boolean {
    if (!submittedOtp || !storedHash) return false;
    const submittedHash = this.hashOtp(submittedOtp);
    try {
      const a = Buffer.from(submittedHash, 'hex');
      const b = Buffer.from(storedHash, 'hex');
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    } catch {
      return submittedHash === storedHash;
    }
  }

  /**
   * Clean and normalize Indian 10-digit mobile number with +91 country code
   */
  normalizePhoneNumber(rawInput: string): { fullNumber: string; tenDigit: string; countryCode: string } {
    const digitsOnly = (rawInput || '').replace(/\D/g, '');
    let tenDigit = digitsOnly;
    if (digitsOnly.length > 10 && digitsOnly.startsWith('91')) {
      tenDigit = digitsOnly.slice(-10);
    } else if (digitsOnly.length > 10 && digitsOnly.startsWith('0')) {
      tenDigit = digitsOnly.slice(1, 11);
    } else {
      tenDigit = digitsOnly.slice(-10);
    }
    const countryCode = '+91';
    const fullNumber = `${countryCode}${tenDigit}`;
    return { fullNumber, tenDigit, countryCode };
  }

  /**
   * Dispatch OTP SMS to mobile number via configured SMS provider
   * Provider-independent: Can plug in Fast2SMS, Twilio, MSG91, AWS SNS, etc.
   */
  async sendOtpSms(phoneNumber: string, otp: string): Promise<boolean> {
    const { tenDigit, fullNumber } = this.normalizePhoneNumber(phoneNumber);

    if (tenDigit.length !== 10) {
      this.logger.error(`[SmsService] Invalid phone number length: ${phoneNumber}`);
      return false;
    }

    const hasSinch = Boolean(
      this.sinchProjectId && this.sinchAppId && this.sinchAccessKey && this.sinchKeySecret,
    );
    const hasFast2Sms = Boolean(this.fast2smsKey);

    // Dev / Test mode or key missing
    if ((!hasSinch && !hasFast2Sms) || !this.isProduction) {
      this.logger.log(`\n========================================\n[DEV SMS SIMULATOR] 📱 Mobile OTP for ${fullNumber}: ${otp}\n========================================\n`);
      return true;
    }

    const message = `Your WOMART verification code is: ${otp}. Valid for 5 minutes. Do not share with anyone.`;

    // Prefer Sinch Conversation API v1 when configured
    if (hasSinch) {
      return new Promise((resolve) => {
        const basicAuth = Buffer.from(`${this.sinchAccessKey}:${this.sinchKeySecret}`).toString('base64');
        const postBody = JSON.stringify({
          app_id: this.sinchAppId,
          recipient: {
            identified_by: {
              channel_identities: [
                {
                  channel: 'SMS',
                  identity: fullNumber,
                },
              ],
            },
          },
          message: {
            text_message: {
              text: message,
            },
          },
          channel_properties: {
            SMS_SENDER: this.sinchFromNumber || '+447457431768',
          },
        });

        const req = https.request(
          {
            hostname: `${this.sinchRegion}.conversation.api.sinch.com`,
            port: 443,
            path: `/v1/projects/${this.sinchProjectId}/messages:send`,
            method: 'POST',
            headers: {
              Authorization: `Basic ${basicAuth}`,
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(postBody),
            },
          },
          (res) => {
            let buffer = '';
            res.on('data', (chunk) => (buffer += chunk));
            res.on('end', () => {
              if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
                this.logger.log(`[SmsService] Sinch Conversation SMS dispatched to ${fullNumber}`);
                resolve(true);
              } else {
                this.logger.error(`[SmsService] Sinch API error (${res.statusCode}): ${buffer}`);
                resolve(false);
              }
            });
          },
        );

        req.on('error', (err) => {
          this.logger.error(`[SmsService] Sinch network error: ${err.message}`);
          resolve(false);
        });

        req.write(postBody);
        req.end();
      });
    }

    // Real Fast2SMS Quick Route dispatch
    return new Promise((resolve) => {
      const postBody = JSON.stringify({
        route: 'q',
        numbers: tenDigit,
        message,
        language: 'english',
        flash: 0,
      });

      const req = https.request(
        {
          hostname: 'www.fast2sms.com',
          port: 443,
          path: '/dev/bulkV2',
          method: 'POST',
          headers: {
            authorization: this.fast2smsKey,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postBody),
          },
        },
        (res) => {
          let buffer = '';
          res.on('data', (chunk) => (buffer += chunk));
          res.on('end', () => {
            try {
              const resJson = JSON.parse(buffer);
              if (resJson.return === true) {
                this.logger.log(`[SmsService] SMS dispatched to ${fullNumber}`);
                resolve(true);
              } else {
                this.logger.error(`[SmsService] Delivery gateway error: ${JSON.stringify(resJson)}`);
                resolve(false);
              }
            } catch (err: any) {
              this.logger.error(`[SmsService] Failed to parse SMS gateway response: ${buffer}`);
              resolve(false);
            }
          });
        },
      );

      req.on('error', (err) => {
        this.logger.error(`[SmsService] Network error sending SMS: ${err.message}`);
        resolve(false);
      });

      req.write(postBody);
      req.end();
    });
  }
}
