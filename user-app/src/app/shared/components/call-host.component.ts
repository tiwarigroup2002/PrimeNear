import { Component, inject, signal } from '@angular/core';
import { CallService } from '../../core/services/call.service';
import { ToastService } from '../../core/services/toast.service';
import { ModalComponent } from './modal.component';

@Component({
  selector: 'app-call-host',
  imports: [ModalComponent],
  template: `
    @if (call.current(); as c) {
      <app-modal [open]="true" [title]="c.label" size="sm" [centered]="true" (closed)="close()">
        <div class="text-center py-2">
          <span class="d-inline-flex align-items-center justify-content-center rounded-circle bg-success-subtle text-success mb-3" style="width: 56px; height: 56px;">
            <i class="bi bi-telephone-fill fs-4"></i>
          </span>
          <div class="small text-muted mb-1">Mobile Number</div>
          <div class="fs-4 fw-bold font-monospace user-select-all mb-2">{{ c.displayPhone }}</div>
          <p class="small text-muted mb-0">Dial or copy this number to call directly from your phone.</p>
        </div>
        <div modal-footer class="modal-footer justify-content-center gap-2">
          <button type="button" class="btn btn-light rounded-pill px-4" (click)="close()">Close</button>
          <button type="button" class="btn btn-primary rounded-pill px-4" (click)="copy(c.displayPhone)">
            <i class="bi me-1" [class.bi-check2]="copied()" [class.bi-copy]="!copied()"></i>{{ copied() ? 'Copied' : 'Copy Number' }}
          </button>
        </div>
      </app-modal>
    }
  `,
})
export class CallHostComponent {
  call = inject(CallService);
  private toast = inject(ToastService);
  copied = signal(false);

  close() {
    this.copied.set(false);
    this.call.close();
  }

  async copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    this.copied.set(true);
    this.toast.success('Mobile number copied');
    setTimeout(() => this.copied.set(false), 2000);
  }
}
