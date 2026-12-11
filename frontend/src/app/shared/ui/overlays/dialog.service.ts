import { Injectable, TemplateRef, Type, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap/modal';
import { filter } from 'rxjs';
import { ConfirmDialog, Confirmation } from './confirm-dialog';
import { PREFERENCES_TITLE_ID, PreferencesSheet } from './preferences-sheet';

export interface SheetOptions {
  /** The id of the element that names the dialog, usually the frame's `titleId`. */
  titleId: string;
  /** For forms with several columns. */
  wide?: boolean;
}

/**
 * Sheets and dialogs: from the bottom of the screen on phones, centred from 40em (the styles are in
 * `_overlays.scss`). ng-bootstrap keeps the focus inside, closes on Escape or a tap outside, stops
 * the page behind from scrolling and gives the focus back to what opened it.
 */
@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly modal = inject(NgbModal);

  constructor() {
    // Leaving the page, also with the browser's back button, closes whatever is open.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.modal.dismissAll());
  }

  /** For a bottom sheet or a form dialog whose content wraps itself in `<app-sheet-frame>`. */
  open(content: Type<unknown> | TemplateRef<unknown>, options: SheetOptions): NgbModalRef {
    return this.modal.open(content, {
      windowClass: options.wide ? 'sheet-window sheet-wide' : 'sheet-window',
      ariaLabelledBy: options.titleId,
    });
  }

  /** Resolves to true only when the visitor chooses the action. */
  confirm(options: Confirmation): Promise<boolean> {
    const dialog = this.open(ConfirmDialog, { titleId: 'confirm-title' });
    (dialog.componentInstance as ConfirmDialog).options.set(options);
    return dialog.result.then(
      () => true,
      () => false,
    );
  }

  openPreferences(): NgbModalRef {
    return this.open(PreferencesSheet, { titleId: PREFERENCES_TITLE_ID });
  }
}
