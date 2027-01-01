import { Injectable, signal } from '@angular/core';

export interface CallDialogState {
  phone: string;
  displayPhone: string;
  tel: string;
  label: string;
}

/** Shows a centered contact popup on the web user panel instead of triggering a raw desktop tel: prompt. */
@Injectable({ providedIn: 'root' })
export class CallService {
  readonly current = signal<CallDialogState | null>(null);

  open(phone: string, label = 'Contact Number') {
    const raw = (phone || '').trim();
    if (!raw) return;
    const digits = raw.replace(/\D/g, '');
    const normalized = digits.length === 10 ? `+91${digits}` : raw.startsWith('+') ? `+${digits}` : `+${digits || raw}`;
    const displayPhone = digits.length === 10
      ? `+91 ${digits}`
      : digits.length === 12 && digits.startsWith('91')
        ? `+91 ${digits.slice(2)}`
        : raw;
    this.current.set({ phone: raw, displayPhone, tel: normalized, label: label || 'Contact Number' });
  }

  close() {
    this.current.set(null);
  }
}
