import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildVerdictEmail } from '../utils/email';

describe('Verdict email', () => {
  const base = {
    name: 'Sokha',
    requestTitle: 'Study in Japan poster',
    verdict: 'scam' as const,
    response: 'Real scholarships never charge a processing fee. Do not pay.',
    reviewerName: 'Review Admin'
  };

  it('puts the result in the subject, in English and Khmer', () => {
    const { subject } = buildVerdictEmail(base);
    assert.match(subject, /Scam — do not apply/);
    assert.match(subject, /ក្លែងក្លាយ — កុំដាក់ពាក្យ/);
  });

  it("carries the verdict, the reviewer's explanation and who checked it", () => {
    const { html } = buildVerdictEmail(base);
    assert.match(html, /Scam — do not apply/);
    assert.match(html, /Real scholarships never charge a processing fee/);
    assert.match(html, /Checked by Review Admin/);
    assert.match(html, /Study in Japan poster/);
  });

  it('labels every verdict', () => {
    const labels = {
      legitimate: 'Looks legitimate',
      scam: 'Scam — do not apply',
      outdated: 'Out of date',
      unverifiable: 'Could not verify'
    } as const;
    for (const [verdict, label] of Object.entries(labels)) {
      const { subject } = buildVerdictEmail({ ...base, verdict: verdict as keyof typeof labels });
      assert.ok(subject.includes(label), `${verdict} subject should say "${label}"`);
    }
  });

  it('works without an explanation or reviewer name', () => {
    const { html } = buildVerdictEmail({ ...base, response: null, reviewerName: null });
    assert.match(html, /Scam — do not apply/);
    assert.doesNotMatch(html, /Checked by/);
  });

  it('escapes everything a person typed', () => {
    const { html } = buildVerdictEmail({
      ...base,
      name: '<b>x</b>',
      requestTitle: '<img src=x onerror=alert(1)>',
      response: '<script>alert(1)</script>',
      reviewerName: '"><a href="evil">'
    });
    assert.doesNotMatch(html, /<script>|<img src=x|<b>x<\/b>|href="evil"/);
    assert.match(html, /&lt;script&gt;/);
  });
});
