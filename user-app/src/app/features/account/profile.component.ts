import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/interceptors/auth.interceptor';
import { PageHeaderComponent } from '../../shared';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, PageHeaderComponent],
  template: `
    <div class="page-shell-sm">
      <app-page-header title="Edit profile" icon="bi-person-circle" subtitle="Manage your personal info and invoice contact details" back="/account" backLabel="Account" />
      <div class="card border-0 rounded-4 shadow-sm overflow-hidden">
        <div class="profile-cover"></div>
        <div class="card-body px-4 pb-4 pt-0">
          <div class="text-center profile-avatar-wrap mb-3">
            <label class="position-relative d-inline-block" style="cursor:pointer" aria-label="Change photo">
              @if (auth.user()?.profileImage) {
                <img [src]="auth.user()!.profileImage" class="avatar rounded-circle shadow" style="width:94px;height:94px;border:4px solid var(--bs-body-bg);" alt="" />
              } @else {
                <span class="avatar avatar-initials rounded-circle shadow" style="width:94px;height:94px;font-size:1.75rem;border:4px solid var(--bs-body-bg);">{{ initials() }}</span>
              }
              <span class="position-absolute bottom-0 end-0 bg-primary text-white rounded-circle d-flex align-items-center justify-content-center shadow-sm" style="width:32px;height:32px;border:2px solid var(--bs-body-bg);">
                @if (uploading()) { <span class="spinner-border spinner-border-sm"></span> } @else { <i class="bi bi-camera-fill small"></i> }
              </span>
              <input type="file" accept="image/*" hidden (change)="upload($event)" />
            </label>
            <div class="fw-bold fs-5 mt-2">{{ auth.user()?.name || 'Your Profile' }}</div>
            <div class="small text-muted"><i class="bi bi-patch-check-fill text-success me-1"></i>Verified +91 {{ auth.user()?.mobileNumber }}</div>
          </div>

          <form (ngSubmit)="save()">
            <div class="row g-3">
              <div class="col-12">
                <label class="form-label">Mobile number</label>
                <div class="input-group">
                  <span class="input-group-text bg-body-tertiary border-end-0 text-muted"><i class="bi bi-shield-lock"></i></span>
                  <input class="form-control border-start-0" [value]="'+91 ' + auth.user()?.mobileNumber" disabled />
                </div>
              </div>
              <div class="col-md-6">
                <label class="form-label required" for="nm">Full name</label>
                <input id="nm" class="form-control" name="name" [(ngModel)]="m.name" maxlength="80" placeholder="Enter your full name" required />
              </div>
              <div class="col-md-6">
                <label class="form-label" for="em">Email (for invoices)</label>
                <input id="em" class="form-control" type="email" name="email" [(ngModel)]="m.email" placeholder="you@example.com" />
              </div>
              <div class="col-6">
                <label class="form-label" for="dob">Date of birth</label>
                <input id="dob" class="form-control" type="date" name="dob" [(ngModel)]="m.dateOfBirth" [max]="today" />
              </div>
              <div class="col-6">
                <label class="form-label" for="gd">Gender</label>
                <select id="gd" class="form-select" name="gender" [(ngModel)]="m.gender">
                  <option value="">Select</option>
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
            </div>
            <button class="btn btn-primary rounded-pill py-2 w-100 mt-4 shadow-sm" [disabled]="busy()">
              @if (busy()) { <span class="spinner-border spinner-border-sm me-2"></span> }
              <i class="bi bi-check2-circle me-1"></i>Save changes
            </button>
          </form>
        </div>
      </div>
    </div>
  `,
})
export class ProfileComponent {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  auth = inject(AuthService);
  today = new Date().toISOString().slice(0, 10);
  m = { name: this.auth.user()?.name || '', email: this.auth.user()?.email || '', dateOfBirth: this.auth.user()?.dateOfBirth?.slice(0, 10) || '', gender: this.auth.user()?.gender || '' };
  busy = signal(false);
  uploading = signal(false);
  initials = computed(() => (this.auth.user()?.name || 'U').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase());

  save() {
    if ((this.m.name || '').trim().length < 2) return this.toast.warning('Enter your name');
    const body: any = { name: this.m.name.trim(), email: this.m.email || '', dateOfBirth: this.m.dateOfBirth || null };
    if (this.m.gender) body.gender = this.m.gender;
    this.busy.set(true);
    this.api.put<any>('/profile', body).subscribe({
      next: (r) => { this.busy.set(false); this.auth.setUser(r.data); this.toast.success(r.message || 'Saved'); },
      error: (e) => { this.busy.set(false); this.toast.error(errorMessage(e)); },
    });
  }

  upload(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) return this.toast.warning('Please choose an image under 3 MB');
    const fd = new FormData();
    fd.append('image', file);
    this.uploading.set(true);
    this.api.post<any>('/profile/upload-image', fd).subscribe({
      next: (r) => { this.uploading.set(false); this.auth.setUser({ ...this.auth.user()!, profileImage: r.data.profileImage }); this.toast.success('Photo updated'); },
      error: (err) => { this.uploading.set(false); this.toast.error(errorMessage(err)); },
    });
  }
}
