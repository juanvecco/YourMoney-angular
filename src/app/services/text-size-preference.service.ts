import { DOCUMENT } from '@angular/common';
import { Inject, Injectable, signal } from '@angular/core';

export type TextSizePreference = 'standard' | 'large' | 'extraLarge';

const STORAGE_KEY = 'yourmoney.textSizePreference';

@Injectable({ providedIn: 'root' })
export class TextSizePreferenceService {
  readonly currentSize = signal<TextSizePreference>('standard');
  private initialized = false;

  constructor(@Inject(DOCUMENT) private readonly document: Document) {}

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;

    const savedSize = this.readSavedSize();
    this.currentSize.set(savedSize);
    this.apply(savedSize);
  }

  setSize(size: TextSizePreference): void {
    if (!this.isTextSizePreference(size)) return;

    this.currentSize.set(size);
    this.apply(size);

    try {
      this.document.defaultView?.localStorage.setItem(STORAGE_KEY, size);
    } catch {
      // Keep the selection active for this session if browser storage is blocked.
    }
  }

  private readSavedSize(): TextSizePreference {
    try {
      const savedSize = this.document.defaultView?.localStorage.getItem(STORAGE_KEY);
      return this.isTextSizePreference(savedSize) ? savedSize : 'standard';
    } catch {
      return 'standard';
    }
  }

  private apply(size: TextSizePreference): void {
    this.document.documentElement.setAttribute('data-ym-text-size', size);
  }

  private isTextSizePreference(value: unknown): value is TextSizePreference {
    return value === 'standard' || value === 'large' || value === 'extraLarge';
  }
}
