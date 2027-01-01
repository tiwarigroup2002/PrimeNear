import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { CallService } from '../../core/services/call.service';
import { ConfirmService } from '../../core/services/confirm.service';
import { ToastService } from '../../core/services/toast.service';
import { errorMessage } from '../../core/interceptors/auth.interceptor';
import { InrPipe, PageHeaderComponent, StateComponent } from '../../shared';

@Component({
  selector: 'app-shop',
  imports: [InrPipe, PageHeaderComponent, StateComponent],
  template: `
    <div class="page-shell-sm">
      <app-page-header title="Store Profile" back="/home" backLabel="Home" />
    <app-state [loading]="loading()" [error]="error()" />
    @if (s(); as s) {
      <div class="card mb-4 border-0 rounded-4 shadow-sm overflow-hidden">
        <div class="p-4" style="background: var(--pn-gradient-hero); color: #fff;">
          <div class="d-flex align-items-center gap-3">
            @if (s.shopImage) {
              <img [src]="s.shopImage" class="shop-thumb shadow-sm" style="width:72px;height:72px; border: 3px solid rgba(255,255,255,0.9);" alt="" />
            } @else {
              <span class="shop-thumb shop-thumb-icon shadow-sm" style="width:72px;height:72px; font-size: 2rem; border: 3px solid rgba(255,255,255,0.9); background: rgba(255,255,255,0.25); backdrop-filter: blur(8px); color: #fff;"><i class="bi bi-shop"></i></span>
            }
            <div class="min-w-0 flex-grow-1">
              <div class="d-flex align-items-center gap-2 flex-wrap">
                <h1 class="h4 fw-bold mb-0 text-white">{{ s.shopName }}</h1>
                <span class="badge rounded-pill small fw-bold" style="background: rgba(255,255,255,0.96); color: #b00c52;"><i class="bi bi-patch-check-fill me-1"></i>Verified Store</span>
              </div>
              <div class="small text-white mt-1 fw-medium" style="opacity: 0.95;"><i class="bi bi-person-fill me-1"></i>{{ s.ownerName }}@if (s.tahsil) { · <i class="bi bi-geo-alt-fill"></i> {{ s.tahsil }} }</div>
              @if (s.mobileNumber) { <div class="small text-white mt-1 fw-medium"><i class="bi bi-telephone-fill me-1"></i>+91 {{ s.mobileNumber }}</div> }
            </div>
          </div>
        </div>

        <div class="card-body p-4">
          <dl class="dl-grid small mb-3">
            @if (s.mobileNumber) { <dt>Mobile Number</dt><dd class="fw-medium">+91 {{ s.mobileNumber }}</dd> }
            @if (s.shopAddress) { <dt>Address</dt><dd class="fw-medium">{{ s.shopAddress }}</dd> }
            @if (s.deliveryArea?.length) {
              <dt>Delivery Coverage</dt>
              <dd>
                @for (r of s.deliveryArea; track r.district) { <div class="fw-medium">{{ r.district }}: {{ r.talukas }}</div> }
                <small class="text-muted">Direct home delivery to PIN codes in these regions.</small>
              </dd>
            }
            <dt>Home Delivery</dt>
            <dd>
              @if (s.delivery) {
                <span class="text-success fw-bold"><i class="bi bi-check-circle-fill me-1"></i>Available</span> · {{ s.deliveryCharge ? (s.deliveryCharge | inr: 0) : 'Free delivery' }}@if (s.freeDeliveryAbove && s.deliveryCharge) { (free above {{ s.freeDeliveryAbove | inr: 0 }}) }
              } @else {
                <span class="text-secondary">Store pickup only</span>
              }
            </dd>
            <dt>Cash on Delivery</dt>
            <dd>{{ s.cod ? 'Supported (Cash / UPI)' : 'Prepaid online only' }}</dd>
            @if (s.gstNumber) { <dt>GSTIN</dt><dd class="font-monospace">{{ s.gstNumber }}</dd> }
          </dl>

          <div class="d-flex gap-2">
            @if (s.mobileNumber) {
              <button type="button" class="btn btn-outline-primary flex-grow-1 rounded-pill py-2 shadow-xs" (click)="call.open(s.mobileNumber, s.shopName)">
                <i class="bi bi-telephone-fill me-2"></i>Call Store
              </button>
            }
            @if (s._id !== auth.activeSellerId()) {
              <button class="btn btn-primary flex-grow-1 rounded-pill py-2 shadow-sm" (click)="shopHere()">
                <i class="bi bi-bag-check-fill me-2"></i>Make Active Store
              </button>
            }
          </div>
        </div>
      </div>
    }
    </div>
  `,
})
export class ShopComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cart = inject(CartService);
  private confirm = inject(ConfirmService);
  private toast = inject(ToastService);
  call = inject(CallService);
  auth = inject(AuthService);
  id = this.route.snapshot.paramMap.get('id')!;
  s = signal<any>(null);
  loading = signal(true);
  error = signal<string | null>(null);

  ngOnInit() {
    this.api.get<any>(`/sellers/${this.id}/profile`).subscribe({
      next: (s) => { this.s.set(s); this.loading.set(false); },
      error: (e) => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }

  async shopHere() {
    if (this.cart.count() && !(await this.confirm.confirm('Switch shop?', 'Your cart will be emptied because it has items from the current shop.', 'warning', 'Switch'))) return;
    this.api.post<any>('/sellers/switch', { sellerId: this.id }).subscribe({
      next: (r) => {
        this.auth.setActiveSeller(this.id);
        if (r.data.cartCleared) this.cart.reset(0);
        this.toast.success(r.message || 'Shop switched');
        this.router.navigate(['/home']);
      },
      error: (e) => this.toast.error(errorMessage(e)),
    });
  }
}
