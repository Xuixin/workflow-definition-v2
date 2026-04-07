import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { DialogService } from 'primeng/dynamicdialog';
import { routes } from './app.routes';

const MyPreset = definePreset(Aura, {
  semantic: {
    colorScheme: {
      primary: {
        50: '#e7f3ff',
        100: '#cce7ff',
        200: '#99d4ff',
        300: '#66c1ff',
        400: '#33adff',
        500: '#007bff',
        600: '#0066d4',
        700: '#0052ad',
        800: '#003d85',
        900: '#002752',
        950: '#001a33',
      },
      light: {
        primary: {
          color: '{primary.500}',
          inverseColor: '#ffffff',
          hoverColor: '{primary.600}',
          activeColor: '{primary.700}',
        },
        highlight: {
          background: '{primary.50}',
          focusBackground: '{primary.100}',
          color: '{primary.700}',
          focusColor: '{primary.800}',
        },
      },
    },
  },
});

export const appConfig: ApplicationConfig = {
  providers: [
    DialogService,
    MessageService,
    ConfirmationService,
    provideAnimationsAsync(),
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(
      withInterceptors([])
    ),
    provideIonicAngular(),
    providePrimeNG({
      theme: {
        preset: MyPreset,
        options: { darkModeSelector: false },
      },
      ripple: true,
      zIndex: {
        modal: 9000,
        overlay: 9500,
        menu: 10000,
        tooltip: 11000,
      },
    }),
  ],
};
