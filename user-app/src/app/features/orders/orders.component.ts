import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { Paged } from '../../core/models/api.models';
import { errorMessage } from '../../core/interceptors/auth.interceptor';
import { InrPipe, PageHeaderComponent, StateComponent, StatusBadgeComponent } from '../../shared';

@Component({
  selector: 'app-orders',
  imports: [RouterLink, DatePipe, InrPipe, PageHeaderComponent, StateComponent, StatusBadgeComponent],
  template: `
    <div class="page-shell">
      <app-page-header title="My Orders" icon="bi-bag-check-fill" subtitle="Track and manage your hyperlocal orders" />

    <div class="chip-row mb-3">
      @for (t of tabs; track t.v) {
        <button type="button" class="chip" [class.active]="tab() === t.v" (click)="setTab(t.v)">
          <i class="bi {{ t.icon }}"></i>
          <span>{{ t.l }}</span>
        </button>
      }
    </div>

    <div class="d-grid gap-3">
      @for (o of items(); track o._id) {
        <a class="card order-card text-decoration-none text-body rounded-4 shadow-xs overflow-hidden p-3" [routerLink]="['/orders', o._id]">
          <!-- Header: Store & Status -->
          <div class="d-flex justify-content-between align-items-start gap-2 pb-2 mb-3 border-bottom border-light-subtle">
            <div class="d-flex align-items-center gap-2 min-w-0">
              @if (o.sellerId?.shopImage) {
                <img [src]="o.sellerId.shopImage" class="order-store-icon border" alt="" />
              } @else {
                <span class="order-store-icon"><i class="bi bi-shop"></i></span>
              }
              <div class="min-w-0">
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <span class="fw-bold text-dark text-truncate">{{ o.sellerId?.shopName || 'Store' }}</span>
                  @if (o.source === 'POS') {
                    <span class="badge bg-secondary-subtle text-secondary-emphasis rounded-pill" style="font-size: 0.7rem;">
                      <i class="bi bi-receipt me-1"></i>In-store POS
                    </span>
                  }
                </div>
                <small class="text-muted d-block">Order #{{ o.orderId }} &middot; {{ o.createdAt | date: 'd MMM y, h:mm a' }}</small>
              </div>
            </div>
            <div class="flex-shrink-0">
              <app-status-badge [status]="o.orderStatus" />
            </div>
          </div>

          <!-- Body: Thumbnails, Item Summary & Amount -->
          <div class="d-flex align-items-center gap-3 flex-wrap flex-sm-nowrap">
            <div class="d-flex align-items-center gap-2 flex-shrink-0">
              @for (it of (o.items || []).slice(0, 3); track $index) {
                @if (it.image) {
                  <img [src]="it.image" class="thumb thumb-sm border shadow-xs" [alt]="it.name || 'Item'" />
                } @else {
                  <span class="thumb thumb-sm border"><i class="bi bi-box-seam"></i></span>
                }
              }
              @if ((o.items || []).length > 3) {
                <span class="order-more-pill">+{{ o.items.length - 3 }}</span>
              }
            </div>

            <div class="min-w-0 flex-grow-1">
              <div class="fw-semibold text-dark text-truncate" style="font-size: 0.93rem;">
                {{ itemHeadline(o) }}
              </div>
              <div class="d-flex align-items-center gap-2 flex-wrap mt-1">
                <span class="badge rounded-pill bg-light text-secondary border fw-medium" style="font-size: 0.72rem;">
                  <i class="bi {{ o.deliveryType === 'Pickup' ? 'bi-bag-heart' : 'bi-truck' }} me-1 text-primary"></i>{{ o.deliveryType === 'Pickup' ? 'Store Pickup' : 'Home Delivery' }}
                </span>
                <span class="badge rounded-pill bg-light text-secondary border fw-medium" style="font-size: 0.72rem;">
                  <i class="bi {{ o.paymentMethod === 'Cash' ? 'bi-cash-stack' : 'bi-credit-card' }} me-1"></i>{{ o.paymentMethod === 'Cash' ? 'Cash on Delivery' : 'Paid Online' }}
                </span>
                @if (o.paymentMethod === 'Online' && o.paymentStatus === 'Pending' && o.orderStatus === 'Pending') {
                  <span class="badge rounded-pill bg-warning-subtle text-warning-emphasis border border-warning-subtle" style="font-size: 0.72rem;">
                    <i class="bi bi-exclamation-circle me-1"></i>Payment Pending
                  </span>
                }
              </div>
            </div>

            <div class="ms-sm-auto text-sm-end flex-shrink-0">
              <div class="fw-bolder text-dark fs-5 lh-1">{{ o.finalAmount | inr }}</div>
              <small class="text-muted">{{ totalQty(o) }} {{ totalQty(o) === 1 ? 'unit' : 'units' }}</small>
            </div>
          </div>

          <!-- Footer: Hint & Action Pill -->
          <div class="d-flex align-items-center justify-content-between gap-2 pt-2 mt-3 border-top border-light-subtle">
            <small class="text-muted d-flex align-items-center gap-1">
              <i class="bi {{ footerIcon(o) }}"></i>
              <span>{{ footerNote(o) }}</span>
            </small>
            <span class="order-cta-pill">
              <span>{{ isActive(o) ? 'Track Order' : 'View Details' }}</span>
              <i class="bi bi-arrow-right"></i>
            </span>
          </div>
        </a>
      }
    </div>

    <app-state [loading]="loading()" [error]="error()" [empty]="!loading() && !error() && !items().length" icon="bi-bag-x" emptyText="No orders found in this category" />
    @if (!loading() && page < pages()) {
      <div class="text-center my-4">
        <button type="button" class="btn btn-outline-primary rounded-pill px-4 py-2 fw-semibold shadow-xs" (click)="more()">
          <i class="bi bi-arrow-down-circle me-1"></i>Load More Orders
        </button>
      </div>
    }
    </div>
  `,
})
export class OrdersComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  tabs = [
    { v: '', l: 'All', icon: 'bi-grid' },
    { v: 'active', l: 'Active', icon: 'bi-clock-history' },
    { v: 'completed', l: 'Delivered', icon: 'bi-check2-circle' },
    { v: 'cancelled', l: 'Cancelled', icon: 'bi-x-circle' },
    { v: 'store', l: 'Store bills', icon: 'bi-receipt' },
  ];
  tab = signal(this.route.snapshot.queryParamMap.get('tab') || '');
  items = signal<any[]>([]);
  loading = signal(false);
  error = signal<string | null>(null);
  page = 1;
  pages = signal(1);

  ngOnInit() {
    this.load(true);
  }

  isActive(o: any) {
    return ['Pending', 'Confirmed', 'Packed', 'Shipped'].includes(o.orderStatus);
  }

  totalQty(o: any) {
    return (o.items || []).reduce((sum: number, it: any) => sum + (Number(it.quantity) || 1), 0);
  }

  itemHeadline(o: any) {
    const list = o.items || [];
    if (!list.length) return 'Order items';
    const first = list[0]?.productName || list[0]?.name || 'Item';
    return list.length === 1 ? first : `${first} & ${list.length - 1} more ${list.length - 1 === 1 ? 'item' : 'items'}`;
  }

  footerIcon(o: any) {
    if (o.paymentMethod === 'Online' && o.paymentStatus === 'Pending' && o.orderStatus === 'Pending') return 'bi-hourglass-split text-warning';
    if (o.orderStatus === 'Delivered') return 'bi-check-circle-fill text-success';
    if (o.orderStatus === 'Cancelled') return 'bi-x-circle text-danger';
    if (this.isActive(o)) return 'bi-broadcast text-primary';
    return 'bi-info-circle text-muted';
  }

  footerNote(o: any) {
    if (o.paymentMethod === 'Online' && o.paymentStatus === 'Pending' && o.orderStatus === 'Pending') return 'Complete payment to confirm order';
    if (o.orderStatus === 'Delivered') return 'Delivered · Invoice & reorder available';
    if (o.orderStatus === 'Cancelled') return 'Order cancelled · Tap to reorder items';
    if (this.isActive(o)) return 'Live status & delivery details';
    return 'Tap to view full order summary';
  }

  setTab(t: string) {
    this.tab.set(t);
    this.router.navigate([], { queryParams: { tab: t || null }, replaceUrl: true });
    this.load(true);
  }

  more() {
    this.page++;
    this.load(false);
  }

  load(reset: boolean) {
    if (reset) { this.page = 1; this.items.set([]); }
    this.loading.set(true);
    this.error.set(null);
    this.api.get<Paged<any>>('/orders', { status: this.tab(), page: this.page }).subscribe({
      next: (r) => {
        this.items.set([...this.items(), ...r.items]);
        this.pages.set(r.pages);
        this.loading.set(false);
      },
      error: (e) => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
