import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { PagedList } from '../../core/utils/paged-list';
import { PageHeaderComponent, PaginationComponent, TimeAgoPipe } from '../../shared';

interface NotifMeta {
  icon: string;
  tone: string;
  label: string;
}

interface NotifGroup {
  label: string;
  items: any[];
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
  imports: [PageHeaderComponent, PaginationComponent, TimeAgoPipe],
  template: `
    <div class="notif-shell">
      <app-page-header
        title="Notifications"
        icon="bi-bell-fill"
        subtitle="Order updates, payments, refunds and store alerts"
      >
        @if (unreadCount() > 0) {
          <button
            type="button"
            class="btn btn-primary btn-sm rounded-pill px-3 shadow-xs"
            [disabled]="busyAll()"
            (click)="readAll()"
          >
            <i class="bi bi-check2-all me-1"></i>Mark all read
          </button>
        }
      </app-page-header>

      @if (unreadCount() > 0) {
        <div class="notif-banner">
          <div class="d-flex align-items-center gap-2 min-w-0">
            <span class="notif-banner-icon"><i class="bi bi-stars"></i></span>
            <div class="min-w-0">
              <div class="fw-bold small lh-sm">
                {{ unreadCount() }} unread {{ unreadCount() === 1 ? 'notification' : 'notifications' }}
              </div>
              <small class="text-muted">Tap any alert to view full details or mark it as read.</small>
            </div>
          </div>
          <span class="notif-summary-pill">
            <span class="notif-unread-dot"></span>
            <span>{{ unreadCount() }} New</span>
          </span>
        </div>
      }

      <div class="chip-row mb-3">
        @for (f of filters; track f.v) {
          <button
            type="button"
            class="chip"
            [class.active]="activeFilter() === f.v"
            (click)="activeFilter.set(f.v)"
          >
            <i class="bi {{ f.icon }}"></i>
            <span>{{ f.l }}</span>
            @if (f.v === 'unread' && unreadCount() > 0) {
              <span
                class="badge rounded-pill ms-1"
                [class]="activeFilter() === 'unread' ? 'bg-white text-primary' : 'bg-primary text-white'"
                style="font-size: 0.68rem;"
              >
                {{ unreadCount() }}
              </span>
            }
          </button>
        }
      </div>

      @if (list.loading() && !list.items().length) {
        <div class="d-grid gap-2 mb-3">
          @for (s of [1, 2, 3, 4]; track s) {
            <div class="notif-skeleton"></div>
          }
        </div>
      } @else if (list.error()) {
        <div class="notif-empty-card mb-3">
          <div class="notif-empty-halo text-danger" style="background: #fef2f2;">
            <i class="bi bi-exclamation-octagon"></i>
          </div>
          <h5 class="fw-bold mb-1">Couldn't load notifications</h5>
          <p class="text-muted small mb-3">{{ list.error() }}</p>
          <button type="button" class="btn btn-outline-primary btn-sm rounded-pill px-4" (click)="list.load()">
            <i class="bi bi-arrow-clockwise me-1"></i>Try again
          </button>
        </div>
      } @else if (groupedItems().length) {
        <div class="mb-3">
          @for (group of groupedItems(); track group.label) {
            <div class="notif-group-header">
              <span class="notif-group-label">{{ group.label }}</span>
              <span class="notif-group-line"></span>
              <span class="notif-group-count">{{ group.items.length }}</span>
            </div>
            <div class="d-grid gap-2 mb-2">
              @for (n of group.items; track n._id) {
                @let m = metaFor(n);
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
                        <span class="notif-title">{{ cleanTitle(n.title) }}</span>
                        <span class="notif-type-pill {{ m.tone }}">{{ m.label }}</span>
                        @if (!n.isRead) {
                          <span class="notif-new-tag">New</span>
                        }
                      </div>
                      @if (!n.isRead) {
                        <span class="notif-unread-dot mt-1" title="Unread"></span>
                      }
                    </div>

                    @if (n.message) {
                      <p class="notif-message">{{ n.message }}</p>
                    }

                    <div class="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                      <span class="notif-time">
                        <i class="bi bi-clock"></i>
                        <span>{{ n.createdAt | timeAgo }}</span>
                      </span>

                      <div class="d-flex align-items-center gap-2 flex-wrap">
                        @if (!n.isRead) {
                          <button
                            type="button"
                            class="notif-mark-btn"
                            (click)="markRead(n, $event)"
                            title="Mark as read"
                          >
                            <i class="bi bi-check2"></i>
                            <span>Mark read</span>
                          </button>
                        }
                        @if (target) {
                          <span class="order-cta-pill">
                            <span>{{ ctaLabel(target) }}</span>
                            <i class="bi bi-arrow-right"></i>
                          </span>
                        }
                      </div>
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      } @else {
        <div class="notif-empty-card mb-3">
          <div class="notif-empty-halo">
            <i class="bi {{ activeFilter() === 'all' ? 'bi-bell-slash' : 'bi-funnel' }}"></i>
          </div>
          <h5 class="fw-bold mb-1">
            {{ activeFilter() === 'all' ? "You're all caught up" : 'No notifications here' }}
          </h5>
          <p class="text-muted small mb-3">
            {{
              activeFilter() === 'all'
                ? 'Order updates, refunds, and special offers will appear here.'
                : 'Try switching to All to see your other updates.'
            }}
          </p>
          @if (activeFilter() !== 'all') {
            <button type="button" class="btn btn-outline-primary btn-sm rounded-pill px-4" (click)="activeFilter.set('all')">
              Show all notifications
            </button>
          }
        </div>
      }

      <app-pagination
        [page]="list.page"
        [pages]="list.pages()"
        [total]="list.total()"
        [limit]="list.limit"
        (pageChange)="list.goTo($event)"
        (limitChange)="list.setLimit($event)"
      />
    </div>
  `,
})
export class NotificationsComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  list = new PagedList<any>('/notifications', {}, false);
  activeFilter = signal<'all' | 'unread' | 'orders' | 'payments'>('all');
  busyAll = signal(false);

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

  readonly groupedItems = computed<NotifGroup[]>(() => {
    const items = this.filteredItems();
    if (!items.length) return [];

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 86_400_000;
    const startOfWeek = startOfToday - 6 * 86_400_000;

    const buckets: Record<string, any[]> = {
      Today: [],
      Yesterday: [],
      'This week': [],
      Earlier: [],
    };

    for (const n of items) {
      const ts = new Date(n.createdAt).getTime();
      if (!Number.isFinite(ts) || ts < startOfWeek) buckets['Earlier'].push(n);
      else if (ts >= startOfToday) buckets['Today'].push(n);
      else if (ts >= startOfYesterday) buckets['Yesterday'].push(n);
      else buckets['This week'].push(n);
    }

    return Object.entries(buckets)
      .filter(([, list]) => list.length > 0)
      .map(([label, list]) => ({ label, items: list }));
  });

  ngOnInit() {
    this.list.load();
  }

  metaFor(n: any): NotifMeta {
    const text = `${n?.title || ''} ${n?.message || ''}`.toLowerCase();
    if (n?.type === 'OrderStatus' && /cancel|reject|fail/.test(text)) {
      return { icon: 'bi-x-circle-fill', tone: 'tone-danger', label: 'Cancelled' };
    }
    if (n?.type === 'OrderStatus' && /deliver/.test(text)) {
      return { icon: 'bi-box2-heart-fill', tone: 'tone-payment', label: 'Delivered' };
    }
    if (n?.type === 'OrderStatus' && /ship|dispatch|out for/.test(text)) {
      return { icon: 'bi-truck', tone: 'tone-support', label: 'Shipping' };
    }
    return NOTIF_META[n?.type] ?? { icon: 'bi-bell-fill', tone: 'tone-default', label: 'Update' };
  }

  cleanTitle(title: string): string {
    return (
      (title || '')
        .replace(/^[\u2705\u274C\u26A0\uFE0F\u{1F4E6}\u{1F514}\u{1F389}\u{1F69A}\u{1F4B0}\u{1F6D2}\s]+/u, '')
        .trim() || 'Notification'
    );
  }

  resolveLink(n: any): string | null {
    return n.link || (n.data?.orderId ? `/orders/${n.data.orderId}` : n.data?.disputeId ? `/support/${n.data.disputeId}` : null);
  }

  ctaLabel(link: string): string {
    if (link.startsWith('/orders')) return 'View Order';
    if (link.startsWith('/support')) return 'View Ticket';
    return 'Open';
  }

  private emitBadgeRefresh() {
    window.dispatchEvent(new CustomEvent('pn:notifications-updated'));
  }

  markRead(n: any, event?: Event) {
    event?.stopPropagation();
    if (n.isRead) return;
    this.api.put(`/notifications/${n._id}/mark-read`).subscribe(() => {
      this.list.load();
      this.emitBadgeRefresh();
    });
  }

  open(n: any) {
    if (!n.isRead) {
      this.api.put(`/notifications/${n._id}/mark-read`).subscribe(() => {
        this.list.load();
        this.emitBadgeRefresh();
      });
    }
    const link = this.resolveLink(n);
    if (link) this.router.navigateByUrl(link);
  }

  readAll() {
    this.busyAll.set(true);
    this.api.post('/notifications/mark-all-read').subscribe({
      next: () => {
        this.busyAll.set(false);
        this.list.load();
        this.emitBadgeRefresh();
      },
      error: () => this.busyAll.set(false),
    });
  }
}
