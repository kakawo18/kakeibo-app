import { beforeEach, describe, expect, it } from 'vitest';
import { clearEntryDraft, EntryDraft, loadEntryDraft, saveEntryDraft } from './entryDraft';

const draft = (values: Partial<EntryDraft> = {}): EntryDraft => ({
  type: 'expense',
  amount: '',
  category: '',
  subcategory: '',
  paymentMethod: '',
  paymentTouched: false,
  date: new Date(2026, 11, 18),
  description: '',
  ...values,
});

describe('記録の途中の内容', () => {
  beforeEach(clearEntryDraft);

  it('金額・カテゴリ・メモのどれかがあれば覚える', () => {
    for (const values of [{ amount: '100' }, { category: '食費' }, { description: 'メモ' }]) {
      saveEntryDraft('alice', draft(values));
      expect(loadEntryDraft('alice')).toMatchObject(values);
    }
  });

  it('全部消したら忘れる（日付や種別だけでは覚えない）', () => {
    saveEntryDraft('alice', draft({ amount: '100' }));
    saveEntryDraft('alice', draft({ type: 'income', description: ' ' }));
    expect(loadEntryDraft('alice')).toBeNull();
  });

  it('別のアカウントには見せない', () => {
    saveEntryDraft('alice', draft({ amount: '100' }));
    expect(loadEntryDraft('bob')).toBeNull();
  });
});
