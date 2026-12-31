import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/interceptors/auth.interceptor';
import { PageHeaderComponent } from '../../shared';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, PageHeaderComponent],
  template: `
    <div class="page-shell-sm">
      <app-page-header title="Settings" icon="bi-gear-fill" subtitle="Customize your app appearance & notification channels" back="/account" backLabel="Account" />
      <div class="card border-0 rounded-4 shadow-sm mb-3"><div class="card-body p-4">
        <h2 class="h6 fw-bold mb-3">Appearance</h2>
        <div class="row g-2">
          <div class="col-6">
            <button type="button" class="option-card align-items-center" [class.active]="theme.theme() === 'light'" (click)="setTheme('light')">
              <div class="option-icon-box bg-warning-subtle text-warning"><i class="bi bi-sun-fill fs-5"></i></div>
              <div class="flex-grow-1 min-w-0">
                <div class="fw-bold">Light</div>
                <small class="text-muted">Crisp daylight view</small>
              </div>
              @if (theme.theme() === 'light') { <i class="bi bi-check-circle-fill text-primary fs-5"></i> }
            </button>
          </div>
          <div class="col-6">
            <button type="button" class="option-card align-items-center" [class.active]="theme.theme() === 'dark'" (click)="setTheme('dark')">
              <div class="option-icon-box bg-primary-subtle text-primary"><i class="bi bi-moon-stars-fill fs-5"></i></div>
              <div class="flex-grow-1 min-w-0">
                <div class="fw-bold">Dark</div>
                <small class="text-muted">Easy on the eyes</small>
              </div>
              @if (theme.theme() === 'dark') { <i class="bi bi-check-circle-fill text-primary fs-5"></i> }
            </button>
          </div>
        </div>
      </div></div>
      <div class="card border-0 rounded-4 shadow-sm"><div class="card-body p-4">
        <h2 class="h6 fw-bold mb-3">Notifications</h2>
        @for (n of channels; track n.k) {
          <div class="form-check form-switch d-flex justify-content-between align-items-center ps-0 py-3 border-bottom">
            <label class="form-check-label d-flex align-items-center gap-2 fw-medium" [for]="n.k">
              <span class="d-inline-flex align-items-center justify-content-center rounded-3 bg-primary-subtle text-primary" style="width: 34px; height: 34px;">
                <i class="bi {{ n.i }}"></i>
              </span>
              <span>{{ n.l }}</span>
            </label>
            <input class="form-check-input ms-0" type="checkbox" role="switch" [id]="n.k" [(ngModel)]="p[n.k]" (ngModelChange)="save()" />
          </div>
        }
        <small class="text-muted d-block mt-3"><i class="bi bi-info-circle me-1"></i>Order updates are always shown inside the app.</small>
      </div></div>
    </div>
  `,
})
export class SettingsComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  theme = inject(ThemeService);
  channels = [
    { k: 'pushNotifications', l: 'App notifications', i: 'bi-bell' },
    { k: 'smsNotifications', l: 'SMS', i: 'bi-chat-text' },
    { k: 'whatsappNotifications', l: 'WhatsApp', i: 'bi-whatsapp' },
    { k: 'emailNotifications', l: 'Email', i: 'bi-envelope' },
  ];
  p: any = { language: 'en', pushNotifications: true, smsNotifications: true, whatsappNotifications: true, emailNotifications: false, ...(this.auth.user()?.preferences ?? {}) };
  saving = signal(false);

  setTheme(t: 'light' | 'dark') {
    this.theme.set(t);
    this.p.theme = t;
    this.save();
  }

  save() {
    const { language, theme, pushNotifications, emailNotifications, smsNotifications, whatsappNotifications } = this.p;
    this.api.put<any>('/profile/preferences', { language, theme: theme || this.theme.theme(), pushNotifications, emailNotifications, smsNotifications, whatsappNotifications }).subscribe({
      next: (r) => { this.auth.setUser({ ...this.auth.user()!, preferences: r.data }); this.toast.success('Saved'); },
      error: (e) => this.toast.error(errorMessage(e)),
    });
  }
}
