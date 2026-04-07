import { inject, Injectable, signal } from '@angular/core';
import { Confirmation, ConfirmationService, MessageService } from 'primeng/api';
import { environment } from 'src/environments/environment';

export interface AlertDialogOptions {
  header: string;
  message: string;
  subMessage?: string;
  acceptLabel?: string;
  acceptCallback?: () => void;
  rejectLabel?: string;
  rejectCallback?: () => void;
  styleClass?: string;
  position?: 'top' | 'center' | 'bottom';
  contentPosition?: 'top' | 'center' | 'bottom';
}

@Injectable({
  providedIn: 'root',
})
export class AppUtilsService {

  // Loading state
  private loadingState = signal<boolean>(false);
  private loadingMessage = signal<string>('กำลังโหลด...');

  // Readonly signals for public access
  readonly isLoading$ = this.loadingState;
  readonly loadingMessage$ = this.loadingMessage;

  // Inject() to get instances of services
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  /**
   * Show the loading indicator with an optional message
   * @param message The message to display while loading
   */
  showLoading(message = 'กรุณารอสักครู่') {
    this.loadingMessage.set(message);
    this.loadingState.set(true);
  }

  /**
   * Hide the loading indicator immediately
   */
  hideLoading() {
    setTimeout(() => {
      this.loadingState.set(false);
    }, 300);
  }

  /**
   * Show an informational message
   * @param message The message to display
   */
  showInfo(message: string) {
    this.messageService.add({
      severity: 'info',
      summary: 'การดำเนินการ',
      detail: message,
      life: 3000,
    });
  }

  /**
   * Show a success message
   * @param message The message to display
   */
  showSuccess(message: string) {
    this.messageService.add({
      severity: 'success',
      summary: 'สำเร็จ',
      detail: message,
      life: 3000,
    });
  }

  showWarning(message: string) {
    this.messageService.add({
      severity: 'warn',
      summary: 'คำเตือน',
      detail: message,
      life: 3000,
    });
  }

  /**
   * Show a warning message
   * @param message The message to display
   */
  showError(title: string, message: string) {
    this.messageService.add({
      severity: 'error',
      summary: title,
      detail: message,
      life: 3000,
    });
  }

  /**
   * Show details of a REST API call
   * @param severity The severity level of the message
   * @param summary A brief summary of the API call
   * @param statusCode The HTTP status code returned by the API
   * @param message The message returned by the API
   * @param method The HTTP method used (GET, POST, etc.)
   * @param url The URL of the API endpoint
   */
  showRestApiDetail(
    severity: 'success' | 'error' | 'info' | 'warn',
    summary: string,
    statusCode: number,
    message: string,
    method: string,
    url: string
  ) {
    const timestamp = new Date().toLocaleTimeString();
    this.messageService.add({
      severity,
      summary,
      detail: JSON.stringify({ statusCode, message, method, url, timestamp }),
      life: 1500,
    });
  }

  // Utility wrapper
  async withLoading<T>(
    operation: () => Promise<T>,
    loadingMessage = 'กำลังโหลด...'
  ): Promise<T> {
    try {
      this.showLoading(loadingMessage);
      return await operation();
    } finally {
      this.hideLoading();
    }
  }

  /**
   * Show an alert dialog with customizable options
   * @param options Options for the alert dialog
   */
  showAlertDialog(options: AlertDialogOptions & { linkUrl?: string }) {
    // Close any existing dialog
    this.confirmationService.close();

    const contentAlignClass =
      options.contentPosition === 'center'
        ? 'items-center text-center'
        : 'items-start';
    const textCenterClass =
      options.contentPosition === 'center' ? 'text-center w-full' : '';

    // Build submessage HTML
    const subMessageHTML = options.subMessage
      ? `<p class="text-sm md:text-base text-gray-800 break-words overflow-hidden text-wrap ${textCenterClass}">${options.subMessage}</p>`
      : '';

    // Define confirmation dialog configuration
    const confirmOptions: Confirmation & {
      styleClass: string;
      focusOnShow?: boolean;
      draggable?: boolean;
    } = {
      header: options.header,
      message: `
      <div class="flex flex-col ${contentAlignClass} justify-center px-6 py-4">
        <p class="text-sm md:text-base mb-6 text-gray-800 break-words overflow-hidden text-wrap whitespace-pre-line ${textCenterClass}">
          ${options.message}
        </p>
        ${subMessageHTML}
      </div>`,
      acceptLabel:
        options.acceptLabel || (options.linkUrl ? 'เปิด ThaiD' : 'ตกลง'),
      acceptButtonStyleClass: 'p-button-primary w-full',
      accept: () => {
        // 🔗 If a linkUrl is provided → open new tab
        if (options.linkUrl) {
          window.location.href = options.linkUrl; //open in current tab
          // window.open(options.linkUrl, '_blank', 'noopener,noreferrer'); //open new tab
        }

        // 🔄 Run any provided callback
        if (options.acceptCallback) {
          options.acceptCallback();
        }

        // Close the dialog
        this.confirmationService.close();
      },
      ...(options.rejectLabel
        ? {
            rejectVisible: true,
            rejectLabel: options.rejectLabel,
            rejectButtonStyleClass:
              'p-button-outlined p-button-secondary w-full',
            reject: () => {
              if (options.rejectCallback) {
                options.rejectCallback();
              }
              this.confirmationService.close();
            },
          }
        : { rejectVisible: false }),
      styleClass:
        `product-confirm-dialog ${options.position === 'bottom' ? 'dialog-bottom' : options.position === 'top' ? 'dialog-top' : ''} ${options.styleClass || ''}`.trim(),
      closeOnEscape: false,
      closable: false,
      draggable: false,
      focusOnShow: false,
      defaultFocus: undefined,
      position: options.position || 'center',
    };

    // Show the dialog
    this.confirmationService.confirm(confirmOptions);
  }
}
