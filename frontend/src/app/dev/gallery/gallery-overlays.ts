import { ChangeDetectionStrategy, Component, TemplateRef, inject, viewChild } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap/dropdown';
import { NgbOffcanvas } from '@ng-bootstrap/ng-bootstrap/offcanvas';
import { TranslatePipe } from '@ngx-translate/core';
import { ToastService } from '../../core/notifications/toast.service';
import { ToastOutlet } from '../../shared/ui/feedback/toast-outlet';
import { FormField } from '../../shared/ui/form-field';
import { DialogService } from '../../shared/ui/overlays/dialog.service';
import { SheetFrame } from '../../shared/ui/overlays/sheet-frame';

type Content = TemplateRef<{ close: () => void; dismiss: () => void }>;

@Component({
  selector: 'app-gallery-overlays',
  imports: [NgbDropdownModule, TranslatePipe, FormField, SheetFrame, ToastOutlet],
  template: `
    <section aria-labelledby="g-overlays">
      <h2 id="g-overlays">{{ 'gallery.section.overlays' | translate }}</h2>
      <div class="row">
        <button type="button" class="btn btn-primary" data-testid="open-dialog" (click)="sheet()">
          {{ 'gallery.overlay.sheet' | translate }}
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="open-form"
          (click)="formDialog()"
        >
          {{ 'gallery.overlay.form' | translate }}
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="open-long"
          (click)="long()"
        >
          {{ 'gallery.overlay.long' | translate }}
        </button>
        <button
          type="button"
          class="btn btn-outline-danger"
          data-testid="open-confirm"
          (click)="confirm()"
        >
          {{ 'gallery.overlay.confirm' | translate }}
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="open-preferences"
          (click)="dialogs.openPreferences()"
        >
          {{ 'gallery.preferences' | translate }}
        </button>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="open-drawer"
          (click)="side()"
        >
          {{ 'gallery.overlay.drawer' | translate }}
        </button>
        <div ngbDropdown>
          <button
            type="button"
            class="btn btn-outline-secondary"
            data-testid="open-menu"
            ngbDropdownToggle
          >
            {{ 'gallery.overlay.menu' | translate }}
          </button>
          <div ngbDropdownMenu data-testid="sample-menu">
            <button type="button" ngbDropdownItem>
              {{ 'gallery.overlay.menuEdit' | translate }}
            </button>
            <button type="button" ngbDropdownItem>
              {{ 'gallery.overlay.menuCopy' | translate }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <ng-template #plain let-close="close" let-dismiss="dismiss">
      <app-sheet-frame
        title="gallery.overlay.title"
        titleId="sample-sheet-title"
        (closed)="dismiss()"
      >
        <p>{{ 'gallery.overlay.text' | translate }}</p>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="sheet-toast"
          (click)="fail()"
        >
          {{ 'gallery.toast.danger' | translate }}
        </button>
        <button sheetActions type="button" class="btn btn-primary" (click)="close()">
          {{ 'common.close' | translate }}
        </button>
      </app-sheet-frame>
    </ng-template>

    <ng-template #form let-close="close" let-dismiss="dismiss">
      <app-sheet-frame
        title="gallery.overlay.title"
        titleId="sample-sheet-title"
        (closed)="dismiss()"
      >
        <app-form-field name="sheet-name" label="gallery.form.name" [control]="name" />
        <button sheetActions type="button" class="btn btn-primary" (click)="save(close)">
          {{ 'gallery.overlay.save' | translate }}
        </button>
      </app-sheet-frame>
    </ng-template>

    <ng-template #longText let-close="close" let-dismiss="dismiss">
      <app-sheet-frame
        title="gallery.overlay.title"
        titleId="sample-sheet-title"
        (closed)="dismiss()"
      >
        @for (n of paragraphs; track n) {
          <p>{{ n }}. {{ 'gallery.overlay.paragraph' | translate }}</p>
        }
        <button sheetActions type="button" class="btn btn-primary" (click)="close()">
          {{ 'common.close' | translate }}
        </button>
      </app-sheet-frame>
    </ng-template>

    <ng-template #drawer let-offcanvas>
      <div class="offcanvas-header">
        <h2 class="offcanvas-title h5" id="sample-drawer-title">
          {{ 'gallery.overlay.title' | translate }}
        </h2>
        <button
          type="button"
          class="icon-btn ms-auto"
          [attr.aria-label]="'common.close' | translate"
          (click)="offcanvas.dismiss()"
        >
          <i class="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </div>
      <div class="offcanvas-body">
        <p>{{ 'gallery.overlay.text' | translate }}</p>
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="drawer-toast"
          (click)="fail()"
        >
          {{ 'gallery.toast.danger' | translate }}
        </button>
      </div>
      <app-dialog-toasts />
    </ng-template>
  `,
  styleUrl: './gallery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryOverlays {
  protected readonly dialogs = inject(DialogService);
  private readonly offcanvas = inject(NgbOffcanvas);
  private readonly toasts = inject(ToastService);

  protected readonly name = new FormControl('', {
    nonNullable: true,
    validators: Validators.required,
  });
  protected readonly paragraphs = Array.from({ length: 14 }, (_, i) => i + 1);

  private readonly plain = viewChild.required<Content>('plain');
  private readonly form = viewChild.required<Content>('form');
  private readonly longText = viewChild.required<Content>('longText');
  private readonly drawer = viewChild.required<TemplateRef<unknown>>('drawer');

  protected fail(): void {
    this.toasts.show('gallery.toast.failed', { kind: 'danger' });
  }

  protected sheet(): void {
    this.dialogs.open(this.plain(), { titleId: 'sample-sheet-title' });
  }

  protected formDialog(): void {
    this.name.reset();
    this.dialogs.open(this.form(), { titleId: 'sample-sheet-title', wide: true });
  }

  protected long(): void {
    this.dialogs.open(this.longText(), { titleId: 'sample-sheet-title' });
  }

  protected save(close: () => void): void {
    this.name.markAsTouched();
    if (this.name.valid) {
      close();
    }
  }

  protected async confirm(): Promise<void> {
    const agreed = await this.dialogs.confirm({
      title: 'gallery.overlay.deleteTitle',
      message: 'gallery.overlay.deleteText',
      confirmLabel: 'gallery.button.danger',
      destructive: true,
    });
    this.toasts.show(agreed ? 'gallery.overlay.deleted' : 'gallery.overlay.kept', {
      kind: 'info',
    });
  }

  protected side(): void {
    // "start" is the side where reading starts: Bootstrap's right-to-left stylesheet mirrors it.
    this.offcanvas.open(this.drawer(), {
      position: 'start',
      ariaLabelledBy: 'sample-drawer-title',
    });
  }
}
