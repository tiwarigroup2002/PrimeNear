import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { PagedList } from '../../core/utils/paged-list';
import { PageHeaderComponent, PaginationComponent, StateComponent, TimeAgoPipe } from '../../shared';

interface NotifMeta {
  icon: string;
  tone: string;
  label: string;
}

const NOTIF_META: Record<string, NotifMeta> = {
  OrderStatus: { icon: 'bi-bag-check-fill', tone: 'tone-order', label: 'Order' },
  Payment: { icon: 'bi-credit-card-2-front-fill', tone: 'tone-payment', label: 'Payment' },
  Refund: { icon: 'bi-arrow-counterclockwise', tone: 'tone-refund', label: 'Refund' },
  Dispute: { icon: 'bi-life-preserver', tone: 'tone-support', label: 'Support' },
  Promotion: { icon: 'bi-megaphone-fill', tone: 'tone-promo', label: 'Offer' },
  Account: { icon: 'bi-person-check-fill', tone: 'tone-support', label: 'Account' },
  Return: { icon: 'bi-arrow-return-left', tone: 'tone-return', label: 'Return' },
  PriceDrop: { icon: 'bi-tag-fill', tone: 'tone-payment', label: 'Price drop' },
};

@Component({
  selector: 'app-notifications',
  imports: [PageHeaderComponent, PaginationComponent, StateComponent, TimeAgoPipe],
  template: `
    <app-page-header title="Notifications" icon="bi-bell-fill" subtitle="Order updates, payments, refunds and store alerts">
      @if (unreadCount() > 0) {
        <span class="notif-summary-pill">
          <i class="bi bi-dot fs-5 lh-1"></i>
          <span>{{ unreadCount() }} unread</span>
        </span>
        <button type="button" class="btn btn-primary btn-sm rounded-pill px-3 shadow-xs" (click)="readAll()">
          <i class="bi bi-check2-all me-1"></i>Mark all read
        </button>
      }
    </app-page-header>

    <div class="chip-row mb-3">
      @for (f of filters; track f.v) {
        <button type="button" class="chip" [class.active]="activeFilter() === f.v" (click)="activeFilter.set(f.v)">
          <i class="bi {{ f.icon }}"></i>
          <span>{{ f.l }}</span>
          @if (f.v === 'unread' && unreadCount() > 0) {
            <span class="badge rounded-pill ms-1" [class]="activeFilter() === 'unread' ? 'bg-white text-primary' : 'bg-primary text-white'" style="font-size: 0.68rem;">
              {{ unreadCount() }}
            </span>
          }
        </button>
      }
    </div>

    @if (filteredItems().length) {
      <div class="d-grid gap-2 mb-3">
        @for (n of filteredItems(); track n._id) {
          @let m = meta(n.type);
          @let target = resolveLink(n);
          <div
            class="notif-card"
            [class.unread]="!n.isRead"
            [class.is-clickable]="!!target || !n.isRead"
            role="button"
            tabindex="0"
            (click)="open(n)"
            (keydown.enter)="open(n)"
          >
            <div class="notif-icon-box {{ m.tone }}">
              <i class="bi {{ m.icon }}"></i>
            </div>

            <div class="flex-grow-1 min-w-0">
              <div class="d-flex align-items-start justify-content-between gap-2 mb-1">
                <div class="d-flex align-items-center gap-2 flex-wrap min-w-0">
                  <span class="fw-bold text-dark" style="font-size: 0.95rem;">{{ cleanTitle(n.title) }}</span>
                  <span class="notif-type-pill {{ m.tone }}">{{ m.label }}</span>
                </div>
                <div class="d-flex align-items-center gap-2 flex-shrink-0 pt-1">
                  @if (!n.isRead) {
                    <span class="notif-unread-dot" title="Unread"></span>
                  }
                </div>
              </div>

              @if (n.message) {
                <p class="mb-2 text-secondary" style="font-size: 0.87rem; line-height: 1.45;">{{ n.message }}</p>
              }

              <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                <small class="text-muted d-inline-flex align-items-center gap-1" style="font-size: 0.78rem;">
                  <i class="bi bi-clock"></i>
                  <span>{{ n.createdAt | timeAgo }}</span>
                  @if (!n.isRead) {
                    <span class="text-primary fw-semibold ms-1">&middot; New</span>
                  }
                </small>
                @if (target) {
                  <span class="order-cta-pill">
                    <span>{{ ctaLabel(target) }}</span>
                    <i class="bi bi-arrow-right"></i>
                  </span>
                }
              </div>
            </div>
          </div>
        }
      </div>
    }

    <app-state
      [loading]="list.loading()"
      [error]="list.error()"
      [empty]="!list.loading() && !list.error() && !filteredItems().length"
      [emptyText]="activeFilter() === 'all' ? 'You are all caught up' : 'No notifications in this category'"
      icon="bi-bell-slash"
    />

    <app-pagination
      [page]="list.page"
      [pages]="list.pages()"
      [total]="list.total()"
      [limit]="list.limit"
      (pageChange)="list.goTo($event)"
      (limitChange)="list.setLimit($event)"
    />
  `,
})
export class NotificationsComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  list = new PagedList<any>('/notifications', {}, false);
  activeFilter = signal<'all' | 'unread' | 'orders' | 'payments'>('all');

  readonly filters: Array<{ v: 'all' | 'unread' | 'orders' | 'payments'; l: string; icon: string }> = [
    { v: 'all', l: 'All', icon: 'bi-bell-fill' },
    { v: 'unread', l: 'Unread', icon: 'bi-stars' },
    { v: 'orders', l: 'Orders', icon: 'bi-bag-check-fill' },
    { v: 'payments', l: 'Payments & Refunds', icon: 'bi-wallet2' },
  ];

  readonly unreadCount = computed(() => Number(this.list.extra()['unreadCount'] || 0));

  readonly filteredItems = computed(() => {
    const items = this.list.items();
    switch (this.activeFilter()) {
      case 'unread':
        return items.filter((n) => !n.isRead);
      case 'orders':
        return items.filter((n) => n.type === 'OrderStatus' || n.type === 'Return');
      case 'payments':
        return items.filter((n) => n.type === 'Payment' || n.type === 'Refund' || n.type === 'PriceDrop');
      default:
        return items;
    }
  });

  ngOnInit() {
    this.list.load();
  }

  meta(type: string): NotifMeta {
    return NOTIF_META[type] ?? { icon: 'bi-bell-fill', tone: 'tone-default', label: 'Update' };
  }

  cleanTitle(title: string): string {
    return (title || '').replace(/^[\u2705\u{1F514}\u{1F389}\s]+/u, '').trim() || 'Notification';
  }

  resolveLink(n: any): string | null {
    return n.link || (n.data?.orderId ? `/orders/${n.data.orderId}` : n.data?.disputeId ? `/support/${n.data.disputeId}` : null);
  }

  ctaLabel(link: string): string {
    if (link.startsWith('/orders')) return 'View Order';
    if (link.startsWith('/support')) return 'View Ticket';
    return 'Open';
  }

  open(n: any) {
    if (!n.isRead) {
      this.api.put(`/notifications/${n._id}/mark-read`).subscribe(() => this.list.load());
    }
    const link = this.resolveLink(n);
    if (link) this.router.navigateByUrl(link);
  }

  readAll() {
    this.api.post('/notifications/mark-all-read').subscribe(() => this.list.load());
  }
}
