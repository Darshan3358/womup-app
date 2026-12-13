import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

@Injectable()
export class FirebaseAdminService {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private app: App | null = null;

  constructor(private readonly configService: ConfigService) {
    this.initApp();
  }

  private initApp(): void {
    const existing = getApps();
    if (existing.length > 0) {
      this.app = existing[0];
      return;
    }

    const serviceAccountJson = this.configService.get<string>('FIREBASE_SERVICE_ACCOUNT_JSON');
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID') || 'womart-b44ed';
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKeyRaw = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

    try {
      if (serviceAccountJson) {
        const parsed = JSON.parse(serviceAccountJson);
        this.app = initializeApp({
          credential: cert(parsed),
          projectId: parsed.project_id || projectId,
        });
        this.logger.log(`Firebase Admin SDK initialized via FIREBASE_SERVICE_ACCOUNT_JSON (project: ${parsed.project_id || projectId})`);
      } else if (clientEmail && privateKeyRaw) {
        this.app = initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
          }),
          projectId,
        });
        this.logger.log(`Firebase Admin SDK initialized via env vars (project: ${projectId})`);
      } else {
        this.logger.warn(
          'Firebase Admin SDK credentials not set (FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY).',
        );
      }
    } catch (err: any) {
      this.logger.error(`Failed to initialize Firebase Admin SDK: ${err?.message}`);
    }
  }

  isConfigured(): boolean {
    return Boolean(this.app || getApps().length > 0);
  }

  async verifyIdToken(idToken: string): Promise<{ uid: string; phoneNumber?: string; email?: string }> {
    if (!idToken || typeof idToken !== 'string') {
      throw new UnauthorizedException('Firebase ID token is required');
    }

    if (!this.isConfigured()) {
      this.initApp();
    }

    if (!this.isConfigured()) {
      throw new UnauthorizedException(
        'Firebase Admin SDK is not configured on backend. Set FIREBASE_SERVICE_ACCOUNT_JSON on Render.',
      );
    }

    try {
      const decoded = await getAuth(this.app || undefined).verifyIdToken(idToken, true);
      return {
        uid: decoded.uid,
        phoneNumber: decoded.phone_number,
        email: decoded.email,
      };
    } catch (err: any) {
      this.logger.warn(`Invalid Firebase ID token: ${err?.message}`);
      throw new UnauthorizedException('Invalid or expired Firebase authentication token');
    }
  }
}
