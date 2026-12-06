/**
 * Automated Regression & Security Test Suite: SIMPEL SDM Link Management
 * Proyek: PPID Kota Parepare
 *
 * Test Specifications:
 * - SIMPEL-SDM-SEC-01: updateSimpelSdmLayanan() enforces requireAdmin() and uses createAdminClient()
 * - SIMPEL-SDM-SEC-02: getSimpelSdmLayanan() remains publicly readable without requireAdmin()
 * - SIMPEL-SDM-VAL-01: isValidHttpUrl() allows http/https and rejects javascript:/data:/malformed URLs
 * - SIMPEL-SDM-VAL-02: simpelSdmCatalogSchema validates guide & submission links, strips empty optional form link, and rejects duplicates
 * - SIMPEL-SDM-DATA-01: DEFAULT_SIMPEL_SDM_LAYANAN preserves all 3 groups and 13 services
 * - SIMPEL-SDM-UI-01: Admin sidebar links to /dashboard/simpel-sdm and page has zero alert()/confirm()
 * - SIMPEL-SDM-PUBLIC-01: Public /SIMPEL-SDM page loads dynamically via getSimpelSdmLayanan()
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DEFAULT_SIMPEL_SDM_LAYANAN,
  cloneDefaultSimpelSdmLayanan,
  isValidHttpUrl,
  normalizeSimpelSdmCatalog,
  simpelSdmCatalogSchema,
} from '../lib/simpel-sdm.ts';

describe('SIMPEL SDM — Link Panduan & Pengajuan Management', () => {
  const actionsFilePath = path.join(process.cwd(), 'lib/actions.ts');
  const actionsContent = fs.readFileSync(actionsFilePath, 'utf-8');

  describe('Group 1: Server Action Security Guards', () => {
    it('SIMPEL-SDM-SEC-01: updateSimpelSdmLayanan() enforces requireAdmin() and uses createAdminClient()', () => {
      const fnRegex =
        /export\s+async\s+function\s+updateSimpelSdmLayanan\s*\([\s\S]*?\)\s*\{([\s\S]*?)(?:\n\}|export|$)/;
      const match = actionsContent.match(fnRegex);
      assert.ok(match, 'updateSimpelSdmLayanan must be exported in lib/actions.ts');

      const fnBody = match[1];
      assert.ok(fnBody.includes('requireAdmin()'), 'updateSimpelSdmLayanan must call requireAdmin()');
      assert.ok(
        fnBody.includes('createAdminClient()'),
        'updateSimpelSdmLayanan must use createAdminClient()'
      );
      assert.ok(
        fnBody.includes('simpelSdmCatalogSchema.safeParse'),
        'updateSimpelSdmLayanan must validate payload with simpelSdmCatalogSchema'
      );
      assert.equal(
        fnBody.includes("supabase.from('profil_konten')"),
        false,
        'updateSimpelSdmLayanan must not use public anon supabase client'
      );
    });

    it('SIMPEL-SDM-SEC-02: getSimpelSdmLayanan() remains publicly readable without requireAdmin()', () => {
      const fnRegex =
        /export\s+async\s+function\s+getSimpelSdmLayanan\s*\([\s\S]*?\)[^{]*\{([\s\S]*?)(?:\n\}|export|$)/;
      const match = actionsContent.match(fnRegex);
      assert.ok(match, 'getSimpelSdmLayanan must be exported in lib/actions.ts');

      const fnBody = match[1];
      assert.equal(
        fnBody.includes('requireAdmin()'),
        false,
        'Public reader getSimpelSdmLayanan() must NOT call requireAdmin()'
      );
      assert.ok(
        fnBody.includes('cloneDefaultSimpelSdmLayanan()'),
        'getSimpelSdmLayanan() must fall back to default SIMPEL SDM catalog'
      );
    });
  });

  describe('Group 2: URL Safety & Catalog Validation', () => {
    it('SIMPEL-SDM-VAL-01: isValidHttpUrl() allows http/https and rejects dangerous schemes', () => {
      assert.equal(
        isValidHttpUrl('https://drive.google.com/file/d/12345/view?usp=sharing'),
        true
      );
      assert.equal(isValidHttpUrl('https://forms.gle/abc123'), true);
      assert.equal(isValidHttpUrl('http://example.go.id/panduan.pdf'), true);

      assert.equal(isValidHttpUrl(''), false);
      assert.equal(isValidHttpUrl('   '), false);
      assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
      assert.equal(isValidHttpUrl('data:text/html,<script>alert(1)</script>'), false);
      assert.equal(isValidHttpUrl('ftp://files.example.com/a.pdf'), false);
      assert.equal(isValidHttpUrl('not-a-url'), false);
    });

    it('SIMPEL-SDM-VAL-02: simpelSdmCatalogSchema validates links, handles optional form URL, and rejects duplicates', () => {
      const validClone = cloneDefaultSimpelSdmLayanan();
      validClone[0].layanan[0].urlPanduan = 'https://drive.google.com/file/d/NEW_GUIDE/view';
      validClone[0].layanan[0].urlFormulir = 'https://docs.google.com/forms/d/e/NEW_FORM/viewform';

      const okRes = simpelSdmCatalogSchema.safeParse(validClone);
      assert.equal(okRes.success, true);

      // Empty optional urlFormulir should pass and omit urlFormulir/labelFormulir
      const withoutForm = cloneDefaultSimpelSdmLayanan();
      withoutForm[0].layanan[0].urlFormulir = '   ';
      withoutForm[0].layanan[0].labelFormulir = 'Unused Label';
      const withoutFormRes = simpelSdmCatalogSchema.safeParse(withoutForm);
      assert.equal(withoutFormRes.success, true);
      if (withoutFormRes.success) {
        assert.equal(withoutFormRes.data[0].layanan[0].urlFormulir, undefined);
        assert.equal(withoutFormRes.data[0].layanan[0].labelFormulir, undefined);
      }

      // Reject XSS urlPanduan
      const badGuide = cloneDefaultSimpelSdmLayanan();
      badGuide[0].layanan[0].urlPanduan = 'javascript:alert(1)';
      assert.equal(simpelSdmCatalogSchema.safeParse(badGuide).success, false);

      // Reject XSS urlFormulir
      const badForm = cloneDefaultSimpelSdmLayanan();
      badForm[0].layanan[0].urlFormulir = 'javascript:void(0)';
      assert.equal(simpelSdmCatalogSchema.safeParse(badForm).success, false);

      // Reject duplicate kodeLayanan across catalog
      const duplicateCode = cloneDefaultSimpelSdmLayanan();
      duplicateCode[1].layanan[0].kodeLayanan = 'A.1';
      assert.equal(simpelSdmCatalogSchema.safeParse(duplicateCode).success, false);
    });

    it('SIMPEL-SDM-DATA-01: DEFAULT_SIMPEL_SDM_LAYANAN preserves all 3 groups and 13 services and normalize falls back safely', () => {
      assert.equal(DEFAULT_SIMPEL_SDM_LAYANAN.length, 3);
      const totalServices = DEFAULT_SIMPEL_SDM_LAYANAN.reduce(
        (sum, group) => sum + group.layanan.length,
        0
      );
      assert.equal(totalServices, 13);

      const fallback = normalizeSimpelSdmCatalog({ invalid: true });
      assert.equal(fallback.length, 3);
      assert.equal(fallback[0].layanan[0].kodeLayanan, 'A.1');
    });
  });

  describe('Group 3: Admin Dashboard & Public Page Integration', () => {
    it('SIMPEL-SDM-UI-01: Admin sidebar links to /dashboard/simpel-sdm and page has zero alert()/confirm()', () => {
      const layoutPath = path.join(process.cwd(), 'app/dashboard/layout.tsx');
      const layoutContent = fs.readFileSync(layoutPath, 'utf-8');
      assert.ok(
        layoutContent.includes("'/dashboard/simpel-sdm'"),
        'Admin sidebar must include /dashboard/simpel-sdm link'
      );

      const adminPagePath = path.join(process.cwd(), 'app/dashboard/simpel-sdm/page.tsx');
      assert.ok(fs.existsSync(adminPagePath), 'app/dashboard/simpel-sdm/page.tsx must exist');
      const adminPageContent = fs.readFileSync(adminPagePath, 'utf-8');

      const rawDialogRegex = /(?:^|[^\w$])(?:window\.)?(alert|confirm)\s*\(/;
      const dialogMatch = adminPageContent.match(rawDialogRegex);
      assert.equal(
        dialogMatch,
        null,
        `Found raw browser dialog in app/dashboard/simpel-sdm/page.tsx: ${dialogMatch ? dialogMatch[0] : ''}`
      );
      assert.ok(adminPageContent.includes('actionFeedback'), 'Admin page must include actionFeedback state');
      assert.ok(adminPageContent.includes('deleteConfirmItem'), 'Admin page must include deleteConfirmItem state');
      assert.ok(adminPageContent.includes('formError'), 'Admin page must include formError state');
    });

    it('SIMPEL-SDM-PUBLIC-01: Public /SIMPEL-SDM page loads dynamically via getSimpelSdmLayanan()', () => {
      const publicPagePath = path.join(process.cwd(), 'app/SIMPEL-SDM/page.tsx');
      const publicPageContent = fs.readFileSync(publicPagePath, 'utf-8');
      assert.ok(
        publicPageContent.includes('getSimpelSdmLayanan'),
        'app/SIMPEL-SDM/page.tsx must load catalog via getSimpelSdmLayanan'
      );
      assert.ok(
        publicPageContent.includes("dynamic = 'force-dynamic'"),
        'app/SIMPEL-SDM/page.tsx must force dynamic rendering so link updates show immediately'
      );
    });
  });
});
