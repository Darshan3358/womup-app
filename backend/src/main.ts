import * as dotenv from 'dotenv';
dotenv.config();

import * as dns from 'node:dns';
try {
  dns.setDefaultResultOrder('ipv4first');
} catch (e) {}

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap() {
  const logger = new Logger('WomupBackend');
  const app = await NestFactory.create(AppModule);

  // Enable CORS for mobile app, web, and admin panel
  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Gzip / Deflate payload compression - compresses multi-megabyte payloads down to ~1MB
  const compression = require('compression');
  app.use(compression());

  // Support high-resolution uploaded images & document payloads up to 50MB
  const express = require('express');
  const path = require('path');
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));
  const uploadsPath = path.join(process.cwd(), 'uploads');
  const staticUploadOptions = {
    maxAge: '1d',
    setHeaders: (res: any, filePath: string) => {
      const lower = filePath.toLowerCase();
      if (lower.endsWith('.jpeg') || lower.endsWith('.jpg')) {
        res.setHeader('Content-Type', 'image/jpeg');
      } else if (lower.endsWith('.png')) {
        res.setHeader('Content-Type', 'image/png');
      } else if (lower.endsWith('.webp')) {
        res.setHeader('Content-Type', 'image/webp');
      } else if (lower.endsWith('.gif')) {
        res.setHeader('Content-Type', 'image/gif');
      } else if (lower.endsWith('.pdf')) {
        res.setHeader('Content-Type', 'application/pdf');
      }
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  };

  app.use('/uploads', express.static(uploadsPath, staticUploadOptions));
  app.use('/api/v1/uploads/files', express.static(uploadsPath, staticUploadOptions));

  // Image fallback: return 200 OK transparent PNG to prevent browser ORB (Opaque Response Blocking) errors
  app.use(['/uploads', '/api/v1/uploads/files'], (req: any, res: any, next: any) => {
    const url = req.url || '';
    if (/\.(jpg|jpeg|png|webp|gif|svg)$/i.test(url) || req.headers.accept?.includes('image/')) {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const transparentPixel = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        'base64',
      );
      return res.status(200).send(transparentPixel);
    }
    next();
  });

  // Global Validation & Serialization
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // Global Error Filter & Standardized Response Interceptor
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TransformInterceptor());

  // Interactive Swagger API Documentation
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Worm Up Quick-Commerce API')
    .setDescription(
      'Enterprise REST API & Real-time WebSocket architecture for Worm Up 9-minute hyper-local delivery platform.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Authentication', 'OTP login, registration, and dual-token rotation')
    .addTag('Stores & Serviceability', 'Dark store network and 9-min geo-serviceability checks')
    .addTag('Categories', 'Category catalog and departments')
    .addTag('Products', 'Product listing, faceted filters, and variant details')
    .addTag('Inventory', 'Store-wise stock management and 10-minute checkout reservations')
    .addTag('Cart & Pricing Engine', 'Server-authoritative pricing and checkout discounts')
    .addTag('Orders (Customer)', 'Order creation with Idempotency-Key and status tracking')
    .addTag('Store Operations (Dark Store Staff)', 'Dark store picking & packing transitions')
    .addTag('Delivery Partner Operations', 'Delivery partner assignment, live location, and fulfillment')
    .addTag('Admin Operations', 'Platform administration and order overrides')
    .addTag('Wallet', 'In-app cash wallet ledger and recharge')
    .addTag('Shopping Coins', 'Loyalty reward coins and ledger transactions')
    .addTag('Document Printing Service', 'Instant 9-min document printing with privacy auto-purge')
    .addTag('Banners & Promotions', 'Home hero banners and festive store rails')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // Smart cross-platform referral link redirect (Android Play Store referrer + iOS clipboard auto-copy)
  const httpInstance = app.getHttpAdapter().getInstance();
  const renderReferralPage = (rawCode: string, res: any) => {
    const safeCode = String(rawCode || '')
      .replace(/[^A-Za-z0-9_-]/g, '')
      .toUpperCase()
      .slice(0, 24);
    const androidBase = 'https://play.google.com/store/apps/details?id=com.womup.customerapp&hl=en_IN';
    const androidUrl = safeCode
      ? `${androidBase}&referrer=${encodeURIComponent(`utm_source=whatsapp&utm_medium=referral&sponsor=${safeCode}`)}`
      : androidBase;
    const iosUrl = 'https://apps.apple.com/in/app/womart/id6840282161';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Join WOMART${safeCode ? ` - ${safeCode}` : ''}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    body { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #12082b 0%, #2a0d45 60%, #4c1d6b 100%); color: #fff; padding: 20px; }
    .card { width: 100%; max-width: 420px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); border-radius: 24px; padding: 28px 24px; text-align: center; backdrop-filter: blur(12px); box-shadow: 0 20px 60px rgba(0,0,0,0.45); }
    .brand { font-size: 28px; font-weight: 800; letter-spacing: 0.5px; margin-bottom: 6px; }
    .sub { font-size: 14px; color: #d8c8ee; margin-bottom: 22px; line-height: 1.5; }
    .code-box { background: rgba(0,0,0,0.28); border: 1px dashed rgba(236,72,153,0.7); border-radius: 14px; padding: 14px; margin-bottom: 20px; }
    .code-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #f9a8d4; margin-bottom: 4px; }
    .code-val { font-size: 24px; font-weight: 800; letter-spacing: 2px; color: #fff; }
    .btn { display: block; width: 100%; padding: 14px 18px; border-radius: 14px; font-size: 15px; font-weight: 700; text-decoration: none; border: none; cursor: pointer; margin-bottom: 12px; transition: transform 0.1s ease; }
    .btn:active { transform: scale(0.98); }
    .btn-primary { background: linear-gradient(90deg, #ec4899, #8b5cf6); color: #fff; }
    .btn-dark { background: #111827; color: #fff; border: 1px solid rgba(255,255,255,0.2); }
    .btn-ghost { background: rgba(255,255,255,0.12); color: #fff; }
    .note { font-size: 12px; color: #cbd5e1; margin-top: 8px; line-height: 1.45; }
    .hidden { display: none; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">WOMART</div>
    <p class="sub">Fresh groceries, daily essentials &amp; local vendor rewards delivered fast.</p>
    ${safeCode ? `
    <div class="code-box">
      <div class="code-label">Referral Code</div>
      <div class="code-val" id="refCode">${safeCode}</div>
    </div>
    <button class="btn btn-ghost" id="copyBtn" onclick="copyCode()">Copy Referral Code</button>
    <a class="btn btn-primary" id="openAppBtn" href="womup://r/${encodeURIComponent(safeCode)}">Open in WOMART App</a>
    ` : ''}
    <button class="btn btn-primary" id="iosBtn" onclick="openIOS()">Continue to App Store (iPhone)</button>
    <a class="btn btn-dark" id="androidBtn" href="${androidUrl}">Continue to Google Play (Android)</a>
    <p class="note" id="statusText">${safeCode ? 'On iPhone, your referral code is automatically copied when you tap App Store.' : 'Choose your platform to download WOMART.'}</p>
  </div>
  <script>
    var refCode = ${JSON.stringify(safeCode)};
    var androidUrl = ${JSON.stringify(androidUrl)};
    var iosUrl = ${JSON.stringify(iosUrl)};
    var ua = navigator.userAgent || '';
    var isAndroid = /Android/i.test(ua);
    var isIOS = /iPhone|iPad|iPod/i.test(ua);

    function copyText(text) {
      if (!text) return Promise.resolve(false);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function() { return true; }).catch(function() {
          return fallbackCopy(text);
        });
      }
      return Promise.resolve(fallbackCopy(text));
    }

    function fallbackCopy(text) {
      try {
        var el = document.createElement('textarea');
        el.value = text;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.focus();
        el.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(el);
        return ok;
      } catch (e) {
        return false;
      }
    }

    function copyCode() {
      if (!refCode) return;
      copyText(refCode).then(function(ok) {
        var btn = document.getElementById('copyBtn');
        if (btn && ok) btn.innerText = 'Copied: ' + refCode + ' ✓';
      });
    }

    function openIOS() {
      if (refCode) {
        fallbackCopy(refCode);
        copyText(refCode).finally(function() {
          window.location.href = iosUrl;
        });
      } else {
        window.location.href = iosUrl;
      }
    }

    if (isAndroid) {
      document.getElementById('statusText').innerText = 'Opening WOMART / Google Play Store...';
      if (refCode) {
        fallbackCopy(refCode);
        var schemeUrl = 'womup://r/' + encodeURIComponent(refCode);
        window.location.href = schemeUrl;
      }
      setTimeout(function() {
        if (!document.hidden) {
          window.location.href = androidUrl;
        }
      }, 900);
    } else if (isIOS) {
      if (refCode) fallbackCopy(refCode);
      document.getElementById('statusText').innerText = 'Tap Continue to App Store — your referral code will be copied automatically.';
    }
  </script>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(html);
  };

  httpInstance.get('/.well-known/assetlinks.json', (_req: any, res: any) => {
    const fingerprints = String(process.env.ANDROID_SHA256_FINGERPRINTS || '')
      .split(',')
      .map((fp) => fp.trim())
      .filter(Boolean);
    res.setHeader('Content-Type', 'application/json');
    return res.status(200).json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.womup.customerapp',
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
  });

  httpInstance.get('/.well-known/apple-app-site-association', (_req: any, res: any) => {
    const appId = process.env.IOS_APP_ID || 'TEAMID.com.womup.customerapp';
    res.setHeader('Content-Type', 'application/json');
    return res.status(200).json({
      applinks: {
        apps: [],
        details: [
          {
            appID: appId,
            paths: ['/r/*', '/r'],
          },
        ],
      },
    });
  });

  httpInstance.get('/r/:code', (req: any, res: any) => renderReferralPage(req.params?.code || '', res));
  httpInstance.get('/r', (req: any, res: any) => renderReferralPage(req.query?.code || req.query?.ref || '', res));

  const port = process.env.PORT || 5000;
  const server = await app.listen(port);
  if (server && 'keepAliveTimeout' in server) {
    server.keepAliveTimeout = 5000;
    server.headersTimeout = 6000;
  }
  logger.log(`🚀 Womup Backend running on: http://localhost:${port}`);
  logger.log(`📚 Interactive Swagger Docs available at: http://localhost:${port}/api/docs`);
  logger.log(`⚡ WebSocket Tracking Gateway active on: ws://localhost:${port}/tracking`);
}
bootstrap();
